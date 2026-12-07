import { ReleaseLetter } from './ReleaseLetter'
import ReportViewer from '../../../components/portal/ReportViewer'
import { portalRequest } from '../../../utils/portalApi'
import { useRef, useState } from 'react'
import { Eye, Printer, X } from 'lucide-react'
import { Card, Field, Fields, Modal } from './ChartParts'
import { useLocked } from './lock'
import { useReference } from './useReference'
import { area, date, select, text } from './fields'
import { formatDateTime, todayIso } from './chartData'
import { printDocument } from './printDocument'
import { FAX_STATUSES, RELEASE_RECORDS, HISTORY_RECIPIENTS, releaseDocument, releaseValidation } from './recordsReleaseData'

const RECIPIENT_FIELDS = [text('name', 'Recipient name'), text('organization', 'Practice / organization'), text('phone', 'Phone'), text('fax', 'Fax'), area('address', 'Address')]
const LETTER_DATE = date('letterDate', 'Letter date')
const OTHER_FIELDS = [text('other1', 'Other records · 1', 'Specify other records'), text('other2', 'Other records · 2', 'Specify other records')]
const FAX_FIELDS = [select('faxStatus', 'Fax status · entered manually', FAX_STATUSES), date('faxDate', 'Fax / status date'), area('faxNotes', 'Fax notes', 'Confirmation number, failed attempt, follow-up…')]

function ReleaseViewer({ document, signature, onClose }) {
  const page = useRef(null), [error, setError] = useState('')
  const [zoom, setZoom] = useState(1)
  async function print() {
    try { setError(''); await printDocument(page.current, 'Medical records release · ' + document.patient.name) } catch (failure) { setError(failure.message) }
  }
  return <Modal labelledBy="dc-release-title" onClose={onClose} wide>
    <div className="dc-dialog-head"><div><p className="dc-dialog-meta">{signature?.signedAtUtc ? 'Saved signed release' : 'Draft · not signed'}</p><h2 id="dc-release-title">Medical records release</h2></div><div className="dc-dialog-tools">
      <button className="dc-btn" disabled={zoom <= 0.75} onClick={() => setZoom(zoom - 0.25)}>Zoom out</button><button className="dc-btn" disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)}>Zoom in</button><button type="button" className="dc-btn" onClick={print}><Printer size={18} aria-hidden="true" />Print / Save PDF</button><button type="button" className="dc-btn is-icon" aria-label="Close records release" onClick={onClose}><X size={20} aria-hidden="true" /></button>
    </div></div>
    {error && <p className="dc-error" role="alert">{error}</p>}
    <div className="dc-viewer-stage is-report dc-scrollbar"><article style={{zoom}} ref={page} className="dc-signed-letter"><ReleaseLetter document={document} signature={signature} draft={!signature?.signedAtUtc} /></article></div>
  </Modal>
}

