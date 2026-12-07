import { HEALTH_QUESTIONNAIRE } from '../../../constants/questionnaires'
import { coveredAreas } from '../../../utils/opqrst'
import { LOCATIONS, doctorInventoryRows, symptomLocation } from './complaintLocations'
import { AREA_REGION, REGIONS, healthRows } from './chartData'

// What the chart works out from the patient's own answers.

// The chosen answer(s), with "Other" replaced by what the patient typed in its box
const withOther = (value, other) => {
  const typed = typeof other === 'string' ? other.trim() : ''
  const items = (Array.isArray(value) ? value : [value]).filter(Boolean).map(item => (item === 'Other' && typed ? typed : item))
  return items.join(', ')
}

/** The patient's OPQRST answers (Health Inventory) written into the doctor's chief complaint fields. */
function fromPatientOpqrst(answers, areaKey, label) {
  const o = answers?.opqrst?.[areaKey]
  const coveredBy = coveredAreas(answers)[areaKey]
  if (coveredBy) {
    const by = HEALTH_QUESTIONNAIRE.rows.find(row => row.key === coveredBy)?.label ?? coveredBy
    return { misc: `Patient: covered by the ${by} answers (pain spreads here).` }
  }
  if (!o) return {}
  // Neck / low back: the ticked places ("Other" = the typed words). Other areas: only the typed words.
  const spreadsTo = Array.isArray(o.spreadsTo) && o.spreadsTo.length ? withOther(o.spreadsTo, o.spreadsOther) : (o.spreadsOther || '')
  return {
    startDate: o.startDate ?? '',
    when: withOther(o.when, o.whenOther), how: withOther(o.how, o.howOther), worse: withOther(o.worse, o.worseOther),
    better: withOther(o.better, o.betterOther), quality: withOther(o.feels, o.feelsOther),
    ...(o.timing === 'Other' && o.timingOther?.trim() ? { misc: 'Patient on timing: ' + o.timingOther.trim() } : {}),
    ...(o.spreads === 'Yes' || o.spreads === 'No' ? { radiates: o.spreads } : {}),
    radFrom: o.spreads === 'Yes' && spreadsTo ? `${label} into ${spreadsTo}` : '',
    ...(o.timing === 'All the time' ? { freq: 'Constant' } : o.timing === 'Comes and goes' ? { freq: 'Intermittent' } : {}),
    prev: o.before === 'Yes' ? ['Yes', o.beforeWhen].filter(Boolean).join(', ') : o.before === 'No' ? 'No' : '',
  }
}

/** One chief complaint per Health Inventory area the patient marked "Desire treatment",
    filled in with the patient's own OPQRST answers when there are any. */
export function inventoryComplaints(chart) {
  let answers = null
  try { answers = JSON.parse(chart.questionnaires.health?.answersJson ?? 'null') } catch { answers = null }
  return healthRows(chart.questionnaires.health, { rows: doctorInventoryRows(chart.questionnaires.health, HEALTH_QUESTIONNAIRE.rows) }).filter(row => row.desire).map(row => ({
    uid: 'area:' + row.key, areaKey: row.key, source: 'patient', title: row.label, hasPain: row.hasPain,
    left: row.hasPain ? String(row.left) : '', right: row.hasPain ? String(row.right) : '',
    ...fromPatientOpqrst(answers, row.key, row.label),
  }))
}
/** The saved chief complaints, or the ones from the Health Inventory when Consultation was never saved. */
export function complaintsOf(chart, consultation) {
  const patient = inventoryComplaints(chart)
  if (!Array.isArray(consultation?.complaints)) return patient
  // Missing keys are populated; saved values (including deliberate clearing) stay intact.
  return consultation.complaints.map(complaint => {
    const base = patient.find(item => item.uid === complaint.uid || item.areaKey && item.areaKey === complaint.areaKey) ?? {}
    const next = { ...base, ...complaint }
    // Older saved charts may contain empty OPQRST boxes from before patient answers were available.
    // Fill those once, while keeping all confirmed notes and later deliberate corrections intact.
    if (!consultation.patientPrefillVersion && !complaint.confirmed && complaint.source !== 'doctor') {
      for (const [key, value] of Object.entries(base)) if (next[key] === '' || next[key] == null) next[key] = value
    }
    return next
  })
}
// A broad symptom or pain radiation alone does not identify the joint to examine.
const locationWords = [
  /\b(neck|cervical)\b/i, /\b(thoracic|mid[ -]?back)\b/i, /\b(lumbar|low(?:er)?[ -]?back)\b/i,
  /\b(sacrum|sacral|pelvis|pelvic)\b/i, /\bshoulders?\b/i, /\belbows?\b/i, /\bwrists?\b/i,
  /\b(hands?|fingers?|thumbs?)\b/i, /\bhips?\b/i, /\bknees?\b/i, /\b(ankles?|foot|feet|toes?)\b/i, /\b(tmj|jaw)\b/i,
]
export function complaintRegion(complaint) {
  if (complaint.examRegion !== undefined) return REGIONS.includes(complaint.examRegion) ? complaint.examRegion : ''
  const location = LOCATIONS.find(([label]) => label === symptomLocation(complaint))
  if (location) return location[1]
  if (complaint.areaKey) return AREA_REGION[complaint.areaKey] || ''
  const matches = REGIONS.filter((_, index) => locationWords[index].test(complaint.title || ''))
  return matches.length === 1 ? matches[0] : ''
}
export function regionsOf(complaints) {
  return [...new Set(complaints.map(complaintRegion).filter(Boolean))]
}
