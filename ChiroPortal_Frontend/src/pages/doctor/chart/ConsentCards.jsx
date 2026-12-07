import { useEffect, useRef, useState } from 'react'
import { Eye, Printer, X } from 'lucide-react'
import { portalApi } from '../../../utils/portalApi'
import { consentExpiration } from '../../../utils/consentExpiration'
import { CONSENT_FORMS, formSheets } from '../../../utils/consentText'
import { withSharedTelehealth, signedTimestamp } from '../../../utils/sharedSignupConsent'
import { Modal } from './ChartParts'
import { formatDateTime } from './chartData'
import { printDocument } from './printDocument'

const FORMS = [
  { name: 'Informed consent', label: 'Informed consent' },
  { name: 'Telehealth consent', label: 'Telehealth consent' },
  { name: 'HIPAA consent', label: 'HIPAA consent' },
]

function UnsignedForm({ label, onClose }) {
  const { form } = CONSENT_FORMS.find(item => item.form.name === label)
  return <Modal labelledBy="dc-template-title" onClose={onClose} wide>
    <div className="dc-dialog-head"><div><p className="dc-dialog-meta">Current form · unsigned</p><h2 id="dc-template-title">{label}</h2></div>
      <button type="button" className="dc-btn is-icon" aria-label="Close form" onClick={onClose}><X size={20} /></button></div>
    <div className="dc-viewer-stage is-report dc-scrollbar"><article className="dc-signed-letter">
      <header><h1>{form.title}</h1><p>No patient signature on file for this form.</p></header>
      {formSheets(form).map((lines, index) => <section key={index}>{lines.map((line, i) => line.kind === 'h'
        ? <h2 key={i}>{line.text}</h2> : <p key={i}>{line.kind === 'box' ? '☐ ' : line.kind === 'li' ? '• ' : ''}{line.text}</p>)}</section>)}
    </article></div>
  </Modal>
}

