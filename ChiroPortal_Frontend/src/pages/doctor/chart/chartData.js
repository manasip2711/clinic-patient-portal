// Lists and helpers for the doctor's Patient details menu (items 1 to 9).
// The wording, the options and the order follow the approved "Doctor Portal Flow" design.
// To change a pick list (for example the procedures), edit the list here.

/* ---------- the menu: 7 items, 17 sections, then SOAP note (8) and Voice recorder (9) ---------- */
export const MENU = [
  { n: 1, id: 'history', label: 'History', lead: 'What the patient reported before the visit and their past medical history. The Health Inventory and Fitness Questionnaire come in from the patient portal; the doctor adds the history and previous care.', sections: [{ code: '1', label: 'History' }] },
  { n: 2, id: 'consultation', label: 'Consultation', lead: 'One chief complaint per "Desire treatment" item, each with its OPQRST details. The doctor reads them back with the patient, corrects them and confirms.', sections: [{ code: '2', label: 'Consultation' }] },
  { n: 3, id: 'exam', label: 'Examination', lettered: true, lead: 'Vital signs first for every patient, then the exams picked from the chief complaints. Each region\'s findings are kept together; additional joints can be selected before fitness.', sections: [
    { code: '3A', letter: 'A', label: 'Vital signs' }, { code: '3B', letter: 'B', label: 'Patient examination' }, { code: '3C', letter: 'C', label: 'Range of motion' },
    { code: '3D', letter: 'D', label: 'Orthopedic and neurological testing' }, { code: '3E', letter: 'C', label: 'Fitness exam' },
  ] },
  { n: 4, id: 'diagnosis', label: 'Diagnosis', lead: 'Select a body part and diagnosis code, search the clinic list, or enter a diagnosis manually. Save to confirm your choices for this visit.', sections: [{ code: '4', label: 'Diagnosis' }] },
  { n: 5, id: 'plan', label: 'Treatment plan', lead: 'Review the chief complaints, document today’s services and set the next steps with the patient.', sections: [{ code: '5', label: 'Treatment plan' }] },
  // 6A keeps the code '6' it always had; Image testing and Laboratory testing moved here from Examination (codes 6B and 6C).
  { n: 6, id: 'rof', label: 'Report of findings', lettered: true, lead: 'Review the findings with the patient, agree on treatment and costs, and prepare a report for the selected recipients.', sections: [
    { code: '6', letter: 'A', label: 'Report of findings' }, { code: '6B', letter: 'B', label: 'Image testing' }, { code: '6C', letter: 'C', label: 'Laboratory testing' },
  ] },
  { n: 7, id: 'services', label: 'Clinical services', lettered: true, lead: 'Everything around the care: referrals and records, evaluation dates, the stage of care, scheduling and payments.', sections: [
    { code: '7A', letter: 'A', label: 'Referrals' }, { code: '7B', letter: 'B', label: 'Evaluation dates' }, { code: '7C', letter: 'C', label: 'Care' },
    { code: '7D', letter: 'D', label: 'Scheduling appointments' }, { code: '7E', letter: 'E', label: 'Payments' },
  ] },
]
export const FLAT = MENU.flatMap(item => item.sections.map(section => ({ ...section, parent: item })))
export const SOAP = 'soap', VOICE = 'voice'
export const isChartCode = code => FLAT.some(section => section.code === code)

