import { carryCourse, carryServices, courseForVisit } from './treatmentCourse'

export const VISIT_PLAN = 'visit-plan-v1'

export const exerciseCodes = ['97110', '97112', '97116', '97150', '97530']

export function procedureGroup(procedure) {
  if (procedure.dme) return 'Equipment'
  if (/^9894[0-3]$/.test(procedure.code)) return 'Adjustments'
  if (/^99[2-4]/.test(procedure.code)) return 'Exams and office visits'
  if (exerciseCodes.includes(procedure.code)) return 'Exercises and activities'
  if (/^97/.test(procedure.code) || ['G0283', 'S9090'].includes(procedure.code)) return 'Therapies'
  return 'Other services'
}

export function visitPlan(saved, previous, chiefComplaints, visit, restart = false) {
  if (saved?.format === VISIT_PLAN) return saved
  const source = saved || previous || {}
  const priorComplaints = source.complaints || []
  const complaints = chiefComplaints.filter(c => c.title).map((c, i) => ({
    id: c.uid || 'complaint-' + i, name: c.title,
    status: priorComplaints.find(row => row.id === c.uid)?.status || 'Active',
  }))
  for (const c of priorComplaints) {
    if (!complaints.some(item => item.id === c.id)) complaints.push({ id: c.id, name: c.name, status: c.status })
  }
  const services = carryServices(source.services, complaints)
  const wellness = Object.fromEntries(['goal1','payoffs','miniGoalDate','miniGoalReward','support','homeCare','misc','meal','frequency','progression'].filter(k => source[k] != null).map(k => [k, source[k]]))
  const plan = { ...wellness, format: VISIT_PLAN, services, complaints,
    ...(Object.keys(source).length && source.format !== VISIT_PLAN ? { legacyPlan: source } : {}) }
  if (!visit) return plan
  return saved ? courseForVisit(plan, visit) : carryCourse(plan, previous, visit, restart)
}

export function serviceSummary(s) {
  return [s.code + ' ' + (s.activity || s.name), (s.locations || []).map(l => [l.name, l.side].filter(Boolean).join(' ')).filter(Boolean).join(', '),
    s.minutes && s.minutes + ' min', s.sets && s.sets + ' sets', s.reps && s.reps + ' reps', s.weight && s.weight + ' lb', s.mode,
    s.intensity && 'Intensity ' + s.intensity, s.angle && 'Angle ' + s.angle, s.pack && s.pack + ' pack', s.device, s.outcome].filter(Boolean).join(' · ')
}

export function visitPlanLines(plan) {
  return [...(plan.complaints || []).map(c => [c.name, c.status, c.arrival !== undefined && c.arrival !== '' && 'Arrival ' + c.arrival + '/10',
    c.departure !== undefined && c.departure !== '' && 'Checkout ' + c.departure + '/10', c.progress].filter(Boolean).join(' · ')),
    ...(plan.services || []).map(s => s.status + ': ' + serviceSummary(s)),
    ...[['Visit frequency',plan.frequency],['Home care',plan.homeCare],['Progression',plan.progression],['Next review',plan.nextReview]].filter(([,v]) => v).map(([k,v]) => k + ': ' + v)]
}

