import { HEALTH_QUESTIONNAIRE, FITNESS_QUESTIONNAIRE } from '../../../constants/questionnaires'
import { REGION_EXAMS } from './regionExamForms'
import { fitnessReportLines } from './fitnessReport'
import { strengthFindings } from './fitnessCalc'
import {
  GENERAL_OBSERVATION_FIELDS, GOAL_FIELDS, HISTORY_FIELDS, IMAGING_BROUGHT_FIELDS, NEURO_CERVICAL_FIELDS,
  NEURO_LUMBAR_FIELDS, OBSERVATION_FIELDS, PATHOLOGICAL_FIELDS, VITAL_FIELDS_AFTER_BMI, bmi, complaintFields, fieldLines, labFields, neuroFields,
} from './sectionFields'
import { complaintSummary } from './complaintSummary'
import { complaintsOf } from './chartDerive'
import { imagingNotes, studyRows } from './imagingReferral'
import { VISIT_PLAN, visitPlanLines } from './visitPlan'
import { FLAT, MYOTOMES, ORTHO_CERVICAL, ORTHO_LUMBAR, PALPATION_CT, PALPATION_LP, PLAN_DEFAULTS, PROCEDURES, ROM_BLANK, ROM_SETS, fitnessRows, formatDate, healthRows, planMath } from './chartData'

// Turns the saved chart into the text of the Report of findings. Each part is a heading and a list of lines.
// The PDF uses a basic font, so the lines stay with plain characters.

const NOT_RECORDED = ['Not recorded.']
const plain = line => String(line).replaceAll('→', 'to').replaceAll('–', '-').replaceAll('—', '-').replaceAll('“', '"').replaceAll('”', '"').replaceAll('’', '\'').replaceAll('…', '...').replaceAll('≥', '>=')

function choiceLines(rows, values = {}) {
  return rows.filter(row => row.label).flatMap(row => {
    const value = values[row.label] ?? {}
    const parts = ['Left', 'Right', 'Result'].filter(side => value[side]).map(side => (side === 'Result' ? '' : side.toLowerCase() + ' ') + value[side])
    return parts.length ? [row.label + ': ' + parts.join(', ')] : []
  })
}
function romLines(rows, values = {}) {
  return rows.flatMap(([move, normal]) => {
    const row = values[move] ?? {}
    const measured = row.deg !== undefined && row.deg !== null && row.deg !== ''
    if (!measured && !row.note && (!row.pain || row.pain === 'Not assessed')) return []
    return [move + (measured ? ' ' + row.deg + ' of ' + normal : '') + (row.pain && row.pain !== 'Not assessed' ? ' (pain: ' + row.pain + ')' : '') + (row.note ? ' ' + row.note : '')]
  })
}
const centerLine = center => center?.name ? [('Imaging center: ' + center.name + (center.phone ? ', ' + center.phone : ''))] : []
const titled = (title, lines) => lines.length ? [title + ':', ...lines.map(line => '  ' + line)] : []
const labels = list => list.map(label => ({ label }))

