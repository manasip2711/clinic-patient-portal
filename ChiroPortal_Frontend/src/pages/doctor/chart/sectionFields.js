import { text, number, date, select, area, check } from './fields'
import { GAITS, GRADE, LABS, LAB_TESTS, NEURO_SETS, POSTURES, REFLEX, REGIONS, SIDES, STAGES, STUDIES, SWELLING } from './chartData'

// The fields of each section, written once. The section screens draw them and the Report of findings reads them,
// so a label changed here changes in both places.

export const HISTORY_FIELDS = [
  date('reviewDate', 'Medical history review date'),
  select('status', 'Problem status', ['Current', 'Resolved']),
  select('imagingOnFile', 'Imaging on file?', ['No', 'Yes · patient has it', 'Yes · another provider has it']),
  text('imagingHeldBy', 'Who has the imaging / records?', 'Provider or facility'),
  area('history', 'Past medical history', 'Relevant past conditions and how the problems developed over time…'),
  area('previousCare', 'Previous care for these problems', 'Chiropractic, PT, medication, injections…'),
  text('medications', 'Medications'), text('surgeries', 'Surgeries / hospitalizations'), text('familyHistory', 'Family history'), text('work', 'Work and daily activity'),
  check('addRecordsRelease', 'Add a medical records release', { full: true }),
]

// OPQRST. fromInventory = the left / right pain came from the patient's Health Inventory and is shown, not typed.
export const complaintFields = fromInventory => [
  text('title', 'Desire treatment for', 'Body area or problem, e.g. Right knee pain', { full: true }),
  date('startDate', 'O · Onset — date symptoms started'),
  text('when', 'O · Onset — when did the most recent exacerbation happen?', 'Date or how long ago'),
  text('how', 'O · Onset — how did it happen?', 'Accident, lifting, gradual…'),
  text('worse', 'P · Provocation — what makes it worse?'),
  text('better', 'P · Palliation — what makes it better?'),
  area('quality', 'Q · Quality — describe the symptoms', 'Ache, sharp, burning, stiffness, numbness…'),
  select('radiates', 'R · Region / Radiation — does it radiate?', ['', 'No', 'Yes']),
  text('radFrom', 'R · From where, to where?', 'e.g. neck into right arm and hand'),
  number('left', fromInventory ? 'S · Severity — pain left (Health Inventory)' : 'S · Severity — pain left', '0–10', { max: 10 }),
  number('right', fromInventory ? 'S · Severity — pain right (Health Inventory)' : 'S · Severity — pain right', '0–10', { max: 10 }),
  number('today', 'S · Severity today (doctor)', '0–10', { max: 10 }),
  select('freq', 'T · Timing — frequency', ['', 'Intermittent', 'Constant']),
  text('prev', 'T · Have you had this symptom previously? If so, when?'),
  area('misc', 'Misc. notes'),
  check('confirmed', 'Confirmed with the patient during consultation', { full: true }),
]

export const GENERAL_OBSERVATION_FIELDS = [select('posture', 'Posture', POSTURES), select('gait', 'Gait', GAITS), text('notes', 'General notes', 'Anything else seen on inspection', { wide: true })]
export const OBSERVATION_FIELDS = [
  select('region', 'Region', ['Choose a region…', ...REGIONS]),
  select('side', 'Side', SIDES),
  select('swelling', 'Swelling / effusion / edema', SWELLING),
  text('where', 'Where?', 'Location of swelling'),
  text('joint', 'Observed joint dysfunction', 'Segments, restriction, fixation…'),
  text('tone', 'Muscle tone / spasm', 'Hypertonic, guarding…'),
  // One editable line each. Older visits saved all four in 'skin'; that text stays in the Skin line.
  text('skin', 'Skin', 'Color, temperature, lesions…'), text('scars', 'Scars', 'Location, surgical…'),
  text('bruising', 'Bruising', 'Location, size…'), text('deformity', 'Deformity', 'Alignment, swelling…'),
]

export const VITAL_FIELDS = [
  number('systolic', 'Blood pressure · systolic', 'mmHg'), number('diastolic', 'Blood pressure · diastolic', 'mmHg'),
  number('heartRate', 'Heart rate (resting)', 'bpm'), number('oxygen', 'Oxygen saturation', '%', { max: 100 }),
  number('weight', 'Weight', 'lb'), number('height', 'Height', 'inches'),
]
export const VITAL_FIELDS_AFTER_BMI = [number('temperature', 'Temperature', '°F'), area('notes', 'Notes', 'Anything to note about today\'s readings: retaken, patient anxious, just exercised…')]
export function bmi(vitals) {
  const weight = parseFloat(vitals?.weight), height = parseFloat(vitals?.height)
  return weight > 0 && height > 0 ? (703 * weight / (height * height)).toFixed(1) : ''
}

