import { useState } from 'react'
import { ArrowLeft, FileText } from 'lucide-react'
import { GROUPS } from '../../constants/patientReportGroups'
import ReportViewer from '../portal/ReportViewer'
import ViewportPages from '../ViewportPages'
import SubmittedQuestionnaire from './SubmittedQuestionnaire'
import { CARD, FOOTER, formatDateTime } from './portalUi'
import { BTN_GHOST, H1 } from '../signup/ui'

function entries(group, snapshot) {
  const released = snapshot.reports.filter(r => r.releasedAtUtc)
  const questionnaire = group.id === 'questionnaires'
  const copies = [...snapshot.questionnaireResponses, ...snapshot.forms.filter(f => f.isSubmitted)]
    .sort((a, b) => new Date(b.submittedAtUtc) - new Date(a.submittedAtUtc))
  const items = []
  for (const [kind, title] of group.reports) {
    const matches = questionnaire ? copies.filter(c => c.kind.toLowerCase() === kind) : []
    for (const copy of matches) items.push({ title, copy, date: copy.submittedAtUtc })
    const sent = released.filter(r => r.kind === kind)
    for (const report of sent) {
      items.push({ title: kind === 'report-of-findings' ? title : report.title, report, date: report.releasedAtUtc })
      if (kind === 'report-of-findings' && report.paymentAgreementAccepted != null)
        items.push({ title: 'Payment agreement', part: 'payment-agreement', report, date: report.releasedAtUtc })
    }
    if (!sent.length && !matches.length) items.push({ title, status: questionnaire ? 'Not submitted' : 'Not released' })
  }
  if (group.id === 'clinical') {
    const known = new Set(GROUPS.flatMap(g => g.reports.map(([kind]) => kind)))
    for (const report of released.filter(r => !known.has(r.kind))) items.push({ title: report.title, report, date: report.releasedAtUtc })
  }
  return items
}

function ReportColumn({ group, items, onOpen }) {
  const Icon = group.icon
  return <section className="report-directory-column" style={{ '--report-list-height': (items.length * 90) + 'px' }}>
    <h2><Icon size={23} aria-hidden />{group.title}</h2>
    <ViewportPages label={group.title} items={items.map(item => {
      const findings = item.report?.kind === 'report-of-findings'
      const acknowledged = item.part === 'payment-agreement' ? item.report.paymentAgreementAccepted : item.report?.findingsAcknowledged
      return <div key={[item.title, item.copy?.format, item.copy?.id, item.report?.id].join('-')} className={'report-row' + (item.status ? '' : ' is-ready') + (findings ? ' findings-report-row' : '')}>
        <FileText size={19} aria-hidden />
        <span>{item.title}{item.date && <time>{formatDateTime(item.date)} CT</time>}
          {findings && <small className="findings-review-status">{acknowledged ? 'Acknowledged' : 'Awaiting acknowledgement'}</small>}</span>
        {item.status ? <small>{item.status}</small> :
          <button type="button" className="report-view-button" aria-label={(findings ? 'View document for ' : 'View ') + item.title + ', ' + formatDateTime(item.date) + ' CT'} onClick={() => onOpen(item)}>{findings ? 'View document' : 'View'}</button>}
      </div>
    })} />
  </section>
}

export default function PatientReportDirectory({ snapshot, error, refresh, onBack }) {
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)
  if (open?.copy) return <SubmittedQuestionnaire item={open} patient={[snapshot.user.firstName, snapshot.user.lastName].join(' ')} onClose={close} />
  if (open?.report) return <div className={CARD + ' patient-sent-view'}><ReportViewer key={open.report.id + (open.part || '')} patientTools
    reportId={open.report.id} part={open.part} onClose={close} onRefreshReports={refresh}
    onOpenAgreement={() => setOpen({ ...open, part: 'payment-agreement' })} /></div>
  return <>
    <main className={CARD}><h1 className={H1}>Reports</h1>
      {error ? <p role="alert">{error} <button onClick={refresh}>Try again</button></p> : !snapshot ? <p role="status">Loading your reports.</p> :
        <div className="patient-report-directory">{GROUPS.map(group => <ReportColumn key={group.id} group={group} items={entries(group, snapshot)} onOpen={setOpen} />)}</div>}
    </main>
    <footer className={FOOTER}><button className={BTN_GHOST} onClick={onBack}><ArrowLeft size={20} />Back to Reports &amp; Payment</button></footer>
  </>
}
