import { useEffect, useRef, useState } from 'react'
import { Download, Eye, Mail, Printer, X } from 'lucide-react'
import { Card, Modal } from './ChartParts'
import { useLocked } from './lock'
import { chartApi } from '../../../utils/doctorChartApi'
import { saveBlob } from '../../../utils/portalApi'
import { outlookRequest, studyRows } from './imagingReferral'

function PdfViewer({ file, close }) {
  const [ready, setReady] = useState(false), [error, setError] = useState('')
  const frame = useRef(null)
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file.blob)
    frame.current.src = objectUrl
    return () => URL.revokeObjectURL(objectUrl)
  }, [file.blob])
  function print() {
    try { frame.current.contentWindow.focus(); frame.current.contentWindow.print() }
    catch { setError('Use the print control in the PDF viewer, or download the PDF to print it.') }
  }
  return <Modal wide labelledBy="imaging-document-title" onClose={close}>
    <div className="dc-dialog-head"><h2 id="imaging-document-title">{file.name}</h2><div className="dc-dialog-tools">
      <button type="button" className="dc-btn" onClick={() => saveBlob(file.blob, file.name)}><Download size={16} />Download PDF</button>
      <button type="button" className="dc-btn" disabled={!ready} onClick={print}><Printer size={16} />Print</button>
      <button type="button" autoFocus className="dc-btn is-icon" aria-label="Close PDF" onClick={close}><X size={18} /></button>
    </div></div>
    {error && <p className="dc-error" role="alert">{error}</p>}
    <iframe className="dc-img-pdf" ref={frame} title={file.name} onLoad={() => setReady(true)} />
  </Modal>
}

export default function ImagingDocuments({ referral, referralKey, saved, dirty, ctx }) {
  const locked = useLocked(), [viewer, setViewer] = useState(null), [error, setError] = useState(''), [working, setWorking] = useState(false)
  const [destination, setDestination] = useState('center'), [email, setEmail] = useState(null)
  const required = !referral.center?.name || !referral.date || !studyRows(referral).length || !referral.doctor?.trim()
  const available = saved && !dirty && !required
  const emailTo = email ?? (destination === 'patient' ? referral.source.patient.email : referral.center?.email) ?? ''
  const validEmail = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(emailTo.trim())
  async function openFile(make, name, download = false) {
    setWorking(true); setError('')
    try {
      const blob = await make()
      if (download) saveBlob(blob, name)
      else setViewer({ blob, name })
    } catch (e) { setError(e.message) } finally { setWorking(false) }
  }
  function prescription(download = false) {
    return openFile(async () => (await import('./imagingPdf')).imagingPdf(referral), 'Imaging referral ' + referral.date + '.pdf', download)
  }
  async function attach(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!/\.pdf$/i.test(file.name) || file.size > 20 * 1024 * 1024) { setError('Choose a PDF up to 20 MB.'); return }
    setWorking(true)
    try { await ctx.attachImagingResult(referralKey, file) }
    catch (e) { setError(e.message) } finally { setWorking(false) }
  }
  return <>
    <Card title="Referral document">
      {!available && <p className="dc-note">{required ? 'Choose a center and study, enter the referral date and referring doctor, then save the section.' : 'Save the section to use this referral.'}</p>}
      <div className="dc-inline">
        {dirty && <button type="button" className="dc-btn is-navy" disabled={locked || working} onClick={ctx.saveImagingSection}>Save referral</button>}
        <button type="button" className="dc-btn is-navy" disabled={!available || working} onClick={() => prescription()}><Eye size={17} />View / print referral</button>
        <button type="button" className="dc-btn" disabled={!available || working} onClick={() => prescription(true)}><Download size={17} />Download PDF</button>
      </div>
      <div className="dc-img-mail">
        <label className="dc-field">Send request to<select aria-label="Send request to" value={destination} onChange={e => { setDestination(e.target.value); setEmail(null) }}><option value="center">Imaging center</option><option value="patient">Patient copy</option></select></label>
        <label className="dc-field">Recipient email<input type="email" value={emailTo} placeholder="Enter recipient email" onChange={e => setEmail(e.target.value)} /></label>
        {available && validEmail
          ? <a href={outlookRequest(emailTo.trim(), destination === 'patient')} className="dc-btn" rel="noopener noreferrer" target="_blank"><Mail size={16} />Open Outlook draft</a>
          : <button type="button" className="dc-btn" disabled><Mail size={16} />Open Outlook draft</button>}
      </div>
      <p className="dc-muted">Attach the downloaded referral in Outlook and review it before sending. For fax, use the center’s scheduling fax above.</p>
    </Card>
    <Card title="Returned reports" badge={referral.files?.length ? referral.files.length + ' attached' : undefined}>
      {referral.files?.map(file => <div className="dc-img-file" key={file.id}><strong>{file.name}</strong>
        <button type="button" className="dc-btn" disabled={working} onClick={() => openFile(() => chartApi.imagingResult(saved.encounterId, referralKey, file.id), file.name)}><Eye size={16} />View / print</button>
        <button type="button" className="dc-btn" disabled={working} onClick={() => openFile(() => chartApi.imagingResult(saved.encounterId, referralKey, file.id), file.name, true)}><Download size={16} />Download</button>
      </div>)}
      <label className="dc-field">Attach result PDF · up to 20 MB<input type="file" accept="application/pdf,.pdf" disabled={locked || working || !saved || dirty} onChange={attach} /></label>
      {(!saved || dirty) && <p className="dc-muted">Save the referral before attaching a returned report.</p>}
    </Card>
    {working && <p role="status" className="dc-note">Preparing the document…</p>}
    {error && <p role="alert" className="dc-error">{error}</p>}
    {viewer && <PdfViewer file={viewer} close={() => setViewer(null)} />}
  </>
}
