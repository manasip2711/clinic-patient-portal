import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-react'
import { portalApi } from '../../../../utils/portalApi'
import DocumentZoomControls from '../../../../components/portal/DocumentZoomControls'
import { HEALTH_QUESTIONNAIRE, FITNESS_QUESTIONNAIRE } from '../../../../constants/questionnaires'
import { Card, Fields, Modal } from '../ChartParts'
import { doctorInventoryRows } from '../complaintLocations'
import ConsentCards from '../ConsentCards'
import RecordsRelease from '../RecordsRelease'
import { HISTORY_FIELDS } from '../sectionFields'
import { fitnessRows, formatDate, healthRows } from '../chartData'

// 1 · History: ID and insurance cards, what the patient answered in the patient portal, and past medical history.

const SLOTS = [
  { id: 'id', type: 'PhotoId', label: 'ID', meta: 'Photo ID' },
  { id: 'insurance-card-front', type: 'InsuranceCard', label: 'Insurance Card Front', meta: 'Primary insurance' },
  { id: 'insurance-card-back', type: 'InsuranceCardBack', label: 'Insurance Card Back', meta: 'Primary insurance' },
  { id: 'secondary-card-front', type: 'SecondaryInsuranceCard', label: 'Secondary Card Front', meta: 'Secondary insurance' },
  { id: 'secondary-card-back', type: 'SecondaryInsuranceCardBack', label: 'Secondary Card Back', meta: 'Secondary insurance' },
]

