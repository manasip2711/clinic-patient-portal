import { portalApi, portalRequest } from '../../utils/portalApi'
import { visitFormGroups } from './visitFormGroups'

export function currentRecords(records, encounterId, forms, closed) {
  const sorted = records.filter(row => row.encounterId === encounterId).sort((a, b) =>
    (closed ? -1 : 1) * (Number(a.isSubmitted) - Number(b.isSubmitted))
    || new Date(b.updatedAtUtc) - new Date(a.updatedAtUtc) || b.id - a.id)
  return Object.fromEntries(forms.map(form => [form.kind, sorted.find(row => row.kind === form.kind)]))
}

function sameAnswers(stored, answers) {
  return Object.keys(stored).length === Object.keys(answers).length &&
    Object.entries(answers).every(([key, value]) => stored[key] === value)
}

function utcTime(value) {
  if (!value) return NaN
  return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(value) ? value : value + 'Z')
}

export function createVisitFormSaver(patientId, encounterId, group) {
  const combined = group === 'questionnaires'
  const route = 'doctor/visits/' + encounterId + '/' + (combined ? 'questionnaires' : 'form-groups/' + group)
  let individual = false
  return async (inputs, report, accept) => {
    if (!individual) {
      try {
        const result = await portalRequest(route, { method: 'PUT', body: {
          forms: inputs, submit: Boolean(report), viewReport: Boolean(report), reportKind: report?.kind,
        } })
        accept(result.forms)
        return result.reportId
      } catch (e) {
        if (combined || (e.status !== 404 && e.status !== 405)) throw e
        individual = true
      }
    }
    return saveIndividualVisitForms({ patientId, encounterId, group, inputs, report, accept })
  }
}

// Older portal APIs save one form at a time. Confirm each write so a retry can resume after a partial save.
async function saveIndividualVisitForms({ patientId, encounterId, group, inputs, report, accept }) {
  const patient = await portalRequest('doctor/patients/' + patientId)
  const encounter = patient.encounters.find(item => item.id === encounterId)
  if (!encounter) throw new Error('Select an encounter for this patient before saving.')
  if (encounter.completedAtUtc && Object.keys(inputs).length) throw new Error('This encounter is signed. Its findings are read-only.')

  const latest = currentRecords(patient.forms, encounterId, visitFormGroups[group].forms, Boolean(encounter.completedAtUtc))
  const submitted = patient.forms.filter(row => row.encounterId === encounterId && row.isSubmitted)
  let submittedNow = false
  for (const [kind, input] of Object.entries(inputs)) {
    const row = latest[kind]
    const submit = kind === report?.formKind
    if ((row?.id ?? null) !== input.baseId || (row?.version ?? null) !== input.version) {
      if (row && row.isSubmitted === submit && sameAnswers(row.answers, input.answers)) {
        accept({ [kind]: row })
        continue
      }
      throw new Error('This form changed in another window. Reopen the visit to review the saved answers.')
    }
    const saved = await portalApi.form(kind, {
      encounterId, answers: input.answers, submit, version: row?.isSubmitted ? null : input.version,
    }, patientId)
    accept({ [kind]: saved })
    if (saved.isSubmitted) { submitted.push(saved); submittedNow = true }
  }
  if (!report) return null
  if (!submitted.some(row => row.kind === report.formKind)) throw new Error('Submit the selected form to view its report.')

  const existing = patient.reports.find(item => item.encounterId === encounterId && item.kind === report.kind)
  if (existing && !submittedNow) {
    const sources = submitted.filter(row => row.kind === report.formKind || (report.formKind === 'measurements' &&
      (row.kind.startsWith('exam-') || visitFormGroups.questionnaires.forms.some(form => form.kind === row.kind))))
    if (sources.every(row => utcTime(row.updatedAtUtc) < utcTime(existing.createdAtUtc))) return existing.id
  }
  const generated = await portalApi.generateReport(patientId, report.kind, encounterId)
  return generated.id
}
