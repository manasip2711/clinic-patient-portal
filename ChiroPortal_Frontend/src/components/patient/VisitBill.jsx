import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Download, ExternalLink, FileCheck2 } from 'lucide-react'
import { portalApi, saveBlob } from '../../utils/portalApi'
import { BTN_GHOST, BTN_NAVY, ERROR_TEXT, H1, INPUT, LABEL } from '../signup/ui'
import { CARD, FOOTER, SUCCESS, billAmount, billStatus, formatDateTime, formatVisitDate } from './portalUi'

export default function VisitBill({ bill, onUpdate, onBack, onReload }) {
  const [accepted, setAccepted] = useState(false), [name, setName] = useState('')
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const checking = useRef(false)
  const amount = billAmount(bill)
  const check = useCallback(async (feedback = false) => {
    if (!bill.checkoutStarted || bill.paidAtUtc || checking.current) return
    checking.current = true
    try {
      const updated = await portalApi.billStatus(bill.id)
      onUpdate(updated)
      if (feedback) setNotice(updated.paidAtUtc ? 'Square confirmed your payment.' : 'Square has not confirmed a payment yet.')
    } catch (e) { setError(e.message) } finally { checking.current = false }
  }, [bill.id, bill.checkoutStarted, bill.paidAtUtc, onUpdate])
  useEffect(() => {
    const initial = window.setTimeout(check, 0)
    const returned = () => { if (document.visibilityState === 'visible') check() }
    window.addEventListener('focus', returned)
    document.addEventListener('visibilitychange', returned)
    return () => { window.clearTimeout(initial); window.removeEventListener('focus', returned); document.removeEventListener('visibilitychange', returned) }
  }, [check])

  async function act(kind, event) {
    event?.preventDefault()
    if (busy) return
    const tab = kind === 'pay' ? window.open('about:blank', '_blank') : null
    if (tab) tab.opener = null
    setBusy(kind); setError(''); setNotice('')
    try {
      if (kind === 'sign') {
        const signed = await portalApi.signBill(bill.id, { name: name.trim(), accepted, version: bill.version })
        onUpdate(signed); setNotice('Your signed acknowledgment has been saved.')
      } else if (kind === 'pay') {
        const result = await portalApi.checkout(bill.id)
        onUpdate(result.bill)
        if (tab && !tab.closed) { tab.location.replace(result.url); setNotice('Square opened in a new tab. Return here to check your payment.') }
        else window.location.assign(result.url)
      } else if (kind === 'pdf') {
        saveBlob(await portalApi.billPdf(bill.id), 'Visit-bill-and-acknowledgment-' + bill.billDate + '.pdf')
      } else await check(true)
    } catch (e) {
      tab?.close()
      setError(e.message)
      if (e.status === 409) { setAccepted(false); setName(''); onReload() }
    } finally { setBusy('') }
  }
  return <>
    <main className={CARD + ' patient-bill'}>
      <div><h1 className={H1}>Your visit bill</h1><p>{formatVisitDate(bill.billDate)}</p></div>
      <div className="bill-scroll">
        <section className="bill-summary" aria-label="Bill amount">
          <div><h2>{bill.paidAtUtc ? 'Amount paid' : 'Amount due for this visit'}</h2><strong>{amount}</strong></div>
          <div><b>{billStatus(bill)}</b><p>{bill.description}</p></div>
        </section>
        <section className="bill-panel"><h2><FileCheck2 size={26} aria-hidden />Bill acknowledgment</h2>
          <p>{bill.acknowledgmentText}</p>
          {bill.financialTerms && <details><summary>Financial agreements on file</summary><p className="bill-terms">{bill.financialTerms}</p></details>}
          {bill.signedAtUtc ? <p className={SUCCESS}>Signed by {bill.signedName} on {formatDateTime(bill.signedAtUtc)}.</p> :
            <form className="bill-sign" onSubmit={e => act('sign', e)}>
              <label className="bill-check"><input type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)} />I have reviewed this bill for {amount}.</label>
              <label className={LABEL}>Type your full name to sign<input className={INPUT} required autoComplete="name" minLength={2} maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
              <button type="submit" className={BTN_NAVY} disabled={!!busy || !accepted || name.trim().length < 2}>{busy === 'sign' ? 'Saving…' : 'Sign acknowledgment'}</button>
            </form>}
        </section>
        {bill.signedAtUtc && bill.amountCents > 0 && !bill.paidAtUtc && <section className="bill-panel"><h2>Pay for this visit</h2>
          <p>Square opens in a new tab with {amount} already filled in. You can return here for your payment status.</p>
          <div className="bill-actions"><button type="button" className={BTN_NAVY} disabled={!!busy} onClick={() => act('pay')}>Pay {amount} with Square <ExternalLink size={20} aria-hidden /></button>
            {bill.checkoutStarted && <button type="button" className={BTN_GHOST} disabled={!!busy} onClick={() => act('check')}>Check payment status</button>}</div>
        </section>}
        {bill.paidAtUtc && <p className={SUCCESS}>{billStatus(bill)} on {formatDateTime(bill.paidAtUtc)}.</p>}
        <button type="button" className={BTN_GHOST} disabled={!!busy} onClick={() => act('pdf')}><Download size={20} aria-hidden />Save bill and form as PDF</button>
        {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}{notice && <p role="status" className={SUCCESS}>{notice}</p>}
      </div>
    </main>
    <footer className={FOOTER}><button type="button" className={BTN_GHOST} onClick={onBack}><ArrowLeft size={21} aria-hidden />Back to reports and bills</button></footer>
  </>
}