const leftRight = (name, options) => [select(name + ' · left', name + ' · left', options), select(name + ' · right', name + ' · right', options)]
export const NEURO_CERVICAL_FIELDS = [...leftRight('Biceps (C5)', REFLEX), ...leftRight('Brachioradialis (C6)', REFLEX), ...leftRight('Triceps (C7)', REFLEX), text('esthesias', 'Esthesias · C', 'Dermatome and finding'), select('strength', 'Muscle strength · upper', GRADE)]
export const NEURO_LUMBAR_FIELDS = [...leftRight('Patellar (L4)', REFLEX), ...leftRight('Achilles (S1)', REFLEX), text('esthesias', 'Esthesias · L', 'Dermatome and finding'), select('strength', 'Muscle strength · lower', GRADE)]
export const PATHOLOGICAL_FIELDS = [check('allNegative', 'All negative', { full: true }), text('babinski', 'Babinski\'s'), text('fingerNose', 'Finger to nose'), text('heelToe', 'Heel-toe'), text('clonus', 'Clonus (W/A)')]
// An added neurological report: the reflexes and muscles follow the region; with no region the doctor types them.
export function neuroFields(region) {
  const set = NEURO_SETS[region]
  if (!set) return [text('reflexName', 'Reflex tested', 'e.g. Patellar (L4)'), select('reflexLeft', 'Reflex · left', REFLEX), select('reflexRight', 'Reflex · right', REFLEX), text('muscleName', 'Muscle tested', 'e.g. Knee extension (L3)'), select('strengthLeft', 'Strength · left', GRADE), select('strengthRight', 'Strength · right', GRADE), text('esthesias', 'Esthesias', 'Dermatome and finding'), area('notes', 'Notes')]
  return [...set.reflex.flatMap(name => leftRight(name, REFLEX)), ...set.strength.flatMap(name => leftRight('Strength · ' + name, GRADE)), text('esthesias', 'Esthesias', 'Dermatome and finding'), area('notes', 'Notes')]
}

export const IMAGING_BROUGHT_FIELDS = [select('study', 'Study', STUDIES), text('views', 'Region / views', 'e.g. Cervical AP, lateral'), date('date', 'Date of the study')]
export const labFields = report => [
  select('test', 'Test ordered', LAB_TESTS),
  ...(report?.test === 'Other' ? [text('testOther', 'Other test', 'Type the test name')] : []),
  select('lab', 'Lab', LABS),
  ...(report?.lab === 'Other' ? [text('labOther', 'Other lab', 'Type the lab name')] : []),
  date('dateDrawn', 'Date drawn'), area('result', 'Result / values'), area('nutrition', 'Nutrition prescription from the lab report', 'Supplements or diet changes tied to the values'),
]

// Fitness exam fields follow "Fitness Exam Calculations" (Muscle Strength and Endurance Testing fields).
export const FITNESS_GROUPS = [
  { title: 'Flexibility · sit and reach', badge: 'Sit Reach and Grip form', fields: [number('sitReach1', 'Trial 1', 'in', { min: -30 }), number('sitReach2', 'Trial 2', 'in', { min: -30 }), number('sitReach3', 'Trial 3', 'in', { min: -30 })] },
  { title: 'Grip strength', fields: [number('gripLeft1', 'Left · trial 1', 'lb'), number('gripLeft2', 'Left · trial 2', 'lb'), number('gripLeft3', 'Left · trial 3', 'lb'), number('gripRight1', 'Right · trial 1', 'lb'), number('gripRight2', 'Right · trial 2', 'lb'), number('gripRight3', 'Right · trial 3', 'lb'), select('dominant', 'Dominant hand', ['Left', 'Right'])] },
  { title: 'Muscle strength and endurance', fields: [
    number('pushUps', 'Push-ups', 'reps'), number('curlUps', 'Curl-ups (rectus abdominis)', 'reps'),
    number('flexionEndurance', 'Hip flexors (iliopsoas)', 'sec'), number('extensionEndurance', 'Hip extensors (erector spinae / gluteal)', 'sec'),
    number('leftBridge', 'Left lateral stabilizer (quadratus lumborum)', 'sec'), number('rightBridge', 'Right lateral stabilizer (quadratus lumborum)', 'sec'),
    select('armRaiseResult', 'Arm raises', ['', 'WNL', 'Positive']), select('kneeSquatResult', 'Knee squats', ['', 'WNL', 'Positive']),
  ] },
  { title: 'Body composition and cardiovascular', fields: [number('skinfold1', 'Skinfold 1', 'mm'), number('skinfold2', 'Skinfold 2', 'mm'), number('skinfold3', 'Skinfold 3', 'mm'), number('waist', 'Waist', 'in'), number('hip', 'Hip', 'in')] },
]
// Older fitness exams recorded these as repetitions; they still print on the report when present.
export const FITNESS_LEGACY_FIELDS = [number('kneeBend', 'Knee bend (earlier form)', 'reps'), number('armRaise', 'Arm raise (earlier form)', 'reps')]
export const best = values => { const numbers = values.map(parseFloat).filter(n => !Number.isNaN(n)); return numbers.length ? Math.max(...numbers) : null }

export const PLAN_DATE_FIELDS = [
  date('start', 'Plan start date'), select('stage', 'Stage of care', STAGES),
  number('times', 'Visit frequency · how many times', 'visits'), select('per', 'Visit frequency · per', ['day', 'week', 'month']),
  number('len', 'Duration · how long'), select('unit', 'Duration · unit', ['weeks', 'months']),
]
export const GOAL_FIELDS = [area('goal1', 'Goal 1', 'Measurable, dated'), area('payoffs', 'Payoffs', 'What the patient gains'), date('miniGoalDate', 'Mini-goal date'), text('miniGoalReward', 'Mini-goal reward'), text('support', 'Support group / fitness buddies')]

// "Label: value" lines for the report, skipping empty answers. A dropdown left on its first choice counts as that choice.
const SKIP = ['', 'Not tested', 'None', 'Not assessed', 'Choose a region…']
export function fieldLines(fields, value = {}) {
  return fields.flatMap(field => {
    const answer = value[field.k] ?? (field.type === 'select' ? field.options[0] : undefined)
    if (field.type === 'check') return answer ? [field.label + ': yes'] : []
    if (answer == null || SKIP.includes(String(answer).trim())) return []
    return [field.label + ': ' + String(answer).trim() + (field.unit && field.type === 'number' ? ' ' + field.unit : '')]
  })
}
