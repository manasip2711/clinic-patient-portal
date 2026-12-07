import { useState } from 'react'
import ViewportPages from '../ViewportPages'
import catalog from '../../data/portalCatalog.json'
import { HEALTH_QUESTIONNAIRE, FITNESS_QUESTIONNAIRE } from '../../constants/questionnaires'
import { formatDateTime } from '../patient/portalUi'

const keyFor = record => `${record.format}-${record.kind}-${record.id}`
const boolLabel = value => typeof value === 'boolean' ? value ? 'Yes' : 'No' : 'Not recorded'

// Read both original formats without translating one questionnaire's clinical fields into another.
export default function QuestionnaireHistory({ records = [] }) {
  const [selected, setSelected] = useState('')
  const record = records.find(r => keyFor(r) === selected) ?? records[0]
  if (!record) return <p className="portal-notice">No submitted questionnaires yet.</p>
  const kind = record.kind.toLowerCase()
  let answers
  try { answers = JSON.parse(record.answersJson) } catch { answers = null }
  const config = kind === 'health' ? HEALTH_QUESTIONNAIRE : FITNESS_QUESTIONNAIRE
  const panels = []
  if (answers && record.format === 'table' && kind === 'health' && answers.complaints) {
    if (answers.inventoryDate) panels.push(<p key="date">Inventory date: {answers.inventoryDate}</p>)
    for (const row of config.rows) {
      const value = answers.complaints[row.key]
      if (!value) continue
      panels.push(<section key={row.key} className="questionnaire-history-row"><h3>{row.label}</h3><dl>
        <div><dt>Left pain (0–10)</dt><dd>{value.leftPain ?? 'Not recorded'}</dd></div>
        <div><dt>Right pain (0–10)</dt><dd>{value.rightPain ?? 'Not recorded'}</dd></div>
        <div><dt>Request treatment</dt><dd>{value.desireTreatment === true || value.desireTreatment === 1 ? 'Yes' : 'No'}</dd></div>
      </dl></section>)
    }
    if (answers.notes) panels.push(<section key="notes" className="questionnaire-history-row"><h3>Additional notes</h3><p>{answers.notes}</p></section>)
  } else if (answers && record.format === 'table' && answers.rows) {
    for (const row of config.rows) {
      const value = answers.rows[row.key]
      if (!value) continue
      panels.push(<section key={row.key} className="questionnaire-history-row"><h3>{row.label}</h3><dl>
        {kind === 'health' ? config.columns.map(column => <div key={column.key}><dt>{column.label}</dt><dd>{boolLabel(value[column.key])}</dd></div>) : <>
          <div><dt>Problem status</dt><dd>{value.status || 'Not recorded'}</dd></div>
          <div><dt>Desire behavior change program</dt><dd>{boolLabel(value.desireChange)}</dd></div>
          {value.text && <div><dt>Details</dt><dd>{value.text}</dd></div>}
        </>}
      </dl></section>)
    }
    if (answers.otherComplaints) panels.push(<section key="notes" className="questionnaire-history-row"><h3>Other complaints</h3><p>{answers.otherComplaints}</p></section>)
  } else if (answers && record.format === 'catalog') {
    const definition = catalog.forms.find(form => form.kind === kind)
    for (const section of definition?.sections ?? []) {
      const values = section.fields.filter(field => answers[field.id] != null && String(answers[field.id]).trim())
      if (values.length) panels.push(<section key={section.title} className="questionnaire-history-row"><h3>{section.title}</h3><dl>{values.map(field => <div key={field.id}><dt>{field.label}</dt><dd>{field.options?.find(option => option.value === answers[field.id])?.label ?? String(answers[field.id])}</dd></div>)}</dl></section>)
    }
  }
  return <section className="questionnaire-history">
    <label className="questionnaire-history-picker">Saved questionnaire copy
      <select aria-label="Saved questionnaire copy" value={keyFor(record)} onChange={event => setSelected(event.target.value)}>
        {records.map(copy => <option key={keyFor(copy)} value={keyFor(copy)}>
          {copy.kind.toLowerCase() === 'health' ? 'Health' : 'Fitness'} · {formatDateTime(copy.submittedAtUtc)}
        </option>)}
      </select>
    </label>
    <p className="text-sm text-text-2">Submitted answers are read-only. Each saved version remains on file.</p>
    <ViewportPages key={keyFor(record)} label="Submitted answers" items={panels.length ? panels : [<p key="empty">No readable answers in this copy. Contact the clinic for help.</p>]} />
  </section>
}
