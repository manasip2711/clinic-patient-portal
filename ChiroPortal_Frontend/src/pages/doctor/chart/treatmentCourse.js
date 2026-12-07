// Each encounter owns its visit record. Other stages hold the planned services for later visits.
export function newCareStage(id, name = 'Stage 1') {
  return { id, name, visits: '1', times: '', per: 'week', length: '', unit: 'weeks', services: [] }
}

export function stageFrequency(stage) {
  return stage?.times ? stage.times + ' per ' + stage.per : stage?.frequencyNote || ''
}

function nextDate(start, length, unit) {
  if (!start || !Number.isInteger(Number(length)) || Number(length) < 1) return ''
  const day = new Date(start + 'T00:00:00Z')
  if (!Number.isFinite(day.getTime())) return ''
  if (unit === 'months') {
    const date = day.getUTCDate()
    day.setUTCDate(1)
    day.setUTCMonth(day.getUTCMonth() + Number(length) + 1, 0)
    day.setUTCDate(Math.min(date, day.getUTCDate()))
  } else day.setUTCDate(day.getUTCDate() + 7 * Number(length))
  return day.toISOString().slice(0, 10)
}

export function stageSchedule(course) {
  if (!course) return []
  let first = Number(course.startVisit), start = course.startDate
  return course.stages.map(stage => {
    const last = first + Math.max(1, Number(stage.visits) || 1) - 1
    const end = nextDate(start, stage.length, stage.unit)
    const item = { stage, first, last, start, end }
    first = last + 1
    start = end
    return item
  })
}

export function courseForVisit(plan, visit) {
  if (plan.course) return plan
  const legacy = plan.legacyPlan || {}
  const stage = newCareStage('stage-' + visit.encounterId, legacy.stage || 'Stage 1')
  stage.frequencyNote = plan.frequency || ''
  if (legacy.times) Object.assign(stage, { times: String(legacy.times), per: legacy.per || 'week' })
  if (legacy.len) Object.assign(stage, { length: String(legacy.len), unit: legacy.unit || 'weeks' })
  if (Number(legacy.visitsPlanned) > 0) stage.visits = String(legacy.visitsPlanned)
  const course = { startVisit: visit.visitNumber, startDate: legacy.start || visit.examDate, activeId: stage.id, stages: [stage] }
  return { ...plan, course, frequency: stageFrequency(stage) }
}

export function servicesForStage(plan, stageId) {
  if (stageId === plan.course.activeId) return plan.services
  return plan.course.stages.find(s => s.id === stageId)?.services || []
}

export function withStageServices(plan, stageId, services) {
  if (stageId === plan.course.activeId) return { ...plan, services }
  return { ...plan, course: { ...plan.course, stages: plan.course.stages.map(s => s.id === stageId ? { ...s, services } : s) } }
}

export function applyCourse(plan, course, visitNumber) {
  const active = stageSchedule(course).find(s => visitNumber >= s.first && visitNumber <= s.last)?.stage
  const activeId = active?.id || null
  if (activeId === plan.course.activeId)
    return { ...plan, course: { ...course, activeId }, frequency: stageFrequency(active) }
  const stages = course.stages.map(stage => {
    if (stage.id === activeId) return { ...stage, services: [] }
    if (stage.id === plan.course.activeId) return { ...stage, services: plan.services }
    return stage
  })
  return { ...plan, course: { ...course, activeId, stages }, services: active?.services || [], frequency: stageFrequency(active) }
}

export function carryServices(rows, complaints) {
  const open = new Set(complaints.filter(c => c.status !== 'Released').map(c => c.id))
  return (rows || []).filter(s => s.status !== 'Deferred' && (!s.complaintIds?.length || s.complaintIds.some(id => open.has(id))))
    .map(s => ({ ...s, status: 'Planned', outcome: '', complaintIds: (s.complaintIds || []).filter(id => open.has(id)) }))
}

export function carryCourse(plan, previous, visit, restart = false) {
  if (!previous?.course) return courseForVisit(plan, visit)
  const course = { ...previous.course, stages: previous.course.stages.map(stage =>
    ({ ...stage, services: carryServices(stage.services, plan.complaints) })) }
  if (restart) Object.assign(course, { startVisit: visit.visitNumber, startDate: visit.examDate })
  return applyCourse({ ...plan, course }, course, visit.visitNumber)
}
