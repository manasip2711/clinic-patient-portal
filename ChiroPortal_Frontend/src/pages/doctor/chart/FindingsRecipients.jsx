import { useRef, useState } from 'react'
import { chartApi } from '../../../utils/doctorChartApi'
import { portalApi, saveBlob } from '../../../utils/portalApi'
import { Card } from './ChartParts'
import { formatDateTime, newId } from './chartData'
import { useReference } from './useReference'
import { useLocked } from './lock'

const channels = { Doctor: ['Email', 'Fax'], Attorney: ['Email', 'Fax'], Patient: ['Email'], 'Imaging center': ['Fax'], Insurance: ['Fax'] }
const emailPattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
function validDestination(recipient) {
  if (!recipient.name?.trim()) return false
  if (recipient.method === 'Email') return emailPattern.test(recipient.email?.trim() || '')
  const fax = recipient.fax || ''
  return /^[+\d(). -]+$/.test(fax) && /^\d{7,15}$/.test(fax.replace(/\D/g, ''))
}

export default function FindingsRecipients({ data, change, chart, ctx, reportId, records, refresh, view }) {
  const locked = useLocked(), doctors = useReference('referralDoctors'), centers = useReference('imagingCenters')
  const [role, setRole] = useState('Doctor'), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('')
  const requests = useRef(new Map())
  const recipients = data.recipients || [], patientName = [chart.patient.firstName, chart.patient.lastName].join(' ')
  const receipts = records?.receipts || []
  const log = [...receipts, ...(records?.releases || []).map(r => ({
    ...r, id: 'portal-' + r.reportId, method: 'Patient portal', recipientName: patientName,
  }))].sort((a, b) => String(b.recordedAtUtc).localeCompare(String(a.recordedAtUtc)))
  const replace = (id, patch) => change({ ...data, recipients: recipients.map(r => r.id === id ? { ...r, ...patch } : r) })
  function add() {
    const recipient = { id: newId(), role, name: '', method: channels[role][0], email: '', fax: '' }
    if (role === 'Patient') { recipient.name = patientName; recipient.email = chart.imagingContact?.email || '' }
    change({ ...data, recipients: [...recipients, recipient] })
  }
  async function download() {
    setBusy(true); setError('')
    try { saveBlob(await portalApi.pdf(reportId), 'Report-of-findings-' + reportId + '.pdf') }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function record(recipient) {
    setBusy(true); setError(''); setMessage('')
    const destination = recipient[recipient.method === 'Email' ? 'email' : 'fax'].trim()
    const key = JSON.stringify([reportId, recipient.role, recipient.name.trim(), recipient.method, destination])
    if (!requests.current.has(key)) requests.current.set(key, newId())
    try {
      if (ctx.isDraft('6')) await ctx.saveSection('6', data)
      await chartApi.recordFindingsDelivery(ctx.encounterId, { id: requests.current.get(key), reportId, recipientType: recipient.role,
        recipientName: recipient.name.trim(), method: recipient.method, destination })
      await refresh()
      setMessage('Delivery to ' + recipient.name.trim() + ' recorded.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <>
    <Card title="Report recipients">
      <div className="dc-inline"><label className="dc-field">Recipient type<select disabled={locked} value={role} onChange={e => setRole(e.target.value)}>
        {Object.keys(channels).map(type => <option key={type}>{type}</option>)}</select></label>
        <button type="button" className="dc-btn" disabled={locked} onClick={add}>Add recipient</button></div>
      {!reportId && <p className="dc-note">Build the current report in the Report packet tab before preparing a delivery.</p>}
      {reportId && <div className="dc-inline"><button type="button" className="dc-btn" onClick={() => view(reportId)}>Preview packet</button>
        <button type="button" className="dc-btn" disabled={busy} onClick={download}>Download packet PDF</button></div>}
    </Card>
    {(doctors.error || centers.error) && <p className="dc-note">A contact directory is unavailable. You can enter the recipient manually.</p>}
    {recipients.map(recipient => {
      const list = recipient.role === 'Doctor' ? doctors.data : recipient.role === 'Imaging center' ? centers.data :
        recipient.role === 'Insurance' ? chart.imagingPolicies?.map(p => ({ name: p.company, organization: p.rank })) : []
      const byEmail = recipient.method === 'Email', field = byEmail ? 'email' : 'fax'
      const ready = reportId && validDestination(recipient)
      const alreadyRecorded = receipts.some(r => r.reportId === reportId && r.recipientType === recipient.role && r.recipientName === recipient.name.trim() &&
        r.method === recipient.method && r.destination === (recipient[field] || '').trim())
      const outlook = 'https://outlook.office.com/mail/deeplink/compose?' + new URLSearchParams({
        to: recipient.email || '', subject: 'Report of findings', body: 'Please see the attached report from Demo Chiropractic Clinic.',
      })
      return <Card key={recipient.id} title={recipient.role + (recipient.name ? ' · ' + recipient.name : '')}
        action={{ label: 'Remove recipient', onClick: () => change({ ...data, recipients: recipients.filter(r => r.id !== recipient.id) }) }}>
        <div className="dc-fields">
          {!!list?.length && <label className="dc-field">Choose from directory<select disabled={locked || busy} value="" onChange={e => {
            const entry = list[Number(e.target.value)]
            replace(recipient.id, { name: entry.name, email: entry.email || '', fax: entry.recordsFax || entry.fax || entry.schedulingFax || '' })
          }}><option value="" disabled>Select a contact</option>{list.map((entry, i) => <option key={i} value={i}>{[entry.name, entry.organization].filter(Boolean).join(' · ')}</option>)}</select></label>}
          <label className="dc-field">Recipient name<input disabled={locked || busy} value={recipient.name} maxLength={160} onChange={e => replace(recipient.id, { name: e.target.value })}/></label>
          <label className="dc-field">Delivery method<select disabled={locked || busy} value={recipient.method} onChange={e => replace(recipient.id, { method: e.target.value })}>
            {channels[recipient.role].map(method => <option key={method}>{method}</option>)}</select></label>
          <label className="dc-field">{byEmail ? 'Email address' : 'Fax number'}<input type={byEmail ? 'email' : 'tel'} disabled={locked || busy}
            value={recipient[field] || ''} maxLength={byEmail ? 254 : 40} onChange={e => replace(recipient.id, { [field]: e.target.value })} /></label>
        </div>
        <p className="dc-note">{byEmail ? 'Download the packet, attach it in Outlook, and record delivery after sending.' : 'Fax the downloaded packet through the clinic fax service and record delivery after confirmation.'}</p>
        <div className="dc-inline">
          {byEmail && ready && !locked && <a className="dc-btn" href={outlook} target="_blank" rel="noopener noreferrer">Open Outlook draft</a>}
          <button type="button" className="dc-btn" disabled={locked || busy || !ready || alreadyRecorded} onClick={() => record(recipient)}>
            {alreadyRecorded ? 'Delivery recorded' : 'Record completed ' + recipient.method.toLowerCase() + ' delivery'}</button>
        </div>
      </Card>
    })}
    {error && <p className="dc-error" role="alert">{error}</p>}
    {message && <p role="status" className="dc-status-line is-good">{message}</p>}
    <Card title="Information sent log">
      {records && !log.length && <p className="dc-note">No deliveries recorded for this visit.</p>}
      {!!log.length && <div className="dc-table-wrap"><table className="dc-table"><thead><tr><th>Recorded</th><th>Recipient</th><th>Method</th><th>Destination</th><th>Report</th></tr></thead>
        <tbody>{log.map(r => <tr key={r.id}><td>{formatDateTime(r.recordedAtUtc)}</td><td>{[r.recipientType, r.recipientName].filter(Boolean).join(' · ')}</td>
          <td>{r.method}</td><td>{r.destination || 'Patient portal'}</td><td><button type="button" className="dc-btn is-small" onClick={() => view(r.reportId)}>View sent copy</button></td></tr>)}</tbody></table></div>}
    </Card>
  </>
}