function HipaaValidity({ record, render }) {
  const [details, setDetails] = useState(null)
  const [failed, setFailed] = useState(false)
  const needsDetails = record.authorizationJson == null
  useEffect(() => {
    if (!needsDetails) return
    let active = true
    portalApi.signedConsent(record.id).then(value => { if (active) setDetails(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [record.id, needsDetails])
  if (needsDetails && !details) return <small>{failed ? 'Authorization end date could not be loaded' : 'Loading authorization end date…'}</small>
  return render(consentExpiration(record.authorizationJson ?? details.authorizationJson))
}

function signedForm(consents, name) {
  return consents.find(record => record.formName?.toLowerCase() === name.toLowerCase()) ?? consents.find(record =>
    (name === 'Telehealth consent' && record.formName?.toLowerCase() === 'informed consent' && record.formVersion === '2026-11-v3'))
}

function AuthorizationChoices({ json }) {
  let choices
  try { choices = JSON.parse(json ?? 'null') } catch { return <p>Saved authorization choices could not be displayed. Contact the clinic for the original record.</p> }
  if (!choices) return null
  const yes = value => value ? 'Yes' : 'No'
  return <section><h2>Authorization choices at signature</h2><dl>
    <dt>Contact methods</dt><dd>{choices.contactMethods?.map(item => item.method + (item.value ? ' (' + item.value + ')' : '')).join(', ') || 'None selected'}</dd>
    <dt>Authorized people</dt><dd>{choices.authorizedPeople || 'None listed'}</dd>
    <dt>Examination results</dt><dd>{yes(choices.sensitiveInformation?.examinationResults)}</dd>
    <dt>Health / fitness reports</dt><dd>{yes(choices.sensitiveInformation?.healthOrFitnessReports)}</dd>
    <dt>Other information</dt><dd>{choices.sensitiveInformation?.other || 'None listed'}</dd>
    <dt>At patient request</dt><dd>{yes(choices.purposes?.atRequestOfIndividual)}</dd>
    <dt>Additional medical care</dt><dd>{yes(choices.purposes?.additionalMedicalCare)}</dd>
    <dt>Other purpose</dt><dd>{choices.purposes?.other || 'None listed'}</dd>
    {choices.expiration && <><dt>Valid until</dt><dd>{choices.expiration.noEndDate ? 'No end date (initials: ' + choices.expiration.initials + ')' : choices.expiration.endDate}</dd></>}
  </dl></section>
}

function ConsentViewer({ record, label, onClose }) {
  const [state, setState] = useState({ consent: null, error: '' })
  const [printError, setPrintError] = useState('')
  const page = useRef(null)
  useEffect(() => {
    let alive = true
    portalApi.signedConsent(record.id, record.sharedSignup).then(consent => { if (alive) setState({ consent, error: '' }) }).catch(error => { if (alive) setState({ consent: null, error: error.message }) })
    return () => { alive = false }
  }, [record.id, record.sharedSignup])
  const consent = state.consent
  const combined = label === 'Telehealth consent' && record.formName?.toLowerCase() === 'informed consent'
  const bundled = record.formName === 'Informed consent' && record.formVersion === '2026-11-v3'
  const headingIndex = bundled ? consent?.text?.search(/^TELEHEALTH CONSENT\s*$/im) : -1
  let signedText = consent?.text
  if (headingIndex >= 0) signedText = combined ? signedText.slice(headingIndex) : signedText.slice(0, headingIndex).trimEnd()
  async function print() {
    setPrintError('')
    try { await printDocument(page.current, label + ' · signed copy') } catch (error) { setPrintError(error.message) }
  }
  return <Modal labelledBy="dc-consent-title" onClose={onClose} wide>
    <div className="dc-dialog-head"><div><p className="dc-dialog-meta">Read-only signed record</p><h2 id="dc-consent-title">{label}</h2></div><div className="dc-dialog-tools">
      <button type="button" className="dc-btn" disabled={!consent} onClick={print}><Printer size={18} aria-hidden="true" />Print</button>
      <button type="button" className="dc-btn is-icon" aria-label="Close consent" onClick={onClose}><X size={20} aria-hidden="true" /></button>
    </div></div>
    {(state.error || printError) && <p className="dc-error" role="alert">{state.error || printError}</p>}
    <div className="dc-viewer-stage is-report dc-scrollbar">
      {!consent && !state.error && <p role="status">Loading signed consent…</p>}
      {consent && <article className="dc-signed-letter" ref={page}>
        <header><h1>{label}</h1>{combined && <p>Covered by the original signed informed consent.</p>}<p>{consent.patientName}</p><p>{record.sharedSignup ? 'Signed with the signup packet by ' : 'Signed by '}{consent.signedName} · {signedTimestamp(consent.signedAtUtc)}</p></header>
        <section><h2>Signed form · version {consent.formVersion}</h2>
          <p>{signedText || 'The original wording for this version is not bundled. Contact the clinic for the original signed copy. The signature details below are the saved record.'}</p>
        </section>
        <AuthorizationChoices json={consent.authorizationJson} />
        <section className="dc-letter-signature"><h2>Patient signature</h2><dl>
          <dt>Electronic signature</dt><dd>{consent.signedName}</dd><dt>Signed on</dt><dd>{formatDateTime(consent.signedAtUtc)}</dd><dt>Original timestamp (UTC)</dt><dd>{consent.signedAtUtc}</dd><dt>Form version</dt><dd>{consent.formVersion}</dd>
        </dl></section>
      </article>}
    </div>
  </Modal>
}

export default function ConsentCards({ consents = [] }) {
  const [open, setOpen] = useState(null)
  const [requested, setRequested] = useState({})
  const [problem, setProblem] = useState('')
  async function requestRenewal(id) {
    setProblem('')
    setRequested(previous => ({ ...previous, [id]: 'sending' }))
    try {
      await portalApi.requestConsentRenewal(id)
      setRequested(previous => ({ ...previous, [id]: 'sent' }))
    } catch (error) {
      setRequested(previous => ({ ...previous, [id]: '' }))
      setProblem(error.message)
    }
  }
  const signedRecords = withSharedTelehealth(consents)
  return <>
    {problem && <p role="alert" className="dc-error">{problem}</p>}
    <div className="dc-docs dc-consent-docs">{FORMS.map(form => {
      const record = signedForm(signedRecords, form.name)
      const combined = form.name === 'Telehealth consent' && record?.formName?.toLowerCase() === 'informed consent'
      const sent = record?.renewalRequested || requested[record?.id] === 'sent'
      return <div className="dc-doc" key={form.name}>
        <span><strong className="dc-consent-state">{form.label}</strong><small>{record ? 'Signed · ' + formatDateTime(record.signedAtUtc) : 'Not signed'}</small>
          {record && form.name === 'Informed consent' && record.formVersion === '2026-11-v3' && <small>Includes telehealth consent</small>}
          {record && form.name === 'HIPAA consent' && <HipaaValidity key={record.id} record={record} render={expiry => <>
            <small>{expiry.label}</small>
            {expiry.expired && (sent ? <small role="status">Renewal requested in patient portal</small> :
              <button type="button" className="dc-btn" disabled={requested[record.id] === 'sending'} onClick={() => requestRenewal(record.id)}>Send renewal request</button>)}
          </>} />}
          {combined && <small>Signed inside the informed consent</small>}
        </span>
        <button type="button" className="dc-btn" onClick={() => setOpen({ record, label: form.label })} aria-label={'View ' + form.label}><Eye size={18} aria-hidden="true" />View</button>
      </div>
    })}</div>
    {open && !open.record && <UnsignedForm label={open.label} onClose={() => setOpen(null)} />}
    {open?.record && <ConsentViewer key={open.label} {...open} onClose={() => setOpen(null)} />}
  </>
}
