import { ReleaseLetter } from '../../pages/doctor/chart/ReleaseLetter'
import { printDocument } from '../../pages/doctor/chart/printDocument'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Download, Printer, Send, Check } from 'lucide-react'
import { portalApi, portalRequest, saveBlob } from '../../utils/portalApi'
import { LoadState, Notice, Pager } from './PortalUI'
import QuestionnaireReportViewer from './QuestionnaireReportViewer'
import { formatDateTime } from '../patient/portalUi'
import { inventoryKinds } from '../../constants/patientReportGroups'

const doctorPdfKinds = new Set([
  'health', 'fitness', 'visit-questionnaires', 'rehab', 'fitness-report', 'aggregate-rehab', 'aggregate-fitness',
  'wellness-plan', 'soap-note', ...inventoryKinds,
])

export default function ReportViewer({ reportId, part, doctor = false, patientTools = false, onClose, onReleased, onRefreshReports, onOpenAgreement }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [page, setPage] = useState(0), [busy, setBusy] = useState(false), [reviewed, setReviewed] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  useEffect(() => { let alive = true; portalApi.report(reportId, part).then(value => { if (alive) setData(value) }).catch(e => { if (alive) setError(e.message) }); return () => { alive = false } }, [reportId, part, loadAttempt])
  const letter = useRef(null), [zoom, setZoom] = useState(1)
  const [name, setName] = useState(''), [agreed, setAgreed] = useState(false), [pdfUrl, setPdfUrl] = useState('')
  const [signerRole, setSignerRole] = useState('Patient'), [discountAgreed, setDiscountAgreed] = useState(false)
  const payment = data?.kind === 'payment-agreement'
  const review = payment || data?.kind === 'report-of-findings'
  useEffect(() => {
    if (data?.kind !== 'records-release' || data.releaseForm) return
    let active = true, url
    portalApi.pdf(reportId).then(blob => {
      if (active) { url = URL.createObjectURL(blob); setPdfUrl(url) }
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [reportId, data])
  async function sign() {
    setBusy(true); setError('')
    try {
      try {
        const endpoint = payment ? '/payment-agreement/acknowledgement' : review ? '/acknowledgement' : '/signature'
        await portalRequest('records/reports/' + reportId + endpoint, {
          method: 'POST', body: { name: name.trim(), acknowledged: agreed, version: data.version,
            ...(payment ? { signerRole, discountAcknowledged: discountAgreed } : {}) },
        })
      } catch (e) {
        if (!review || e.status !== 409) throw e
      }
      setAgreed(false); setName(''); setSignerRole('Patient'); setDiscountAgreed(false)
      if (review) { setData(null); setPage(0); onRefreshReports?.() }
      const current = await portalApi.report(reportId, part)
      setData(current)
      if (review && !current.signed) setError('This report changed. Review this copy before acknowledging it.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function download(print = false) {
    setBusy(true); setError('')
    try {
      if (letter.current && (print || !patientTools)) { await printDocument(letter.current, data.title); return }
      const blob = await portalApi.pdf(reportId, part)
      if (print) {
        const url = URL.createObjectURL(blob), frame = document.createElement('iframe')
        frame.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'
        frame.tabIndex = -1; frame.title = data.title + ' print copy'
        frame.onload = () => {
          try { frame.contentWindow.focus(); frame.contentWindow.print() }
          catch { setError('The print dialog could not open. Download the PDF to print a copy.') }
        }
        frame.src = url; document.body.appendChild(frame)
        setTimeout(() => { frame.remove(); URL.revokeObjectURL(url) }, 120000)
      } else saveBlob(blob, data.title.replaceAll(' ', '-') + '.pdf')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function release() {
    if (!reviewed || busy || data.releasedAtUtc) return
    setBusy(true); setError('')
    try {
      const shared = await portalRequest('doctor/reports/' + reportId + '/release', { method: 'POST', body: { reviewed, version: data.version } })
      setData(current => ({ ...current, releasedAtUtc: shared.releasedAtUtc, version: shared.version }))
      setReviewed(false)
      await onReleased?.()
      setData(await portalApi.report(reportId, part))
    } catch (e) {
      setError(e.message)
      if (e.status === 409) { setReviewed(false); setPage(0); setData(null) }
    } finally { setBusy(false) }
  }
  if (!data) return <section className="portal-report-view"><button className="btn-outline" onClick={onClose}><ArrowLeft size={20} />Back</button><LoadState error={error} retry={() => { setError(''); setLoadAttempt(attempt => attempt + 1) }} /></section>
  const patientFindings = patientTools && !doctor && review && Boolean(data.releasedAtUtc)
  const doctorPdf = doctor && doctorPdfKinds.has(data.kind)
  const recordsRelease = data.kind === 'records-release'
  const reviewLabel = recordsRelease ? 'I reviewed the records release.' : 'I reviewed this report and its calculations.'
  const shareLabel = recordsRelease ? 'Send to patient portal' : 'Send report'
  const sharing = data.releasedAtUtc
    ? !patientFindings && <p className="release-confirmation" role="status"><Check size={20} aria-hidden />{doctorPdf ? 'Sent to patient' : 'Shared with patient'}</p>
    : doctor && <div className="release-controls">
      <label><input type="checkbox" checked={reviewed} disabled={busy} onChange={e => setReviewed(e.target.checked)} />
        {doctorPdf ? 'I acknowledge that I have reviewed this report for sharing with the patient.' : reviewLabel}</label>
      <button type="button" className={doctorPdf ? 'dc-btn is-navy' : 'btn-primary'} disabled={!reviewed || busy} onClick={release}>
        <Send size={18} aria-hidden />{doctorPdf ? 'Send to patient' : shareLabel}</button>
    </div>
  if (doctorPdf) return <QuestionnaireReportViewer report={data} busy={busy} error={error} onClose={onClose} onExport={download}>
    {sharing}
  </QuestionnaireReportViewer>
  const receipt = payment ? data.paymentAgreementSignature : data.findingsAcknowledgement
  const canSign = !busy && agreed && name.trim().length >= 2 && (!data.requiresDiscountAcknowledgement || discountAgreed)
  return <section className={patientFindings ? 'portal-report-view patient-findings-view' : 'portal-report-view'}><div className="portal-report-toolbar"><button className="btn-outline" onClick={onClose}><ArrowLeft size={20} />Back</button><h1>{data.title}</h1>{patientTools ? <>
      <button className="btn-outline" disabled={zoom <= 0.75} onClick={() => setZoom(zoom - 0.25)} aria-label="Zoom out">−</button><output>{zoom * 100}%</output><button className="btn-outline" disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)} aria-label="Zoom in">+</button>
      <button className="btn-outline" disabled={busy} onClick={() => download(true)}><Printer size={20} />Print</button><button className="btn-outline" disabled={busy} onClick={() => download()}><Download size={20} />Save PDF</button>
    </> : <><button className="btn-outline" disabled={busy} onClick={() => download()}><Download size={20} /><span>Save PDF</span></button><button className="btn-outline" disabled={busy} onClick={() => download(true)}><Printer size={20} /><span>Print</span></button></>}</div>
    {error && <Notice error>{error}</Notice>}
    {data.kind === 'records-release' && !doctor && !data.signed && <div className="release-controls"><label>Your full name <input maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label><label><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /> I reviewed this release and authorize the listed records to be shared.</label><button className="btn-primary" disabled={busy || !agreed || name.trim().length < 2} onClick={sign}>Sign and save</button></div>}
    {data.releaseForm && !patientTools && <div className="portal-report-toolbar"><button disabled={zoom <= 0.75} onClick={() => setZoom(zoom - 0.25)}>Zoom out</button><button disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)}>Zoom in</button></div>}
    {data.releaseForm ? <div className="dc-viewer-stage is-report dc-scrollbar"><article className="dc-signed-letter" ref={letter} style={{zoom}}><ReleaseLetter document={data.releaseForm} draft={!data.signed} signature={data.signed && {mode:'typed', signedName:data.signatureLines[0], signedAtUtc:data.signatureLines[1]}} /></article></div> : pdfUrl ? <iframe title="Records release PDF" key={patientTools ? zoom : undefined} src={pdfUrl + '#toolbar=1' + (patientTools ? '&zoom=' + zoom * 100 : '')} style={{width:'100%',height:'60vh'}} /> : <div className="letter-preview-stage"><article style={patientTools ? {zoom} : undefined} className="letter-preview" aria-label={'Letter size report, page ' + (page + 1)}><p className="letter-brand">Demo Chiropractic Clinic</p><h2>{data.title}</h2><p>{[data.patientName, data.dateLabel].filter(Boolean).join(' · ')}</p><div className="letter-lines">{data.pages[page].map((line, index) => <p key={index}>{line || '\u00a0'}</p>)}</div><small>Page {page + 1} of {data.pages.length} &middot; US Letter 8.5 &times; 11 inches</small></article></div>}
    <div className="report-bottom">{!data.releaseForm && <Pager page={page} count={data.pages.length} onChange={setPage} label="Report pages" />}{sharing}</div>
    {patientFindings && (data.signed ?
      <p className="findings-receipt" role="status"><Check size={20} aria-hidden /><span>{receipt ?
        <>{payment ? 'Payment agreement accepted by ' : 'Acknowledged by '}<strong>{receipt.signedName}</strong>{payment && ' (' + receipt.signerRole + ')'} on <time dateTime={receipt.signedAtUtc}>{formatDateTime(receipt.signedAtUtc)} CT</time>.</>
        : data.previousAcknowledgement || 'Acknowledgement recorded.'}</span></p> :
      <form className="findings-acknowledgement" aria-label={payment ? 'Payment agreement acknowledgement' : 'Patient acknowledgement'} onSubmit={e => { e.preventDefault(); if (canSign) sign() }}>
        {payment && data.requiresDiscountAcknowledgement && <label className="findings-review-check payment-term-check">
          <input type="checkbox" checked={discountAgreed} disabled={busy} onChange={e => setDiscountAgreed(e.target.checked)} />
          <span>I accept the discount shown and agree to pay the discounted share at the time of service as agreed with the clinic.</span></label>}
        <label className="findings-review-check"><input type="checkbox" checked={agreed} disabled={busy} onChange={e => setAgreed(e.target.checked)} />
          <span>{payment ? 'I have reviewed and accept the payment terms shown above.' : 'I have reviewed this Report of Findings.'}</span></label>
        {payment && <label className="findings-signature">Signer<select value={signerRole} disabled={busy} onChange={e => setSignerRole(e.target.value)}>
          <option>Patient</option><option>Parent or guardian</option></select></label>}
        <label className="findings-signature">Your full name<input type="text" autoComplete="name" maxLength={160} value={name} disabled={busy} onChange={e => setName(e.target.value)} /></label>
        <button className="btn-primary" type="submit" disabled={!canSign}>{busy ? 'Saving…' : payment ? 'Sign payment agreement' : 'Acknowledge findings'}</button>
      </form>)}
    {patientFindings && data.hasPaymentAgreement && onOpenAgreement &&
      <button type="button" className="btn-outline findings-open-agreement" onClick={onOpenAgreement}>View payment agreement</button>}
  </section>
}