export default function RecordsRelease({ data, setData, chart, recipientTypes = HISTORY_RECIPIENTS }) {
  const locked = useLocked()
  const { data: doctors, error: doctorsError } = useReference('referralDoctors')
  const [sending, setSending] = useState(false), [reportId, setReportId] = useState(null), [error, setError] = useState(''), [viewing, setViewing] = useState(null)
  const release = { letterDate: todayIso(), recipientType: recipientTypes[0], records: [], recipient: {}, faxStatus: 'Draft', ...data.recordsRelease }
  const signature = release.signature
  const sealed = Boolean(signature)
  const update = next => { setError(''); setData({ ...data, recordsRelease: next }) }
  const document = signature?.document ?? releaseDocument(release, chart.patient)
  const selectedDoctor = (doctors ?? []).findIndex(doctor => doctor.name === release.recipient.name && doctor.organization === release.recipient.organization)
  function chooseDoctor(value) {
    const doctor = doctors?.[Number(value)]
    if (value === '' || !doctor) return
    const { name, organization, phone, fax, address } = doctor
    update({ ...release, recipient: { name, organization, phone, fax, address } })
  }
  async function prepare(send) {
    if (!recipientTypes.includes(release.recipientType)) { setError('Prepare this request in Clinical services › Referrals.'); return }
    const problem = releaseValidation(release)
    if (problem) { setError(problem); return }
    setSending(true); setError('')
    try {
      const report = await portalRequest('records/visits/' + chart.visit.encounterId + '/records-release', {
        method: 'POST', body: { letterDate: release.letterDate, form: document,
          recipient: [release.recipientType, ...['name','organization','address','phone','fax'].map(key => release.recipient[key])].filter(Boolean).join(', '),
          records: [...release.records, release.other1, release.other2].filter(Boolean) },
      })
      if (send && !report.releasedAtUtc) await portalRequest('doctor/reports/' + report.id + '/release', { method: 'POST', body: { reviewed: true, version: report.version } })
      if (send) update({ ...release, portalReportId: report.id })
      setReportId(report.id)
    } catch (failure) { setError(failure.message) } finally { setSending(false) }
  }
  function revise() {
    update({ ...release, signature: null, faxStatus: 'Draft', faxDate: '', faxNotes: '' })

  }
  return <>
    <Card title="Medical records release" badge={signature?.signedAtUtc ? 'Signed' : release.portalReportId ? 'Sent to patient portal' : sealed ? 'Signature captured · save History' : 'Draft'} tone={signature?.signedAtUtc ? 'patient' : 'doc'}>
      <fieldset disabled={locked || sealed || sending || Boolean(release.portalReportId)} className="dc-release-fields">
        <div className="dc-fields">
          <Field field={LETTER_DATE} value={release.letterDate} onChange={(key, value) => update({ ...release, [key]: value })} />
          <label className="dc-field"><span>Request records from</span>
            <select value={release.recipientType} onChange={event => update({ ...release, recipientType: event.target.value, recipient: {} })}>
              {!recipientTypes.includes(release.recipientType) && <option disabled value={release.recipientType}>{release.recipientType} (previously saved)</option>}
              {recipientTypes.map(type => <option key={type}>{type}</option>)}
            </select>
          </label>
        </div>
        {release.recipientType === 'Physician' && <label className="dc-field">Select a physician from the existing referral list<select aria-label="Select a physician from the existing referral list" value={selectedDoctor < 0 ? '' : selectedDoctor} onChange={event => chooseDoctor(event.target.value)}><option value="">Choose a physician, or enter details below…</option>{(doctors ?? []).map((doctor, index) => <option key={index} value={index}>{doctor.name}{doctor.organization ? ' · ' + doctor.organization : ''}</option>)}</select></label>}
        {release.recipientType === 'Physician' && doctorsError && <p className="dc-error" role="alert">{doctorsError} You can enter the recipient below.</p>}
        <Fields fields={RECIPIENT_FIELDS} value={release.recipient} onChange={recipient => update({ ...release, recipient })} />
        <h3 className="dc-subhead">Records to request</h3><div className="dc-stack">{RELEASE_RECORDS.map(record => <label className="dc-check" key={record}><input type="checkbox" checked={release.records.includes(record)} onChange={event => update({ ...release, records: event.target.checked ? [...release.records, record] : release.records.filter(item => item !== record) })} />{record}</label>)}</div>
        <Fields fields={OTHER_FIELDS} value={release} onChange={update} />
      </fieldset>
      <details className="dc-release-preview"><summary>Review the release before signing</summary><article className="dc-signed-letter"><ReleaseLetter document={document} signature={signature} draft={!signature?.signedAtUtc} /></article></details>
      {!sealed ? <div className="dc-stack">
        <h3 className="dc-subhead">Send Patient Signature</h3>
        {release.portalReportId ? <div className="dc-inline"><span>Sent to patient portal</span><button className="dc-btn" onClick={() => setReportId(release.portalReportId)}>View PDF</button>
          <button className="dc-btn" disabled={locked} onClick={() => update({ ...release, portalReportId: null })}>Prepare another request</button></div>
          : <div className="dc-inline"><button className="dc-btn is-navy" disabled={locked || sending} onClick={() => prepare(true)}>Send to patient portal</button>
            <button className="dc-btn" disabled={sending} onClick={() => setViewing({ document, signature })}>View PDF</button></div>}
      </div> : <div className="dc-inline"><span className="dc-pill is-patient">{signature.signedAtUtc ? 'Signed by ' + signature.signedName + ' · ' + formatDateTime(signature.signedAtUtc) : 'Signature captured · click Save section below'}</span><button type="button" className="dc-btn" disabled={locked} onClick={revise}>{signature.signedAtUtc ? 'Create revised release' : 'Clear signature'}</button></div>}
      {error && <p className="dc-error" role="alert">{error}</p>}
      <div className="dc-inline">{signature && <button type="button" className="dc-btn" disabled={!signature?.signedAtUtc} onClick={() => setViewing({ document: signature.document, signature })}><Eye size={18} aria-hidden="true" />View / print signed release</button>}<button type="button" className="dc-btn" disabled>Send fax · future integration</button></div>
      <p className="dc-note">Fax transmission is not connected. Print the saved signed release for your fax service, then record the outcome below. The website does not send a fax.</p>
      <Fields fields={FAX_FIELDS} value={release} onChange={update} />
    </Card>
    {(data.recordsReleaseArchive ?? []).length > 0 && <Card title="Earlier signed releases" note="Prior signed copies are retained when a release is revised or removed."><div className="dc-stack">{data.recordsReleaseArchive.map((item, index) => <div className="dc-inline" key={index}><span>{item.signature.document.recipient.name} · {formatDateTime(item.signature.signedAtUtc)}</span><button type="button" className="dc-btn" onClick={() => setViewing({ document: item.signature.document, signature: item.signature })}>View / print</button></div>)}</div></Card>}
    {reportId && <Modal wide labelledBy="release-pdf-title" onClose={() => setReportId(null)}><h2 id="release-pdf-title">Records release PDF</h2><ReportViewer doctor reportId={reportId} onReleased={() => update({ ...release, portalReportId: reportId })} onClose={() => setReportId(null)} /></Modal>}
    {viewing && <ReleaseViewer {...viewing} onClose={() => setViewing(null)} />}
  </>
}