function DocumentImage({ document, zoom, label }) {
  const [state, setState] = useState({ url: null, type: '', error: '' })
  useEffect(() => {
    let alive = true, url = null
    portalApi.file(document.id).then(blob => {
      url = URL.createObjectURL(blob)
      if (alive) setState({ url, type: blob.type, error: '' }); else URL.revokeObjectURL(url)
    }).catch(error => { if (alive) setState({ url: null, type: '', error: error.message }) })
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [document.id])
  if (state.error) return <p className="dc-viewer-message" role="alert">{state.error}</p>
  if (!state.url) return <p className="dc-viewer-message" role="status">Loading the document…</p>
  if (!state.type.startsWith('image/')) return <p className="dc-viewer-message">This file is not a picture. <a href={state.url} target="_blank" rel="noreferrer">Open it in a new tab</a>.</p>
  return <img src={state.url} alt={label} style={{ width: zoom + '%' }} />
}

function DocumentViewer({ slots, start, patientName, onClose }) {
  const [index, setIndex] = useState(start), [zoom, setZoom] = useState(100)
  const slot = slots[index]
  const show = next => { setIndex(next); setZoom(100) }
  return <Modal labelledBy="dc-viewer-title" onClose={onClose} wide>
    <div className="dc-dialog-head">
      <div><p className="dc-dialog-meta">{patientName} · {index + 1} of {slots.length}</p><h2 id="dc-viewer-title">{slot.label}</h2></div>
      <div className="dc-dialog-tools">
        <button type="button" className="dc-btn is-icon" disabled={index <= 0} onClick={() => show(index - 1)} aria-label="Previous document"><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" className="dc-btn is-icon" disabled={index >= slots.length - 1} onClick={() => show(index + 1)} aria-label="Next document"><ChevronRight size={20} aria-hidden="true" /></button>
        <button type="button" className="dc-btn is-icon" onClick={onClose} aria-label="Close viewer"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    <DocumentZoomControls zoom={zoom} onChange={setZoom} />
    <div className="dc-viewer-stage dc-scrollbar">
      {slot.document ? <DocumentImage key={slot.document.id} document={slot.document} zoom={zoom} label={slot.label} /> : <p className="dc-viewer-message">The patient has not uploaded this document.</p>}
    </div>
    <p className="dc-note">Opens fitted to the window (100%). Use − and + to zoom from 50% to 300%; scroll to move around when zoomed in. This is the file the patient uploaded in the patient portal.</p>
  </Modal>
}

function SummaryTable({ columns, rows }) {
  return <div className="dc-table-wrap"><table className="dc-table is-summary">
    <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
    <tbody>{rows.map((cells, index) => <tr key={index}>{cells.map((cell, i) => <td key={i} className={cell?.strong ? 'is-strong' : cell?.muted ? 'is-muted' : i === 0 ? 'is-name' : ''}>{cell?.text ?? cell}</td>)}</tr>)}</tbody>
  </table></div>
}

const yes = value => value ? { text: 'Yes', strong: true } : '—'

function HealthInventory({ copy }) {
  if (!copy) return <Card title="Health Inventory" badge="From patient portal" tone="patient"><p className="dc-empty">The patient has not submitted the Health Inventory yet.</p></Card>
  const badge = 'From patient portal · ' + formatDate(copy.submittedAtUtc)
  if (copy.format !== 'table') return <Card title="Health Inventory" badge={badge} tone="patient"><p className="dc-empty">Submitted as the detailed form. Open “Earlier forms and personal details” at the top of the chart to read every answer.</p></Card>
  const rows = healthRows(copy, { rows: doctorInventoryRows(copy, HEALTH_QUESTIONNAIRE.rows) })
  const withPain = rows.some(row => row.hasPain)
  const marked = rows.filter(row => row.desire || row.past || row.current || row.left > 0 || row.right > 0)
  const quiet = rows.filter(row => !marked.includes(row))
  const cells = row => withPain
    ? [row.label, yes(row.desire), row.left > 0 ? { text: String(row.left), strong: true } : '0', row.right > 0 ? { text: String(row.right), strong: true } : '0']
    : [row.label, row.past ? 'Yes' : '—', row.current ? 'Yes' : '—', yes(row.desire)]
  const body = marked.map(cells)
  if (quiet.length) body.push([{ text: quiet.map(row => row.label).join(', '), muted: true }, ...(withPain ? ['—', '0', '0'] : ['—', '—', '—'])])
  return <Card title="Health Inventory" badge={badge} tone="patient">
    <SummaryTable columns={withPain ? ['Body area', 'Desire treatment', 'Pain left 0–10', 'Pain right 0–10'] : ['Body area', 'Past', 'Current', 'Desire treatment']} rows={body} />
  </Card>
}

function FitnessQuestionnaire({ copy }) {
  if (!copy) return <Card title="Fitness Questionnaire" badge="From patient portal" tone="patient"><p className="dc-empty">The patient has not submitted the Fitness Questionnaire yet.</p></Card>
  const badge = 'From patient portal · ' + formatDate(copy.submittedAtUtc)
  if (copy.format !== 'table') return <Card title="Fitness Questionnaire" badge={badge} tone="patient"><p className="dc-empty">Submitted as the detailed form. Open “Earlier forms and personal details” at the top of the chart to read every answer.</p></Card>
  const rows = fitnessRows(copy, FITNESS_QUESTIONNAIRE)
  const problems = rows.filter(row => /have/i.test(row.status) || row.desireChange), quiet = rows.filter(row => !problems.includes(row))
  const body = problems.map(row => [row.label + (row.text ? ' (' + row.text + ')' : ''), row.status, row.desireChange ? yes(true) : 'No'])
  if (quiet.length) body.push([{ text: quiet.map(row => row.label).join(', '), muted: true }, 'No problem', '—'])
  return <Card title="Fitness Questionnaire" badge={badge} tone="patient">
    <SummaryTable columns={['Lifestyle habit', 'Status', 'Wants behavior-change program']} rows={body} />
  </Card>
}

export default function History({ data, setData, chart }) {
  const [viewing, setViewing] = useState(null)
  // The secondary insurance card is only listed when the patient uploaded it
  const slots = SLOTS.map(slot => ({ ...slot, document: chart.documents.find(document => document.documentType === slot.type) }))
    .filter(slot => slot.document || !slot.type.startsWith('Secondary'))
  const patientName = chart.patient.firstName + ' ' + chart.patient.lastName
  return <>
    <Card title="ID and insurance" badge="From patient portal" tone="patient">
      <div className="dc-docs">{slots.map((slot, index) => <div className="dc-doc" id={slot.id} key={slot.id}>
        <span><strong>{slot.label}</strong><small>{slot.document ? slot.meta + ' · uploaded ' + formatDate(slot.document.uploadedAt) : 'Not uploaded'}</small></span>
        <button type="button" className="dc-btn" disabled={!slot.document} onClick={() => setViewing(index)} aria-label={'View ' + slot.label}><Eye size={18} aria-hidden="true" />View</button>
      </div>)}</div>
    </Card>
    <Card title="Signed consent forms" badge="From patient portal" tone="patient"><ConsentCards consents={chart.consents} /></Card>
    <HealthInventory copy={chart.questionnaires.health} />
    <FitnessQuestionnaire copy={chart.questionnaires.fitness} />
    <Card title="Past medical history" badge="Doctor">
      <Fields fields={HISTORY_FIELDS} value={{ ...data, status: ({ New: 'Current', Attended: 'Current', Solved: 'Resolved' })[data.status] ?? data.status }} onChange={next => {
        if (data.addRecordsRelease && !next.addRecordsRelease && next.recordsRelease?.signature) next = { ...next, recordsRelease: { ...next.recordsRelease, signature: null, faxStatus: 'Draft', faxDate: '' } }
        setData(next)
      }} />
    </Card>
    {data.addRecordsRelease && <RecordsRelease data={data} setData={setData} chart={chart} />}
    {viewing != null && <DocumentViewer slots={slots} start={viewing} patientName={patientName} onClose={() => setViewing(null)} />}
  </>
}