const PARTS = {
  '1': (data, chart) => {
    const health = healthRows(chart.questionnaires.health, HEALTH_QUESTIONNAIRE).filter(row => row.desire)
    const fitness = fitnessRows(chart.questionnaires.fitness, FITNESS_QUESTIONNAIRE).filter(row => /have/i.test(row.status))
    return [
      ...health.map(row => 'Health Inventory - ' + row.label + ': desire treatment' + (row.hasPain ? ', pain left ' + row.left + '/10, right ' + row.right + '/10' : '')),
      ...(fitness.length ? ['Fitness Questionnaire - have problem: ' + fitness.map(row => row.label + (row.desireChange ? ' (wants a behavior-change program)' : '')).join('; ')] : []),
      ...fieldLines(HISTORY_FIELDS.filter(field => data[field.k] != null), data),
    ]
  },
  '2': (data, chart) => [
    ...complaintsOf(chart, data).flatMap((complaint, index) => titled('Chief complaint ' + (index + 1) + ' - ' + (complaint.title || 'untitled'), [complaintSummary(complaint), ...fieldLines(complaintFields(false).slice(1), complaint)])),
    ...(data.other ? ['Any other problem: ' + data.other] : []),
  ],
  '3A': data => [
    ...(data.systolic || data.diastolic ? ['Blood pressure ' + (data.systolic || '?') + ' / ' + (data.diastolic || '?') + ' mmHg'] : []),
    ...(data.heartRate ? ['Heart rate ' + data.heartRate + ' bpm'] : []), ...(data.oxygen ? ['Oxygen saturation ' + data.oxygen + '%'] : []),
    ...(data.weight || data.height ? ['Weight ' + (data.weight || '?') + ' lb, height ' + (data.height || '?') + ' in' + (bmi(data) ? ', BMI ' + bmi(data) : '')] : []),
    ...fieldLines(VITAL_FIELDS_AFTER_BMI, data),
  ],
  '3B': (data, chart, get) => {
    const palpation = data.palpation ?? {}
    return [
      ...fieldLines(GENERAL_OBSERVATION_FIELDS.filter(field => data[field.k] != null), data),
      ...(data.observations ?? []).flatMap((observation, index) => titled('Observation ' + (index + 1), fieldLines(OBSERVATION_FIELDS.filter(field => observation[field.k] != null), observation))),
      ...titled('Palpation report 1 - Cervical / thoracic musculature', choiceLines(labels(PALPATION_CT), palpation.report1)),
      ...titled('Palpation report 2 - Lumbar / pelvic musculature', choiceLines(labels(PALPATION_LP), palpation.report2)),
      ...(palpation.added ?? []).flatMap((report, index) => titled('Palpation report ' + (index + 3) + (report.region ? ' - ' + report.region : ''), choiceLines(labels(Object.keys(report.values ?? {})), report.values))),
      ...regionParts(get, 'palpation'),
    ]
  },
  '3C': (data, chart, get) => [
    ...titled('Report 1 - Cervical spine', romLines(ROM_SETS['Cervical spine'], data.report1)),
    ...titled('Report 2 - Thoracolumbar spine', romLines(ROM_SETS['Thoracolumbar spine'], data.report2)),
    ...(data.added ?? []).flatMap((report, index) => titled('Report ' + (index + 3) + (report.region ? ' - ' + report.region : ''), romLines(ROM_SETS[report.region === 'Headache / TMJ' ? 'TMJ' : report.region] ?? ROM_BLANK, report.values))),
    ...regionParts(get, 'rom'),
  ],
  '3D': (data, chart, get) => {
    const ortho = data.orthopedic ?? {}, neuro = data.neurological ?? {}
    const score = (row, side) => String(neuro.strength?.[row]?.[side] ?? '')
    const strengthRows = [...MYOTOMES.cervical, ...MYOTOMES.lumbar].filter(row => score(row, 'Left') || score(row, 'Right'))
    return [
      ...(Object.keys(ortho.regions ?? {}).filter(key => ortho.regions[key]).length ? ['Regions examined: ' + Object.keys(ortho.regions).filter(key => ortho.regions[key]).join(', ')] : []),
      ...titled('Orthopedic report 1 - Cervical spine', choiceLines(ORTHO_CERVICAL, ortho.cervical)),
      ...titled('Orthopedic report 2 - Lumbar spine', choiceLines(ORTHO_LUMBAR, ortho.lumbar)),
      ...(ortho.legLength ? ['Leg length difference ' + ortho.legLength + ' cm' + (ortho.shorterSide && ortho.shorterSide !== 'None' ? ', shorter side ' + ortho.shorterSide.toLowerCase() : '')] : []),
      ...(ortho.added ?? []).flatMap((report, index) => {
        const rows = labels(Object.keys(report.values ?? {}))
        const lines = choiceLines(rows, report.values).map(line => { const key = line.split(':')[0]; return report.names?.[key] ? line.replace(key, report.names[key]) : line })
        return titled('Orthopedic report ' + (index + 3) + (report.region ? ' - ' + report.region : ''), lines)
      }),
      ...titled('Neurological report 1 - Cervical spine', fieldLines(NEURO_CERVICAL_FIELDS, neuro.cervical)),
      ...titled('Neurological report 2 - Lumbar spine', fieldLines(NEURO_LUMBAR_FIELDS, neuro.lumbar)),
      ...titled('Muscle strength (0-5, left / right)', [...strengthRows.map(row => row + ': left ' + (score(row, 'Left') || '-') + '/5, right ' + (score(row, 'Right') || '-') + '/5'),
        ...(strengthRows.length ? strengthFindings(strengthRows, neuro.strength).map(note => 'Weakness or side difference - ' + note) : [])]),
      ...titled('Gait tests', choiceLines(labels(['Heel walk', 'Toe walk']), neuro.gait)),
      ...titled('Pathological reflexes', fieldLines(PATHOLOGICAL_FIELDS, neuro.pathological)),
      ...(neuro.added ?? []).flatMap((report, index) => titled('Neurological report ' + (index + 3) + (report.region ? ' - ' + report.region : ''), fieldLines(neuroFields(report.region), report.values))),
      ...regionParts(get, 'orthoNeuro'),
    ]
  },
  '3E': (data, chart, get) => fitnessLines(data, chart, get),
  '6B': data => imagingLines(data),
  '6C': data => labLines(data),
  '4': data => {
    const list = (data.diagnoses ?? []).filter(row => row.code)
    return [...list.map((row, index) => (index + 1) + '. ' + row.code + ' - ' + (row.description || '') + (row.group ? ' [' + row.group + (row.subBody ? ' > ' + row.subBody : '') + ']' : '') + (index === 0 ? ' (primary)' : '')), ...(data.impression ? ['Clinical impression: ' + data.impression] : [])]
  },
  '5': data => {
    if (data.format === VISIT_PLAN) return visitPlanLines(data)
    const plan = { ...PLAN_DEFAULTS, ...data }, math = planMath(plan)
    const given = PROCEDURES.filter(name => data.procedures?.[name])
    return [
      'Stage of care: ' + plan.stage + '. Visits planned: ' + math.visitsText.replace(/\s+/g, ' ') + '.',
      ...(plan.start ? ['Plan dates: ' + formatDate(plan.start) + ' to ' + math.endText + '.'] : []),
      ...(given.length ? ['Procedures: ' + given.join(', ').toLowerCase() + '.'] : []),
      ...(data.procedures?.notes ? ['Procedure notes: ' + data.procedures.notes] : []),
    ]
  },
}

