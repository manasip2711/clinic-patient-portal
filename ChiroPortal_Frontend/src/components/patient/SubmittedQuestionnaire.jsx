import { useState, useRef } from 'react'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import { printDocument } from '../../pages/doctor/chart/printDocument'
import { formatDateTime, CARD } from './portalUi'
import { questionnaireRows } from './questionnaireRows'

export default function SubmittedQuestionnaire({ item, patient, onClose }) {
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState('')
  const paper = useRef(null)
  const submitted = 'Submitted ' + formatDateTime(item.copy.submittedAtUtc) + ' CT'
  let rows
  try { rows = questionnaireRows(item.copy) } catch { rows = null }

  async function exportReport(print) {
    try {
      setError('')
      if (print) return await printDocument(paper.current, item.title)
      const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
      const pdf = new jsPDF({ unit: 'pt', format: 'letter' })
      pdf.setFontSize(12)
      pdf.text('Demo Chiropractic Clinic', 40, 46)
      pdf.setFontSize(20)
      pdf.text(item.title, 40, 78)
      pdf.setFontSize(12)
      const nameLines = pdf.splitTextToSize(patient, 530)
      pdf.text(nameLines, 40, 101)
      const dateY = 110 + nameLines.length * 14
      pdf.text(submitted, 40, dateY)
      if (rows.length) autoTable(pdf, { startY: dateY + 16, head: [['Question', 'Answer']], body: rows, theme: 'striped', headStyles: { fillColor: [15, 39, 71] } })
      else pdf.text('No responses selected.', 40, dateY + 28)
      pdf.save(item.title + '.pdf')
    } catch (failure) { setError(failure.message) }
  }
  return <main className={CARD + ' patient-paper-view'}>
    <div className="patient-paper-tools">
      <button onClick={onClose}><ArrowLeft size={18} aria-hidden />Back</button>
      <button disabled={zoom <= 0.75} onClick={() => setZoom(zoom - 0.25)} aria-label="Zoom out">−</button>
      <output>{Math.round(zoom * 100)}%</output>
      <button disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)} aria-label="Zoom in">+</button>
      <button disabled={!rows} onClick={() => exportReport(true)}><Printer size={18} />Print</button>
      <button disabled={!rows} onClick={() => exportReport(false)}><Download size={18} />Save PDF</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="patient-paper-stage"><article ref={paper} style={{ zoom }}>
      <header><p>Demo Chiropractic Clinic</p><h1>{item.title}</h1><p>{patient}</p><p>{submitted}</p></header>
      {rows?.length ? <table><thead><tr><th>Question</th><th>Answer</th></tr></thead><tbody>{rows.map(([label, answer], i) => <tr key={i}><td>{label}</td><td>{answer}</td></tr>)}</tbody></table> : <p>{rows ? 'No responses selected.' : 'This saved questionnaire could not be read.'}</p>}
    </article></div>
  </main>
}
