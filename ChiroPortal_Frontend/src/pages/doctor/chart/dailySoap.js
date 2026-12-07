import { complaintsOf } from './chartDerive'
import { imagingNotes } from './imagingReferral'
import { scheduleFromPlan } from './findingsTiming'
import { previousSoapMeasures } from './soapMeasures'
import { fieldLines, GENERAL_OBSERVATION_FIELDS, OBSERVATION_FIELDS } from './sectionFields'

const score = value => value === undefined || value === null ? '' : String(value)
export function freshDailySoap(chart, ctx, previousNote) {
  const current = code => {
    const saved = ctx.savedSection(code)
    return saved?.encounterId === ctx.encounterId ? saved.data : {}
  }
  const plan = current('5'), care = current('7C'), exam = current('3B')
  const timing = { ...scheduleFromPlan(plan), ...current('6').schedule }
  const evaluations = (current('7B').dates || []).filter(e => e.date && e.date >= chart.visit.examDate && e.status !== 'Completed')
  const nextReview = evaluations.map(e => e.date).sort()[0] || timing.review || ''
  const consultation = complaintsOf(chart, ctx.sectionData('2'))
  const savedComplaints = plan.complaints || []
  const complaints = savedComplaints.map(c => ({ id: c.id, name: c.name, before: score(c.arrival), after: score(c.departure),
    adherence: c.adherence || '', adherenceReason: c.adherenceReason || '', change: '', progress: c.progress || '' }))
  for (const c of consultation) {
    if (c.title && !complaints.some(row => row.id === c.uid || row.name === c.title)) {
      complaints.push({ id: c.uid || c.title, name: c.title, before: '', after: '', change: '', adherence: '', progress: '' })
    }
  }
  const priorRows = previousNote?.extras?.daily?.complaints || []
  for (const complaint of complaints) {
    const prior = priorRows.find(row => row.id && row.id === complaint.id)
    if (prior) {
      complaint.previousBefore = score(prior.before)
      complaint.previousAfter = score(prior.after)
    }
  }
  const services = (plan.services || []).filter(s => s.status === 'Performed').map(s => ({
    code: s.code, name: [s.name, s.activity !== s.name && s.activity, s.pack && s.pack + ' pack', s.device].filter(Boolean).join(' / '),
    location: (s.locations || []).map(l => [l.name, l.side].filter(Boolean).join(' ')).filter(Boolean).join(', '),
    sets: score(s.sets), reps: score(s.reps), minutes: score(s.minutes), outcome: s.outcome || '', price: score(s.price),
    details: [['Program', s.program], ['Weight (lb)', s.weight], ['Angle', s.angle], ['Repeat', s.repeat],
      ['Acuity', s.acuity], ['Mode', s.mode], ['Intensity', s.intensity]].filter(([, v]) => score(v).trim())
      .map(([label, v]) => label + ': ' + v).join(', '),
  }))
  const recordedFields = (fields, data) => fieldLines(fields.filter(f => data[f.k] != null), data)
  const examFindings = [...recordedFields(GENERAL_OBSERVATION_FIELDS, exam),
    ...(exam.observations || []).flatMap((o, i) => {
      const lines = recordedFields(OBSERVATION_FIELDS, o)
      return lines.length ? ['Observation ' + (i + 1) + ' – ' + lines.join(', ')] : []
    })].join('\n')
  return { complaints, services, previousMeasures: previousSoapMeasures(previousNote), mobility: {}, cervical: '', lumbar: '', examFindings,
    imaging: imagingNotes(current('6B')).join('\n'), stage: plan.course?.stages?.find(s => s.id === plan.course.activeId)?.name || plan.stage || plan.legacyPlan?.stage || '',
    goals: plan.goal1 || '', homeCare: plan.homeCare || '', nextVisit: care.nextStep || '',
    scheduling: [timing.frequency, timing.length && timing.length + ' ' + timing.unit, timing.notes].filter(Boolean).join(' · '),
    nextReview, treatment: plan.progression || '' }
}