/* ---------- extremity exams (AFTExam ... HandFingerExam) ---------- */
const sideLetters = (value, key) => [['left', value[key + 'L']], ['right', value[key + 'R']]].filter(([, v]) => v != null && v !== '').map(([side, v]) => side + ' ' + String(v).split('').join(' '))
function regionLines(spec, value, part) {
  if (part === 'palpation') return [
    ...(value.ExamSide ? ['Side examined: ' + value.ExamSide.toLowerCase()] : []),
    ...spec.palpation.flatMap(group => group.items.flatMap(item => { const parts = sideLetters(value, item.key); return parts.length ? [item.label + ': ' + parts.join(', ')] : [] })),
    ...spec.pulses.filter(pulse => value[pulse.key] != null).map(pulse => pulse.label + ': ' + (value[pulse.key] ? 'yes' : 'no')),
    ...(value.Comments ? ['Comments: ' + value.Comments] : []),
  ]
  if (part === 'rom') return [
    ...spec.rom.flatMap(group => group.items.flatMap(item => {
      const deg = value[item.key + 'Deg'], pain = value[item.key + 'Pain']
      return deg != null && deg !== '' || pain ? [group.title + ' ' + item.label.toLowerCase() + (deg != null && deg !== '' ? ' ' + deg + ' of ' + item.normal : '') + (pain ? ' (pain)' : '')] : []
    })),
    ...spec.romSelects.filter(item => value[item.key]).map(item => item.label + ': ' + value[item.key].toLowerCase()),
  ]
  return [
    ...spec.ortho.filter(item => value[item.key]).map(item => item.label + ': ' + (value[item.key] === 'P' ? 'positive' : 'negative')),
    ...(value.Esthesia ? ['Sensation: ' + value.Esthesia.toLowerCase()] : []),
    ...spec.reflexes.flatMap(item => { const parts = sideLetters(value, item.key + 'Reflex'); return parts.length ? [item.label + ' reflex: ' + parts.join(', ')] : [] }),
    ...spec.strength.flatMap(group => group.items.filter(item => value[item.key] != null && value[item.key] !== '').map(item => 'Strength ' + group.title.toLowerCase() + ' ' + item.label.toLowerCase() + ': ' + value[item.key] + '/5')),
  ]
}
function regionParts(get, part) {
  if (!get) return []
  const title = { palpation: 'inspection and palpation', rom: 'range of motion', orthoNeuro: 'orthopedic and neurological' }[part]
  return REGION_EXAMS.flatMap(spec => { const value = get('rx:' + spec.key).data; return value ? titled(spec.label + ' - ' + title, regionLines(spec, value, part)) : [] })
}

