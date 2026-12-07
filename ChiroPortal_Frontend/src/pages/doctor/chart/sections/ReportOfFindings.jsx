import { useEffect, useRef, useState } from 'react'
import { Eye, FileText } from 'lucide-react'
import { useDoctorResource } from '../../../../utils/useDoctorResource'
import { Card, Fields } from '../ChartParts'
import { area, date, text } from '../fields'
import { useLocked } from '../lock'
import { chartReportParts } from '../reportText'
import { EXAM_PART_CODES, REPORT_OTHER, REPORT_PARTS, formatDate, formatDateTime, newId } from '../chartData'
import { agreementTerms, financialLines, paymentLines } from '../findingsEstimate'
import { scheduleFromPlan, scheduleLines } from '../findingsTiming'
import FindingsFinance from '../FindingsFinance'
import FindingsRecipients from '../FindingsRecipients'
import FindingsSchedule from '../FindingsSchedule'
import FindingsViewer from '../FindingsViewer'
import '../findings.css'

const tabs = ['Consultation', 'Treatment scheduling', 'Financial arrangements', 'Report packet', 'Recipients and sent log']
const clinicalTitles = {
  '1': 'History', '2': 'Chief complaints and consultation', '3A': 'Vital signs', '3B': 'Examination and diagnostic findings',
  '3C': 'Range of motion', '3D': 'Orthopedic and neurological findings', '3E': 'Fitness examination',
  '6B': 'Imaging', '6C': 'Laboratory testing', '4': 'Assessment and diagnosis codes', '5': 'Treatment plan',
  ...Object.fromEntries(REPORT_OTHER),
}
const clinicalCodes = ['1', '2', '3A', '3B', '3C', '3D', '3E', '6B', '6C', '4', '5']
const groups = [
  ['Clinical records', [['discussion', 'RoF discussion'], ...clinicalCodes.map(key => [key, clinicalTitles[key]]), ['schedule', 'Treatment schedule']]],
  ['Business records', [['estimate', 'Financial estimate'], ['agreement', 'Payment agreement']]],
  ['Wellness and supporting reports', REPORT_OTHER],
]
const defaultParts = { ...Object.fromEntries(REPORT_PARTS.map(([key]) => [key, true])), discussion: true, schedule: true, pwp: true }
const discussionFields = [date('dateGiven', 'Date findings discussed'), text('givenBy', 'Discussed by'),
  area('findings', 'Findings discussed with patient'), area('implications', 'Diagnosis and implications for care'),
  area('planSummary', 'Care options and recommended services'), area('goals', 'Goals of care')]

function useContentKey(content) {
  const [digest, setDigest] = useState(null)
  useEffect(() => {
    if (!content) return
    let active = true
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(content)).then(bytes => {
      if (active) setDigest({ content, value: Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('') })
    })
    return () => { active = false }
  }, [content])
  return digest?.content === content ? digest.value : ''
}