/* ---------- small helpers ---------- */
export const newId = () => crypto.randomUUID()
export const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
export function formatDate(value) {
  if (!value) return '—'
  const d = new Date(String(value).length === 10 ? value + 'T12:00:00' : value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
export function formatTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
export const formatDateTime = value => value ? formatDate(value) + ', ' + formatTime(value) : '—'
export const clock = seconds => String(Math.floor((seconds || 0) / 60)).padStart(2, '0') + ':' + String(Math.floor((seconds || 0) % 60)).padStart(2, '0')

/* ---------- regions ---------- */
export const REGIONS = ['Cervical spine', 'Thoracic spine', 'Lumbar spine', 'Sacrum / pelvis', 'Shoulder', 'Elbow', 'Wrist', 'Hand / Fingers', 'Hip', 'Knee', 'Ankle / Foot / Toes', 'TMJ']
// Health Inventory body areas -> the region the doctor examines
export const AREA_REGION = {
  headache: 'TMJ', neckPain: 'Cervical spine', armsHands: 'Cervical spine',
  shoulderPain: 'Shoulder', shoulderBladePain: 'Cervical spine', midBackPain: 'Thoracic spine',
  lowBackPain: 'Lumbar spine', hipPain: 'Hip', buttockPain: 'Lumbar spine', kneePain: 'Knee',
  legsFeet: 'Ankle / Foot / Toes', tmj: 'TMJ',
  upperArm: 'Cervical spine', lowerArm: 'Cervical spine', elbow: 'Elbow', wrist: 'Wrist',
  hand: 'Hand / Fingers', fingers: 'Hand / Fingers', upperLeg: 'Hip', lowerLeg: 'Knee',
  ankle: 'Ankle / Foot / Toes', foot: 'Ankle / Foot / Toes', toes: 'Ankle / Foot / Toes',
}

export const POSTURES = ['Normal', 'Forward head', 'Rounded shoulders', 'Increased lumbar lordosis', 'Antalgic lean', 'Other']
export const GAITS = ['Normal', 'Antalgic', 'Limp left', 'Limp right', 'Other']
export const SIDES = ['Central', 'Left', 'Right', 'Both']
export const SWELLING = ['None', 'Effusion', 'Edema', 'Both']

/* ---------- Palpation (3B) ---------- */
export const TSNP = ['T', 'S', 'N', 'P']
export const PN = ['P', 'N']
export const PALPATION_CT = ['Suboccipital musculature', 'SCM musculature', 'Paraspinal musculature C/T', 'Trapezius · upper (UT)', 'Trapezius · middle (MT)', 'Trapezius · lower (LT)']
export const PALPATION_LP = ['Paraspinal musculature T/L', 'Piriformis musculature', 'Gluteal musculature']

/* ---------- 3C Range of motion: [movement, normal] ---------- */
const spine = (f, e, r, l) => [['Flexion', f], ['Extension', e], ['Left rotation', r], ['Right rotation', r], ['Left lateral flexion', l], ['Right lateral flexion', l]]
const both = list => list.flatMap(([move, normal]) => [['Left ' + move.toLowerCase(), normal], ['Right ' + move.toLowerCase(), normal]])
export const ROM_SETS = {
  'Cervical spine': spine('60+', '75+', '80+', '45+'),
  'Thoracic spine': spine('60+', '25+', '30+', '25+'),
  'Thoracolumbar spine': spine('60+', '25+', '30+', '25+'),
  'Lumbar spine': spine('60+', '25+', '30+', '25+'),
  'Sacrum / pelvis': spine('60+', '25+', '30+', '25+'),
  'Shoulder': both([['Flexion', '180'], ['Extension', '50'], ['Abduction', '180'], ['Adduction', '50'], ['Internal rotation', '90'], ['External rotation', '90']]),
  'Elbow': both([['Flexion', '150'], ['Extension', '0'], ['Supination', '80'], ['Pronation', '80']]),
  'Wrist': both([['Flexion', '80'], ['Extension', '70'], ['Radial deviation', '20'], ['Ulnar deviation', '30']]),
  'Hand / Fingers': both([['MCP flexion', '90'], ['PIP flexion', '100'], ['DIP flexion', '90'], ['Thumb opposition', 'full']]),
  'Hip': both([['Flexion', '120'], ['Extension', '30'], ['Abduction', '45'], ['Adduction', '30'], ['Internal rotation', '45'], ['External rotation', '45']]),
  'Knee': both([['Flexion', '135'], ['Extension', '0']]),
  'Ankle / Foot / Toes': both([['Dorsiflexion', '20'], ['Plantarflexion', '50'], ['Inversion', '35'], ['Eversion', '15']]),
  'TMJ': [['Mouth opening (mm)', '40+'], ['Left lateral deviation (mm)', '10'], ['Right lateral deviation (mm)', '10'], ['Protrusion (mm)', '10']],
}
export const ROM_BLANK = spine('—', '—', '—', '—')
export const ROM_PAIN = ['No', 'Yes']

/* ---------- 3D Orthopedic testing: { section } starts a group, { label, single } is one test ---------- */
const sec = section => ({ section })
const test = label => ({ label })
const single = label => ({ label, single: true })   // one result, no left / right
export const ORTHO_CERVICAL = [sec('Cervical · general'), single('Soto-Hall'), sec('Cervical · nerve root compression (NRC)'), test('Foraminal compression'), single('Cervical distraction'), single('Maximum cervical compression'), test('Shoulder depression'), sec('Cervical · intervertebral disc (IVD)'), single('Dejerine\'s triad'), single('Swallowing'), sec('Cervical · neurovascular compression (NVC)'), test('V.B.A.I.'), test('Adson\'s'), test('Shoulder compression'), test('Wright\'s hyperabduction')]
export const ORTHO_LUMBAR = [sec('Lumbar · nerve root compression'), test('Bechterew\'s'), test('Kemp\'s'), test('Straight leg raise (SLR)'), test('Ely\'s'), test('Valsalva\'s'), sec('Lumbar · sacroiliac joint'), test('Gaenslen\'s'), test('Yeoman\'s'), test('Hoover\'s'), single('Double leg raise (DLR)'), single('Magnuson\'s')]
export const ORTHO_SETS = {
  'Cervical spine': ORTHO_CERVICAL, 'Thoracic spine': ORTHO_LUMBAR, 'Lumbar spine': ORTHO_LUMBAR, 'Sacrum / pelvis': ORTHO_LUMBAR,
  'Shoulder': ['Apley\'s scratch', 'Codman\'s drop arm', 'Speed\'s', 'Yergason\'s', 'Neer\'s impingement', 'Hawkins-Kennedy', 'Empty can'].map(test),
  'Elbow': ['Cozen\'s', 'Mill\'s', 'Golfer\'s elbow', 'Valgus stress', 'Varus stress', 'Tinel\'s at the elbow'].map(test),
  'Wrist': ['Phalen\'s', 'Reverse Phalen\'s', 'Tinel\'s at the wrist', 'Finkelstein\'s'].map(test),
  'Hand / Fingers': ['Froment\'s', 'Bunnel-Littler', 'Allen\'s'].map(test),
  'Hip': ['Patrick\'s (FABER)', 'Thomas', 'Trendelenburg', 'Ober\'s', 'Anvil'].map(test),
  'Knee': ['Anterior drawer', 'Posterior drawer', 'Lachman\'s', 'McMurray\'s', 'Apley\'s compression', 'Valgus stress', 'Varus stress'].map(test),
  'Ankle / Foot / Toes': ['Anterior drawer (ankle)', 'Talar tilt', 'Thompson\'s', 'Homan\'s'].map(test),
  'TMJ': ['Jaw deviation on opening', 'Clicking / crepitus', 'TMJ loading', 'Masseter palpation'].map(test),
}
export const ORTHO_REGION_TICKS = ['Cervical', 'Cervicothoracic', 'Thoracolumbar', 'Lumbar']

/* ---------- 3D Neurological testing ---------- */
export const REFLEX = ['Not tested', '0', '1', '2', '3']
export const REFLEX_SCORES = ['0', '1', '2', '3']
export const STRENGTH_SCORES = ['0', '1', '2', '3', '4', '5']
// Muscle strength grading 0-5 (Muscle strength grading document). Shown as the key above every strength grid.
export const STRENGTH_GRADES = [['0', 'Zero', 'No palpable or visible muscle contraction'], ['1', 'Trace', 'Slight muscle contraction, no joint movement'],
  ['2', 'Poor', 'Full range of motion with gravity eliminated'], ['3', 'Fair', 'Full range of motion against gravity, no added resistance'],
  ['4', 'Good', 'Full range of motion against gravity with moderate resistance'], ['5', 'Normal', 'Full range of motion against gravity with strong resistance']]
export const STRENGTH_TITLES = Object.fromEntries(STRENGTH_GRADES.map(([grade, word, finding]) => [grade, grade + ' · ' + word + ': ' + finding]))
// Palpation letters on the extremity forms (New Exam Forms Design uses T S N P I).
export const LETTER_TITLES = { T: 'Taut', S: 'Spasm', N: 'Normal', P: 'Pain', I: 'Inflammation (effusion / edema)', D: 'Joint dysfunction', X: 'Subluxation' }
// Movements tested in the bilateral myotome screen.
export const MYOTOMES = {
  cervical: ['Deltoid (C5)', 'Wrist extension (C6)', 'Triceps (C7)', 'Finger flexion (C8)', 'Finger abduction (T1)'],
  lumbar: ['Hip flexion (L2)', 'Knee extension (L3)', 'Ankle dorsiflexion (L4)', 'Great toe extension (L5)', 'Ankle plantarflexion (S1)'],
}
export const GRADE = ['Not tested', '5/5', '4/5', '3/5', '2/5', '1/5', '0/5']
export const NEURO_SETS = {
  'Cervical spine': { reflex: ['Biceps (C5)', 'Brachioradialis (C6)', 'Triceps (C7)'], strength: ['Shoulder abduction (C5)', 'Wrist extension (C6)', 'Elbow extension (C7)', 'Finger flexion (C8)', 'Finger abduction (T1)'] },
  'Thoracic spine': { reflex: ['Upper abdominal (T8–T10)', 'Lower abdominal (T10–T12)'], strength: ['Trunk flexion', 'Trunk extension'] },
  'Lumbar spine': { reflex: ['Patellar (L4)', 'Medial hamstring (L5)', 'Achilles (S1)'], strength: ['Hip flexion (L2)', 'Knee extension (L3)', 'Ankle dorsiflexion (L4)', 'Great toe extension (L5)', 'Ankle plantarflexion (S1)'] },
  'Sacrum / pelvis': { reflex: ['Achilles (S1)'], strength: ['Hip extension (S1)', 'Ankle plantarflexion (S1)'] },
  'Shoulder': { reflex: ['Biceps (C5)'], strength: ['Shoulder abduction (C5)', 'Elbow flexion (C5–C6)'] },
  'Elbow': { reflex: ['Biceps (C5)', 'Brachioradialis (C6)', 'Triceps (C7)'], strength: ['Elbow flexion (C5–C6)', 'Elbow extension (C7)', 'Wrist extension (C6)'] },
  'Wrist': { reflex: ['Brachioradialis (C6)'], strength: ['Wrist extension (C6)', 'Wrist flexion (C7)', 'Grip (C8)'] },
  'Hand / Fingers': { reflex: ['Hoffmann\'s'], strength: ['Grip (C8)', 'Finger flexion (C8)', 'Finger abduction (T1)'] },
  'Hip': { reflex: ['Patellar (L4)'], strength: ['Hip flexion (L2)', 'Hip adduction (L3)', 'Hip abduction (L5)', 'Hip extension (S1)'] },
  'Knee': { reflex: ['Patellar (L4)', 'Medial hamstring (L5)'], strength: ['Knee extension (L3–L4)', 'Knee flexion (L5–S1)'] },
  'Ankle / Foot / Toes': { reflex: ['Achilles (S1)'], strength: ['Ankle dorsiflexion (L4)', 'Great toe extension (L5)', 'Ankle plantarflexion (S1)'] },
  'TMJ': { reflex: ['Jaw jerk (CN V)'], strength: ['Jaw clench (CN V)', 'Facial expression (CN VII)'] },
}

/* ---------- 6B Image testing, 6C Laboratory testing ---------- */
export const STUDIES = ['None', 'X-ray', 'MRI', 'CT', 'Ultrasound', 'DEXA', 'Mammogram']
export const COPY_OPTIONS = ['Viewed only · returned to patient', 'Copy kept in the chart', 'Scanned into the chart']
export const RELEASE_OPTIONS = ['Not needed', 'Not requested', 'Signed · ready to fax', 'Faxed · waiting', 'Received']
export const CENTER_CHOOSE = 'Choose an imaging center…', CENTER_OTHER = 'Not in the list · enter by hand'
export const LAB_TESTS = ['None', 'CBC', 'CMP', 'Lipid panel', 'HbA1c', 'Vitamin D', 'Other']
export const LABS = ['LabCorp', 'Quest', 'Spectracell', 'Other']

/* ---------- 4 Diagnosis ---------- */
export const DX_MAX = 12

/* ---------- 5 Treatment plan ---------- */
export const STAGES = ['Acute (relief)', 'Corrective', 'Rehabilitative', 'Wellness / maintenance']
export const PROCEDURES = ['Spinal adjustment', 'Extremity adjustment', 'Electrical stimulation', 'Ultrasound', 'Heat / ice', 'Stretching', 'Strengthening', 'Soft tissue / massage']
export const MEALS = ['Breakfast', 'Breakfast snack', 'Lunch', 'Lunch snack', 'Dinner', 'Dinner snack']
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const PLAN_DEFAULTS = { start: '', stage: STAGES[0], times: '3', per: 'week', len: '6', unit: 'weeks' }

// Visits planned = times x duration; end date = start + duration. A month counts as about 4.3 weeks when the units differ.
export function planMath(plan) {
  const WPM = 52 / 12
  const p = { ...PLAN_DEFAULTS, ...plan }
  const times = Math.max(0, parseFloat(p.times) || 0), length = Math.max(0, parseFloat(p.len) || 0)
  const weeks = p.unit === 'months' ? length * WPM : length
  const perWeek = p.per === 'month' ? times / WPM : p.per === 'day' ? times * 7 : times
  const visitsPlanned = Math.round(perWeek * weeks)
  const sameUnit = (p.per === 'week' && p.unit === 'weeks') || (p.per === 'month' && p.unit === 'months')
  const visitsText = times && length
    ? visitsPlanned + '  (' + times + ' × per ' + p.per + ' × ' + length + ' ' + p.unit + (sameUnit ? '' : ', about ' + (p.unit === 'months' ? (length * WPM).toFixed(1) + ' weeks' : (length / WPM).toFixed(1) + ' months')) + ')'
    : '—'
  let endDate = ''
  const d = new Date((p.start || '') + 'T12:00:00')
  if (!Number.isNaN(d.getTime()) && length) {
    if (p.unit === 'months') d.setMonth(d.getMonth() + Math.round(length)); else d.setDate(d.getDate() + Math.round(length * 7))
    endDate = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
  }
  return { visitsPlanned: times && length ? visitsPlanned : 0, visitsText, endDate, endText: endDate ? formatDate(endDate) : '—' }
}

/* ---------- 6 Report of findings ---------- */
export const REPORT_PARTS = [['1', '1 · History'], ['2', '2 · Consultation'], ...FLAT.filter(s => s.parent.id === 'exam').map(s => [s.code, s.code + ' · ' + s.label]), ['4', '4 · Diagnosis'], ['5', '5 · Treatment plan'], ['6B', '6B · Image testing'], ['6C', '6C · Laboratory testing']]
export const EXAM_PART_CODES = FLAT.filter(s => s.parent.id === 'exam').map(s => s.code)
export const REPORT_OTHER = [['pwp', 'Personal Wellness Plan'], ['fitrep', 'Fitness report (today\'s exam)'], ['results', 'Imaging and lab results']]

/* ---------- 7 Clinical services ---------- */
export const REFERRED_TO = ['Physician', 'Specialist', 'Physical therapy', 'Imaging center', 'Laboratory', 'Other']
export const REF_GROUPS = ['All specialties', 'Primary care', 'Orthopedics', 'Neurology / Neurosurgery', 'Pain management', 'Physical therapy / Rehab', 'Chiropractic', 'Cardiology / Vascular', 'OB/GYN', 'Pediatrics', 'Podiatry', 'Other specialties', 'Specialty not listed']
export const REF_CHOOSE = 'Choose a doctor…', REF_OTHER = 'Other · not in the list (enter by hand)'
export const REFERRAL_RELEASE = ['Not needed', 'Signed · ready to fax', 'Faxed · waiting', 'Received']
export const EVAL_TYPES = ['Re-examination', 'Progress report', 'Fitness exam (quarterly)', 'Personal Wellness Plan reassessment', 'Imaging / lab review', 'Other examination']
export const CARE_STATUS = ['Active', 'On hold', 'Discharged', 'Released to wellness']

/* ---------- reading the patient's questionnaires (three saved shapes exist) ---------- */
// Returns [{ key, label, past, current, desire, left, right }] for the Health Inventory / Health Questionnaire.
export function healthRows(copy, config) {
  if (!copy) return []
  let answers
  try { answers = JSON.parse(copy.answersJson) } catch { return [] }
  if (!answers || copy.format !== 'table') return []
  return config.rows.map(row => {
    const inventory = answers.complaints?.[row.key], table = answers.rows?.[row.key]
    if (inventory) return { key: row.key, label: row.label, desire: Boolean(inventory.desireTreatment), left: Number(inventory.leftPain) || 0, right: Number(inventory.rightPain) || 0, hasPain: true }
    if (table) return { key: row.key, label: row.label, past: Boolean(table.past), current: Boolean(table.current), desire: Boolean(table.desireTreatment), hasPain: false }
    return null
  }).filter(Boolean)
}
export function healthNotes(copy) {
  try { const answers = JSON.parse(copy?.answersJson ?? '{}'); return answers.notes || answers.otherComplaints || '' } catch { return '' }
}
export function fitnessRows(copy, config) {
  if (!copy || copy.format !== 'table') return []
  let answers
  try { answers = JSON.parse(copy.answersJson) } catch { return [] }
  return config.rows.map(row => { const value = answers?.rows?.[row.key]; return value ? { key: row.key, label: row.label, status: value.status || 'Not recorded', desireChange: Boolean(value.desireChange), text: value.text || '' } : null }).filter(Boolean)
}
