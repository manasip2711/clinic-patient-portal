import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { formatDate } from './chartData'
import { studyRows } from './imagingReferral'
import { RELEASE_CLINIC } from './recordsReleaseData'

// A single US Letter prescription is used for the viewer, download and print.
export function imagingPdf(r) {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' })
  const navy = '#0F2747', muted = '#5B6576', margin = 36
  const { patient: p, policies, height, weight } = r.source
  const center = r.center
  const name = p.firstName + ' ' + p.lastName
  pdf.setProperties({ title: 'Diagnostic imaging referral', author: RELEASE_CLINIC.name })
  pdf.setFont('helvetica', 'bold').setTextColor(navy).setFontSize(11).text(RELEASE_CLINIC.name, margin, 42)
  pdf.setFontSize(21).text('Diagnostic imaging referral', margin, 72)
  pdf.setFont('helvetica', 'normal').setTextColor(muted).setFontSize(10)
  pdf.text('Referral date  ' + formatDate(r.date), margin, 93)
  pdf.text('Related exam  ' + formatDate(r.examDate), 340, 93)

  let y = 107
  function table(title, rows) {
    autoTable(pdf, {
      startY: y, margin: { left: margin, right: margin, top: 35, bottom: 36 },
      theme: 'grid', head: [[{ content: title, colSpan: 2 }]], body: rows,
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 4, textColor: '#1A2433', lineColor: '#E5E8EE', lineWidth: 0.5, overflow: 'linebreak' },
      headStyles: { fillColor: navy, textColor: '#FFFFFF', fontSize: 10 },
      columnStyles: { 0: { cellWidth: 130, fontStyle: 'bold', fillColor: '#F5F7FA' } },
    })
    y = pdf.lastAutoTable.finalY + 8
  }
  const line = (...values) => values.filter(Boolean).join('   |   ') || '—'
  table('Imaging center', [
    ['Send to', line(center.name, center.address)],
    ['Scheduling', line(center.schedulingPhone || center.phone, (center.schedulingFax || center.fax) && 'Fax ' + (center.schedulingFax || center.fax))],
    ...(r.appointmentDate || r.appointmentTime ? [['Appointment', line(r.appointmentDate && formatDate(r.appointmentDate), r.appointmentTime)]] : []),
  ])
  table('Patient', [
    ['Patient / DOB / sex', line(name, formatDate(p.dateOfBirth), p.gender)],
    ['Address', [p.address, p.city, p.state, p.zip].filter(Boolean).join(', ') || '—'],
    ['Phone', line(p.phone && 'Cell ' + p.phone, p.homePhone && 'Home ' + p.homePhone, p.workPhone && 'Work ' + p.workPhone)],
    ['ID / height / weight', line(String(p.userId), height && height + ' in', weight && weight + ' lb')],
    ['Screening', 'Diabetic: ' + (r.diabetic || 'Unrecorded') + '   |   Claustrophobic: ' + (r.claustrophobic || 'Unrecorded') + '   |   Metal in body: ' + (r.metal || 'Unrecorded') + (r.metal === 'Yes' && r.metalLocation ? ' (' + r.metalLocation + ')' : '')],
  ])
  table('Insurance', ['Primary', 'Secondary'].map(rank => {
    const policy = policies.find(item => item.rank === rank)
    return [rank, policy ? line(policy.company, 'Policy ' + (policy.subscriberId || '—'), 'Group ' + (policy.groupNumber || '—'), 'Insured: ' + [policy.guarantorFirstName, policy.guarantorLastName].filter(Boolean).join(' ')) : 'None on file']
  }))
  table('Imaging prescription', [
    ['Clinical findings / diagnosis', r.diagnosis || '—'],
    ...studyRows(r).map(([group, details]) => [group, details || 'Requested']),
    ...(r.instructions ? [['Special instructions', r.instructions]] : []),
  ])
  table('Referring doctor', [
    ['Doctor / office', line(r.doctor, RELEASE_CLINIC.phone)],
    ['Doctor signature', r.signedBy ? r.signedBy + '   |   Signed ' + formatDate(r.signedOn) : '___________________________________     Date ______________'],
  ])
  const instructions = 'Give the patient a CD of the imaging.' + (r.deliverFilms ? ' Deliver films to the patient.' : '') + ' Fax findings to ' + RELEASE_CLINIC.name + ' at ' + RELEASE_CLINIC.fax + '.'
  if (y > 718) { pdf.addPage(); y = 38 }
  pdf.setFont('helvetica', 'normal').setTextColor(navy).setFontSize(10).text(pdf.splitTextToSize(instructions, 540), margin, y + 9)
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page)
    pdf.setTextColor(muted).setFontSize(8).text('Page ' + page + ' of ' + pdf.getNumberOfPages(), 576, 770, { align: 'right' })
  }
  return pdf.output('blob')
}
