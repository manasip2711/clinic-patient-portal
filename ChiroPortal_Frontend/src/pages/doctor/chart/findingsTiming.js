import { planMath } from './chartData'

export function scheduleFromPlan(plan) {
  const old = plan.legacyPlan || plan
  return {
    frequency: plan.frequency || (old.times && old.per ? old.times + ' per ' + old.per : ''),
    length: old.len || '', unit: old.unit || 'weeks', start: old.start || '',
    review: plan.nextReview || (old.start && old.len ? planMath(old).endDate : ''),
  }
}

export function scheduleLines(schedule) {
  const duration = schedule.length && schedule.length + ' ' + schedule.unit
  const details = [['Start of treatment', schedule.start], ['Frequency', schedule.frequency], ['Duration', duration],
    ['Estimated re-evaluation', schedule.review], ['Scheduling notes', schedule.notes]]
  return [...details.filter(([, value]) => value).map(([label, value]) => label + ': ' + value),
    ...(schedule.proposed || []).filter(v => v.date).map(v => 'Proposed ' + v.type + ': ' + v.date + (v.time ? ' ' + v.time + ' CT' : ''))]
}
