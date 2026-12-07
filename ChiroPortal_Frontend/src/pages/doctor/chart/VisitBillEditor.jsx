import { useEffect, useState } from 'react'
import { chartApi } from '../../../utils/doctorChartApi'
import { Card } from './ChartParts'
import { dollars } from './findingsEstimate'
import { useLocked } from './lock'

export default function VisitBillEditor({ data, setData, ctx, signedTerms, termsLoading }) {
  const locked = useLocked()
  const [record, setRecord] = useState(null), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false), [reload, setReload] = useState(0)
  const { encounterId } = ctx
  useEffect(() => {
    let active = true
    chartApi.visitBill(encounterId).then(result => { if (active) { setRecord(result); setError('') } })
      .catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [encounterId, reload])
  const bill = record?.bill, findings = ctx.savedSection('6')
  const version = bill?.version ?? null
  const draft = data.billDraft?.version === version ? data.billDraft : {}
  const amount = draft.amount ?? (bill ? (bill.amountCents / 100).toFixed(2) : '')
  const description = draft.description ?? bill?.description ?? ''
  const acknowledgment = draft.acknowledgment ?? bill?.acknowledgmentText ?? record?.standardAcknowledgment ?? ''
  const terms = signedTerms.join('\n')
  const cents = /^\d{1,6}(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : null
  const readOnly = locked || busy || Boolean(bill?.signedAtUtc)
  const edit = changes => { setNotice(''); setData({ ...data, billDraft: { ...draft, version, ...changes } }) }
  async function run(action) {
    setBusy(true); setError(''); setNotice('')
    try {
      const saved = action === 'publish' ? await chartApi.publishBill(encounterId, {
        version, amountCents: cents, description, acknowledgmentText: acknowledgment, financialTerms: terms, findingsVersion: findings?.version,
      }) : await chartApi.billStatus(encounterId)
      setRecord({ ...record, bill: saved })
      setNotice(action === 'publish' ? 'Published to the patient’s Reports and Payment.' : saved.paidAtUtc ? 'Square confirmed payment.' : 'No completed payment has been confirmed.')
    } catch (e) { setError(e.message); if (e.status === 409) setReload(n => n + 1) } finally { setBusy(false) }
  }
  return <Card title="Today's patient bill" legend="Publish the amount the patient should see for this visit. The patient reviews the bill and signs before paying.">
    {error && <p role="alert" className="dc-error">{error} <button type="button" className="dc-btn" onClick={() => setReload(n => n + 1)}>Refresh bill</button></p>}
    {!record && !error && <p role="status">Loading the visit bill…</p>}
    {record && <>
      {bill && <p className="dc-status-line"><strong>{dollars(bill.amountCents)} published</strong> · {bill.paidAtUtc ? (bill.squareEnvironment === 'sandbox' ? 'Test payment received' : 'Paid') :
        bill.signedAtUtc ? 'Acknowledged by ' + bill.signedName : 'Awaiting patient acknowledgment'}</p>}
      <div className="dc-fields">
        <label className="dc-field">Amount due today (USD)<input inputMode="decimal" placeholder="0.00" disabled={readOnly} value={amount} onChange={e => edit({ amount: e.target.value })} /></label>
        <label className="dc-field">What the bill covers<input maxLength={500} disabled={readOnly} value={description} onChange={e => edit({ description: e.target.value })} placeholder="Visit or service description" /></label>
        <label className="dc-field is-full">Acknowledgment for the patient<textarea rows={3} maxLength={1500} disabled={readOnly} value={acknowledgment} onChange={e => edit({ acknowledgment: e.target.value })} /></label>
      </div>
      {(bill?.signedAtUtc ? bill.financialTerms : terms) && <details className="rof-source"><summary>Signed financial terms included with the bill</summary>
        <p style={{ whiteSpace: 'pre-line' }}>{bill?.signedAtUtc ? bill.financialTerms : terms}</p></details>}
      <div className="dc-inline">
        {!bill?.signedAtUtc && <button type="button" className="dc-btn is-navy" disabled={readOnly || termsLoading || cents == null || !description.trim() || !acknowledgment.trim()} onClick={() => run('publish')}>
          {busy ? 'Saving…' : bill ? 'Publish updated bill' : 'Publish bill to patient'}</button>}
        {bill?.checkoutStarted && !bill.paidAtUtc && <button type="button" className="dc-btn" disabled={busy} onClick={() => run('status')}>Check Square payment status</button>}
      </div>
    </>}
    {notice && <p className="dc-status-line is-good" role="status">{notice}</p>}
  </Card>
}