export default function ReportOfFindings({ data, setData, chart, ctx }) {
  const locked = useLocked()
  const [tab, setTab] = useState(() => ({ schedule: tabs[1], finance: tabs[2] })[ctx.findingsTab] || tabs[0])
  const [viewing, setViewing] = useState(null)
  const [building, setBuilding] = useState(false), [error, setError] = useState('')
  const pending = useRef(null)
  const resources = useDoctorResource('doctor/visits/' + ctx.encounterId + '/report-of-findings/records')
  const patientName = chart.patient.firstName + ' ' + chart.patient.lastName
  const source = code => {
    if (code.startsWith('rx:')) {
      const value = ctx.savedRegion(code.slice(3))
      return { data: value, saved: Boolean(value) }
    }
    const row = ctx.savedSection(code)
    return { data: row?.data || {}, saved: Boolean(row) || code === '1' && Boolean(chart.questionnaires.health || chart.questionnaires.fitness) }
  }
  const plan = source('5').data
  const schedule = { ...scheduleFromPlan(plan), ...data.schedule }
  const finance = data.finance || {}
  const discussion = { givenBy: ctx.doctorName, goals: plan.goal1 || '', ...data }
  const sections = chartReportParts([...clinicalCodes, ...REPORT_OTHER.map(([k]) => k)], source, chart, clinicalTitles)
  const parts = data.parts ? { discussion: true, schedule: true, ...data.parts } : defaultParts
  const selected = groups.flatMap(([, rows]) => rows).filter(([key]) => parts[key])
  const sourceIds = data.sourceReportIds || []
  const records = resources.data?.records || []
  const chosenRecords = sourceIds.map(id => records.find(r => r.id === id))
  const hasUnavailable = resources.loaded && chosenRecords.some(record => !record)
  const discussionLines = discussionFields.filter(f => String(discussion[f.k] || '').trim()).map(f => f.label + ': ' + discussion[f.k].trim())
  const scheduleText = scheduleLines(schedule)
  const incompleteAgreement = parts.agreement && !agreementTerms(finance)
  const custom = { discussion: discussionLines, schedule: scheduleText, estimate: financialLines(finance), agreement: paymentLines(finance, false) }
  const packet = selected.map(([key, heading]) => {
    if (Object.hasOwn(custom, key)) return { heading, lines: custom[key].length ? custom[key] : ['Not recorded.'] }
    return sections.find(s => s.heading === clinicalTitles[key])
  })
  if (parts.discussion) packet.push({ heading: 'Acknowledgement', lines: [
    'Patient signature and date: ______________________________',
    'Doctor signature and date: ______________________________',
  ] })
  const packetContent = items => JSON.stringify([chart.visit.examDate, patientName, items, sourceIds])
  const fingerprint = useContentKey(packetContent(packet))
  // Previously generated packets included chart-entered signatures in their content keys.
  const legacyPayment = data.reportId && parts.agreement && (finance.paymentSignature || finance.hardshipSignature)
  const olderParts = legacyPayment ? packet.map(section => section.heading === 'Payment agreement'
    ? { ...section, lines: paymentLines(finance) } : section) : packet
  const previousPaymentKey = useContentKey(legacyPayment ? packetContent(olderParts) : '')
  const previousPacket = parts.discussion && data.reportId && data.ackName && [...olderParts.slice(0, -1), {
    heading: 'Acknowledgement', lines: ['Acknowledged by ' + data.ackName + ' on ' + formatDateTime(data.ackAt), packet.at(-1).lines[1]],
  }]
  const previousFingerprint = useContentKey(previousPacket ? packetContent(previousPacket) : '')
  const fresh = Boolean(data.reportId && fingerprint && [fingerprint, previousFingerprint, previousPaymentKey].some(key => key && key === data.reportKey))
  function choose(patch) { setData({ ...data, parts: { ...parts, ...patch } }) }
  function toggleRecord(id) { setData({ ...data, sourceReportIds: sourceIds.includes(id) ? sourceIds.filter(n => n !== id) : [...sourceIds, id] }) }
  async function generate() {
    if (building || !fingerprint) return
    setBuilding(true); setError('')
    const draft = { ...data, givenBy: discussion.givenBy, parts, sourceReportIds: sourceIds }
    delete draft.ackName
    delete draft.ackAt
    delete draft.ackFor
    const requestKey = JSON.stringify([fingerprint, ctx.savedSection('6')?.version, draft])
    if (pending.current?.key !== requestKey) pending.current = { key: requestKey, id: newId() }
    try {
      const result = await ctx.buildFindings({ requestId: pending.current.id, contentKey: fingerprint, sections: packet, sourceReportIds: sourceIds,
        data: draft })
      pending.current = null
      setViewing(result.data.reportId)
    } catch (e) { setError(e.message) } finally { setBuilding(false) }
  }
  const canBuild = !locked && !building && fingerprint && !incompleteAgreement && !hasUnavailable && (!sourceIds.length || resources.loaded) && (selected.length || sourceIds.length)
  return <div className="rof-workspace">
    <div className="rof-navigation" role="group" aria-label="Report of findings workflow">{tabs.map(t =>
      <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab === tabs[0] && <>
      <Card title="Clinical review" legend={'Exam on ' + formatDate(chart.visit.examDate) + ' · ' + patientName}>
        {sections.slice(0, clinicalCodes.length).map((s, i) => <details className="rof-source" key={s.heading}>
          <summary>{s.heading}<span>{s.lines.length === 1 && s.lines[0] === 'Not recorded.' ? 'No findings recorded' : 'View findings'}</span></summary>
          {s.lines.map((line, n) => <p key={n}>{line}</p>)}
          <button type="button" className="dc-btn is-small" onClick={() => ctx.go(clinicalCodes[i])}>Open chart section</button>
        </details>)}
      </Card>
      <Card title="Consultation with the patient"><Fields fields={discussionFields} value={discussion} onChange={setData} /></Card>
    </>}
    {tab === tabs[1] && <FindingsSchedule value={schedule} change={next => setData({ ...data, schedule: next })} chart={chart} encounterId={ctx.encounterId} />}
    {tab === tabs[2] && <FindingsFinance finance={finance} plan={plan} policies={chart.imagingPolicies} encounterId={ctx.encounterId} viewReport={setViewing}
      change={next => setData({ ...data, finance: next })} reviewPacket={() => { choose({ agreement: true }); setTab(tabs[3]) }} />}
    {tab === tabs[3] && <>
      <Card title="Build report packet" legend="Select the records to combine in the PDF. Financial records are included when selected.">
        {groups.map(([group, rows]) => <fieldset className="rof-options" key={group}><legend>{group}</legend>
          {group === 'Clinical records' && <label><input type="checkbox" disabled={locked} checked={EXAM_PART_CODES.every(k => parts[k])}
            onChange={e => choose(Object.fromEntries(EXAM_PART_CODES.map(k => [k, e.target.checked])))} />All examination sections</label>}
          {rows.map(([key, label]) => <label key={key}><input type="checkbox" disabled={locked} checked={Boolean(parts[key])}
            onChange={e => choose({ [key]: e.target.checked })} />{label}</label>)}</fieldset>)}
        <fieldset className="rof-options"><legend>Previously generated reports</legend>
          {!resources.loaded && !resources.error && <p role="status">Loading saved reports…</p>}
          {resources.loaded && !records.length && <p className="dc-note">No additional reports are on file.</p>}
          {records.map(r => <label key={r.id}><input type="checkbox" disabled={locked} checked={sourceIds.includes(r.id)} onChange={() => toggleRecord(r.id)} />
            {r.title} · {formatDateTime(r.createdAtUtc)}</label>)}
        </fieldset>
        <div className="dc-inline"><button type="button" className="dc-btn" disabled={locked} onClick={() => setData({ ...data, parts: { ...defaultParts }, sourceReportIds: [] })}>Select standard clinical packet</button>
          <button type="button" className="dc-btn" disabled={locked} onClick={() => setData({ ...data, parts: Object.fromEntries(groups.flatMap(([,rows]) => rows.map(([key]) => [key, false]))), sourceReportIds: [] })}>Clear all</button></div>
      </Card>
      <Card title="Packet contents" badge={String(selected.length + sourceIds.length) + ' selected'}>
        {incompleteAgreement && <p className="dc-note">Complete the payment terms in Financial arrangements or clear Payment agreement to share the other records.</p>}
        <ol>{selected.map(([k, label]) => <li key={k}>{label}</li>)}{sourceIds.map((id, i) => <li key={'saved-' + id}>{chosenRecords[i]?.title || 'Saved report'} {hasUnavailable && !chosenRecords[i] &&
          <button className="dc-btn is-small" type="button" disabled={locked} onClick={() => toggleRecord(id)}>Remove unavailable record</button>}</li>)}</ol>
        <p className="dc-note">{data.reportId ? fresh ? 'Current PDF generated ' + formatDateTime(data.reportAt) + '.' : 'A previous PDF is on file. Build a new copy to share the current selection and findings.'
          : 'Build the packet to preview, print or share it.'}</p>
        <div className="dc-inline"><button type="button" className="dc-btn is-navy" disabled={!canBuild} onClick={generate}><FileText size={17}/>{building ? 'Building…' : 'Build and preview PDF'}</button>
          {data.reportId && <button type="button" className="dc-btn" onClick={() => setViewing(data.reportId)}><Eye size={17}/>{fresh ? 'View PDF' : 'View previous PDF'}</button>}
          {fresh && <button type="button" className="dc-btn" onClick={() => setTab(tabs[4])}>Choose recipients</button>}</div>
        {error && <p className="dc-error" role="alert">{error}</p>}
      </Card>
    </>}
    {tab === tabs[4] && <FindingsRecipients data={data} change={setData} ctx={ctx} chart={chart} records={resources.data} refresh={resources.refresh}
      view={setViewing} reportId={fresh ? data.reportId : null} />}
    {(tab === tabs[3] || tab === tabs[4]) && resources.error && <p className="dc-error" role="alert">{resources.error} <button type="button" className="dc-btn" onClick={resources.refresh}>Retry loading records</button></p>}
    {viewing && <FindingsViewer key={viewing} reportId={viewing} patientName={patientName} canRelease={fresh && !incompleteAgreement && viewing === data.reportId && !locked}
      onRelease={resources.refresh} onClose={() => setViewing(null)} />}
  </div>
}