/* ---------- fitness ---------- */
function fitnessLines(data, chart, get) {
  return fitnessReportLines(data, get?.('3A')?.data ?? {}, chart?.patient)

}

function imagingLines(data) {
  const brought = data.brought ?? {}, release = data.release ?? {}
  const report = (title, value) => titled(title, [
    ...studyRows(value).map(row => row.filter(Boolean).join(' - ') + (value.date ? ' ordered on ' + formatDate(value.date) : '')), ...centerLine(value.center),
    value.date && 'Referral date: ' + formatDate(value.date),
    value.examNotes && 'Doctor’s notes: ' + value.examNotes, value.result && 'Result / impression: ' + value.result,
    value.received && 'Report received' + (value.receivedOn ? ' ' + formatDate(value.receivedOn) : ''),
    value.rofComplete && 'Imaging review complete' + (value.rofDate ? ' ' + formatDate(value.rofDate) : ''),
  ].filter(Boolean))
  return [
    ...(brought.on ? titled('Imaging brought by the patient', [...fieldLines(IMAGING_BROUGHT_FIELDS, brought), ...centerLine(brought.center), ...(brought.copy ? ['Copy: ' + brought.copy] : []), ...(brought.review ? ['Review: ' + brought.review] : []), ...(brought.reviewed ? ['Reviewed by the doctor'] : [])]) : []),
    ...(release.status && release.status !== 'Not needed' ? ['Records release: ' + release.status + (release.center?.name ? ' - ' + release.center.name : '') + (release.faxedOn ? ', faxed ' + formatDate(release.faxedOn) : '')] : []),
    ...(data.report1 ? report('Imaging report 1', data.report1) : []),
    ...(data.added ?? []).flatMap((item, index) => report('Imaging report ' + (index + 2) + (item.region ? ' - ' + item.region : ''), item)),
    ...(data.notes ? ['Notes: ' + data.notes] : []),
  ]
}
function labLines(data) {
  const reports = [data.report1, ...(data.added ?? [])].filter(report => report && (report.test && report.test !== 'None' || report.result || report.nutrition))
  return reports.flatMap((report, index) => titled('Laboratory report ' + (index + 1), fieldLines(labFields(report).filter(field => report[field.k] != null), report)))
}

const OTHER_PARTS = {
  pwp: get => {
    const plan = get('5').data
    const lines = [...fieldLines(GOAL_FIELDS, plan), ...(plan.homeCare ? ['Home care and equipment: ' + plan.homeCare] : []), ...(plan.misc ? ['Miscellaneous: ' + plan.misc] : [])]
    const cells = plan.meal?.cells ?? {}
    const days = Object.keys(cells).filter(key => cells[key]?.trim())
    return [...lines, ...(days.length ? ['Meal plan:', ...days.map(key => '  ' + key.replace('|', ' - ') + ': ' + cells[key].trim())] : [])]
  },
  fitrep: (get, chart) => get('3E').saved ? PARTS['3E'](get('3E').data, chart, get) : [],
  results: get => {
    const imaging = get('6B').data, lab = get('6C').data
    const results = imagingNotes(imaging)
    return [
      ...(results.length ? results : ['No imaging results recorded.']),
      ...[lab.report1, ...(lab.added ?? [])].filter(report => report?.result).map(report => 'Laboratory - ' + (report.test === 'Other' ? report.testOther || 'test' : report.test || 'test') + ': ' + report.result),
    ]
  },
}

/**
 * keys: ticked parts ('1', '2', '3A' ... '3E', '4', '5', '6B', '6C', 'pwp', 'fitrep', 'results');
 * get(code) -> { data, saved }; get('rx:shoulder') -> the extremity exam ({ data: null } when there is none).
 */
export function chartReportParts(keys, get, chart, titles) {
  const sections = []
  for (const key of keys) {
    let lines
    if (PARTS[key]) {
      const part = get(key)
      const regionSaved = ['3B', '3C', '3D'].includes(key) && REGION_EXAMS.some(spec => get('rx:' + spec.key).data)
      lines = part.saved || regionSaved ? PARTS[key](part.data, chart, get) : NOT_RECORDED
    }
    else if (OTHER_PARTS[key]) lines = OTHER_PARTS[key](get, chart)
    else continue
    sections.push({ heading: titles[key] ?? FLAT.find(section => section.code === key)?.label ?? key, lines: (lines.length ? lines : NOT_RECORDED).map(plain) })
  }
  return sections.map(section => ({ heading: plain(section.heading), lines: section.lines.map(plain) }))
}
