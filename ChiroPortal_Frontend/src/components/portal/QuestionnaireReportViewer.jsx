import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import DocumentZoomControls from './DocumentZoomControls'
import { Notice, Pager } from './PortalUI'

export default function QuestionnaireReportViewer({ report, busy, error, onClose, onExport, children }) {
  const [zoom, setZoom] = useState(100)
  const [page, setPage] = useState(0)
  const title = useRef(null)
  useEffect(() => { title.current?.focus() }, [])
  const pageCount = report.pages.length

  return <section className="portal-report-view questionnaire-report-view" aria-label={report.title}>
    <header className="questionnaire-report-heading">
      <button type="button" className="dc-btn" onClick={onClose}><ArrowLeft size={18} aria-hidden />Back</button>
      <h1 ref={title} tabIndex={-1}>{report.title}</h1>
      {children}
    </header>
    {error && <Notice error>{error}</Notice>}
    <div className="questionnaire-report-tools">
      <DocumentZoomControls zoom={zoom} onChange={setZoom} />
      <div className="dc-dialog-tools">
        <button type="button" className="dc-btn" disabled={busy} onClick={() => onExport(true)}><Printer size={18} aria-hidden />Print</button>
        <button type="button" className="dc-btn" disabled={busy} onClick={() => onExport()} title="Save a PDF copy"><Download size={18} aria-hidden />Download PDF</button>
      </div>
    </div>
    <div key={page} className="dc-viewer-stage is-report dc-scrollbar" role="region" aria-label="Report preview" tabIndex={0}>
      <article className="dc-letter" style={{ '--report-scale': zoom / 100 }} aria-label={'Page ' + (page + 1) + ' of ' + pageCount}>
        <header>
          <div><strong>Demo Chiropractic Clinic</strong><span>{report.title}</span></div>
          <div>{report.patientName && <>{report.patientName}<br /></>}{report.dateLabel}</div>
        </header>
        {report.pages[page].map((line, index) => <p key={index} className={/[A-Z]/.test(line) && line === line.toUpperCase() ? 'is-heading' : undefined}>{line || '\u00a0'}</p>)}
        <footer>Page {page + 1} of {pageCount} &middot; US Letter</footer>
      </article>
    </div>
    {pageCount > 1 && <Pager page={page} count={pageCount} onChange={setPage} label="Report pages" />}
  </section>
}
