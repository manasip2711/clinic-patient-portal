import { average, bmiOf, bodyComposition, fixed, flexibilityGoal, genderCode, gripGoal, repsGoal, weightGoals } from './fitnessCalc'
import { area, number, text } from './fields'
import { FITNESS_GROUPS } from './sectionFields'

export const CARDIO_FIELDS = [
  number('targetLow', 'Target heart rate · low', 'bpm'), number('targetHigh', 'Target heart rate · high', 'bpm'),
  number('forestryPulse', 'Forestry step test · pulse after exercise', 'beats / 15 sec'),
  number('forestryMoc', 'Forestry step test · MOC'), text('cardioCategory', 'Fitness category'),
]
export const BODY_FIELDS = [
  ...FITNESS_GROUPS[3].fields, ...['Biceps', 'Forearm', 'Thigh', 'Calf'].map(label => number(label.toLowerCase(), label, 'in')),
  number('percentileGoal', 'Body fat percentile goal', '%', { max: 100 }), number('currentPercentileLow', 'Body fat percentile · low', '%', { max: 100 }),
  number('currentPercentileHigh', 'Body fat percentile · high', '%', { max: 100 }), number('idealFatLow', 'Ideal body fat · low', '%', { max: 100 }),
  number('idealFatHigh', 'Ideal body fat · high', '%', { max: 100 }), number('fatLoss', 'Desired fat loss', 'lb'),
]
export const NARRATIVE_FIELDS = [area('fitnessPlan', 'Fitness assessment and plan'), area('rehabPrescription', 'Rehabilitation prescription')]
export const REPORT_NAMES = { fitness: 'Fitness report', rehab: 'Rehabilitation report', aggregateFitness: 'Aggregate fitness report', aggregateRehab: 'Aggregate rehabilitation report' }

const entered = value => value !== undefined && value !== null && value !== ''
const round = value => value == null ? null : Number(fixed(value, 2))
const range = (low, high) => !entered(low) && !entered(high) ? null : [entered(low) ? low : '—', entered(high) ? high : '—'].join(' – ')
const goals = fn => [1, 2, 3].map(fn).filter(entered).join(' / ') || null
const trialAverage = (data, key) => average([1, 2, 3].map(n => data[key + n]))

export function fitnessMeasures(data = {}, vitals = {}, patient = {}, norms = []) {
  const gender = genderCode(data.sex) || genderCode(patient.gender)
  const body = bodyComposition({ skinfolds: [data.skinfold1, data.skinfold2, data.skinfold3], weight: vitals.weight, age: patient.age, gender, norms })
  const weights = weightGoals(vitals.weight, body.idealLow, body.idealHigh, data.weightPerMonth ?? 4)
  const ratio = Number(data.hip) > 0 && Number(data.waist) > 0 ? round(data.waist / data.hip) : null
  function measure(key, label, value, unit = '', computedGoal = null, norm = null) {
    const override = data.reportReferences?.[key] ?? {}
    return { key, label, value: entered(value) ? value : null, unit, norm: override.norm ?? norm, goal: override.goal ?? computedGoal }
  }
  const flex = trialAverage(data, 'sitReach')
  const grip = (key, label) => {
    const avg = trialAverage(data, key)
    return measure(key, label, round(avg), 'lb', goals(m => gripGoal(avg, m)))
  }
  const enduranceLabels = { flexionEndurance: 'Stability flexion', extensionEndurance: 'Stability extension', leftBridge: 'Left side bridge', rightBridge: 'Right side bridge' }
  return [
    { title: 'Cardiovascular', rows: [
      measure('systolic', 'Systolic pressure', vitals.systolic, 'mmHg'), measure('diastolic', 'Diastolic pressure', vitals.diastolic, 'mmHg'),
      measure('heartRate', 'Resting heart rate', vitals.heartRate, 'bpm'), measure('target', 'Target heart rate range', range(data.targetLow, data.targetHigh), 'bpm'),
      measure('forestryPulse', 'Post-step pulse', data.forestryPulse, 'beats / 15 sec'), measure('forestryMoc', 'Forestry step test (MOC)', data.forestryMoc),
      measure('cardioCategory', 'Fitness category', data.cardioCategory),
    ] },
    { title: 'Body composition', rows: [
      measure('weight', 'Body weight', vitals.weight, 'lb', weights.length ? weights.join(' / ') : null, range(body.idealLow, body.idealHigh)),
      measure('lean', 'Lean body mass', round(body.lean), 'lb'), measure('fatWeight', 'Fat weight', body.lean == null ? null : round(vitals.weight - body.lean), 'lb'),
      measure('fat', 'Body fat', round(body.fat), '%', range(data.idealFatLow, data.idealFatHigh)), measure('fatLoss', 'Desired fat loss', data.fatLoss, 'lb'),
      measure('percentile', 'Body fat percentile', range(data.currentPercentileLow, data.currentPercentileHigh), '', data.percentileGoal),
      measure('bmi', 'Body mass index', round(bmiOf(vitals.weight, vitals.height)), '', weights.length ? round(bmiOf(weights[2], vitals.height)) : null),
      measure('ratio', 'Waist / hip ratio', ratio), ...['waist', 'hip', 'biceps', 'forearm', 'thigh', 'calf'].map(key => measure(key, key[0].toUpperCase() + key.slice(1), data[key], 'in')),
      ...[1, 2, 3].map(n => measure('skinfold' + n, 'Skinfold ' + n, data['skinfold' + n], 'mm')),
    ] },
    { title: 'Trunk flexibility', rows: [
      ...[1, 2, 3].map(n => measure('sitReach' + n, 'Sit and reach · trial ' + n, data['sitReach' + n], 'in')),
      measure('flex', 'Sit and reach · average', round(flex), 'in', goals(m => flexibilityGoal(flex, Number(data.flexIncrement ?? 8), m))),
      measure('flexCategory', 'Flexibility category', data.flexCategory),
    ] },
    { title: 'Muscle strength and endurance', rows: [
      grip('gripLeft', 'Left grip · average'), grip('gripRight', 'Right grip · average'), measure('dominant', 'Dominant hand', data.dominant),
      measure('pushUps', 'Push-ups', data.pushUps, 'reps', goals(m => repsGoal(data.pushUps, m))),
      measure('curlUps', 'Curl-ups', data.curlUps, 'reps', goals(m => repsGoal(data.curlUps, m))),
      ...Object.entries(enduranceLabels).map(([key, label]) => measure(key, label, data[key], 'sec')),
      measure('armRaiseResult', 'Arm raises', data.armRaiseResult), measure('kneeSquatResult', 'Knee squats', data.kneeSquatResult),
      ...[['kneeBend','Knee bends'],['armRaise','Arm raises (earlier form)']].filter(([key]) => entered(data[key])).map(([key,label]) => measure(key,label,data[key],'reps')),
    ] },
  ]
}
export function fitnessReportLines(data, vitals, patient, norms) {
  return [
    ...fitnessMeasures(data, vitals, patient, norms).flatMap(group => {
      const rows = group.rows.filter(row => [row.value, row.norm, row.goal].some(entered))
      return rows.length ? [group.title, ...rows.map(row => [row.label, row.value == null ? '' : row.value + (row.unit ? ' ' + row.unit : ''), row.norm ? 'Norm ' + row.norm : '', entered(row.goal) ? 'Goal ' + row.goal : ''].filter(Boolean).join(' · '))] : []
    }),
    ...NARRATIVE_FIELDS.filter(field => data[field.k]).map(field => field.label + ' · ' + data[field.k]),
  ]
}
