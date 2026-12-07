import { useEffect, useState } from 'react'
import { Download, Printer, Send, X } from 'lucide-react'
import { portalApi, saveBlob } from '../../../utils/portalApi'
import { chartApi } from '../../../utils/doctorChartApi'
import { Modal } from './ChartParts'

const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200]

export default function FindingsViewer({ reportId, patientName, canRelease, onRelease, onClose }) {
  const [report, setReport] = useState(null), [zoom, setZoom] = useState(100), [message, setMessage] = useState(''), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    portalApi.report(reportId).then(value => { if (alive) setReport(value) }).catch(error => { if (alive) setProblem(error.message) })
    return () => { alive = false }
  }, [reportId])
  const level = ZOOM_LEVELS.indexOf(zoom), scale = zoom / 100
  async function send() {
    setBusy(true); setProblem('')
    try {
      if (!report.releasedAtUtc) await chartApi.releaseReport(reportId, report.version)
      setReport(await portalApi.report(reportId))
      onRelease()
      setMessage('Shared in Reports & Payment → Reports for patient acknowledgement.')
    } catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }
  async function download() {
    setBusy(true); setProblem('')
    try { saveBlob(await portalApi.pdf(reportId), 'Report-of-findings-' + reportId + '.pdf') }
    catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }
  async function print() {
    setBusy(true); setProblem('')
    try {
      const url = URL.createObjectURL(await portalApi.pdf(reportId)), frame = document.createElement('iframe')
      frame.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'; frame.src = url; document.body.appendChild(frame)
      frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print() }
      setTimeout(() => { frame.remove(); URL.revokeObjectURL(url) }, 120000)
      setMessage('Print: the print dialog opens with only the report')
    } catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }
  return <Modal labelledBy="dc-report-title" onClose={onClose} wide>
    <div className="dc-dialog-head">
      <div><p className="dc-dialog-meta">{report ? 'Generated ' + report.dateLabel + (report.releasedAtUtc ? ' · shared with the patient' : ' · not shared yet') : 'Loading…'}</p><h2 id="dc-report-title">Report of findings · {patientName}</h2></div>
      <div className="dc-dialog-tools">
        <button type="button" className="dc-btn is-navy" disabled={!report || busy || !canRelease || Boolean(report.releasedAtUtc)} onClick={send}><Send size={18} aria-hidden="true" />{report?.releasedAtUtc ? 'Shared with patient' : 'Send to patient for acknowledgement'}</button>
        <button type="button" className="dc-btn" disabled={!report || busy} onClick={download}><Download size={18} />Download PDF</button>
        <button type="button" className="dc-btn" disabled={!report || busy} onClick={print}><Printer size={18} aria-hidden="true" />Print</button>
        <button type="button" className="dc-btn is-icon" onClick={onClose} aria-label="Close report"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="dc-zoom-bar">
      <button type="button" className="dc-btn is-icon" disabled={level <= 0} onClick={() => setZoom(ZOOM_LEVELS[level - 1])} aria-label="Zoom out">−</button>
      <span aria-live="polite">{zoom}%</span>
      <button type="button" className="dc-btn is-icon" disabled={level >= ZOOM_LEVELS.length - 1} onClick={() => setZoom(ZOOM_LEVELS[level + 1])} aria-label="Zoom in">+</button>
      <button type="button" className="dc-btn" disabled={zoom === 100} onClick={() => setZoom(100)}>100%</button>
      {message && <span role="status" className="dc-pill is-patient">{message}</span>}
      {problem && <span role="alert" className="dc-pill is-new">{problem}</span>}
    </div>
    <div className="dc-viewer-stage is-report dc-scrollbar">
      {report && report.pages.map((lines, page) => <article className="dc-letter" key={page} style={{ width: 816 * scale + 'px', minHeight: 1056 * scale + 'px', fontSize: 15 * scale + 'px' }} aria-label={'Letter size page ' + (page + 1)}>
        <header><div><strong>Demo Chiropractic Clinic</strong><span>Report of findings</span></div><div>{report.dateLabel}<br />{report.patientName}</div></header>
        {lines.map((line, index) => line ? <p key={index} className={/[A-Z]/.test(line) && line === line.toUpperCase() ? 'is-heading' : line.startsWith('  ') ? 'is-indent' : undefined}>{line}</p> : <p key={index}>&nbsp;</p>)}
        <footer>Page {page + 1} of {report.pages.length} · generated from the saved visit data</footer>
      </article>)}
      {!report && !problem && <p className="dc-viewer-message" role="status">Loading the report…</p>}
    </div>
  </Modal>
}
