import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileText, Receipt } from 'lucide-react'
import { portalApi } from '../../utils/portalApi'
import PatientReportDirectory from './PatientReportDirectory'
import VisitBill from './VisitBill'
import { H1, LEAD, BTN_GHOST, ERROR_TEXT } from '../signup/ui'
import { CARD, FOOTER, billAmount, billStatus, formatVisitDate } from './portalUi'
import './patient-billing.css'

export default function MyReports({ onBack }) {
  const [snapshot, setSnapshot] = useState(null), [bills, setBills] = useState(null)
  const [params, setParams] = useSearchParams()
  const [error, setError] = useState(''), [billError, setBillError] = useState(''), [revision, setRevision] = useState(0)
  const [reportRevision, setReportRevision] = useState(0)
  const showReports = !params.has('bill') && params.get('category') === 'shared'
  useEffect(() => {
    if (!showReports) return
    let latest = 0
    function load() {
      const request = ++latest
      portalApi.me().then(data => { if (request === latest) { setSnapshot(data); setError('') } })
        .catch(e => { if (request === latest) setError(e.message) })
    }
    load()
    window.addEventListener('focus', load)
    return () => { latest++; window.removeEventListener('focus', load) }
  }, [showReports, reportRevision])
  useEffect(() => {
    let active = true
    portalApi.bills().then(rows => { if (active) { setBills(rows); setBillError('') } }).catch(e => { if (active) setBillError(e.message) })
    return () => { active = false }
  }, [revision])
  const update = useCallback(bill => setBills(rows => rows?.map(row => row.id === bill.id ? bill : row)), [])
  const refresh = () => setRevision(n => n + 1)
  const selected = bills?.find(b => b.id === params.get('bill'))
  const category = params.has('bill') ? 'bills' : params.get('category')
  const showBills = category === 'bills'

  const openCategory = category => setParams({ section: 'reports', category })
  if (selected) return <VisitBill key={selected.id + (selected.signedAtUtc || '')} bill={selected} onUpdate={update} onReload={refresh} onBack={() => openCategory('bills')} />
  if (showReports) return <PatientReportDirectory snapshot={snapshot} error={error} refresh={() => setReportRevision(n => n + 1)} onBack={() => setParams({ section: 'reports' })} />
  return <>
    <main className={CARD + ' patient-bill'}>
      <div><h1 className={H1}>Reports &amp; Payment</h1><p className={LEAD}>View and pay your visit bills or read reports shared by your doctor.</p></div>
      <div className="bill-scroll">
        {!showBills && !showReports && <div className="report-choices">
          <button type="button" onClick={() => openCategory('shared')}><FileText aria-hidden /><span>Reports</span></button>
          <button type="button" onClick={() => openCategory('bills')}><Receipt aria-hidden /><span>Payment &amp; Bills</span></button>
        </div>}
        {(showBills || showReports) && <button type="button" className={BTN_GHOST} onClick={() => setParams({ section: 'reports' })}><ArrowLeft size={22} aria-hidden />Back to Reports &amp; Payment</button>}
        {showBills && <section className="bill-panel"><h2><Receipt size={26} aria-hidden />Payment &amp; Bills</h2>
          {billError && <p role="alert" className={ERROR_TEXT}>{billError} <button className="bill-retry" onClick={refresh}>Try again</button></p>}
          {!bills && !billError && <p role="status">Loading bills…</p>}
          {bills?.length === 0 && <p>Your doctor has not published a bill yet.</p>}
          {bills?.map(bill => <button className="bill-row" key={bill.id} onClick={() => setParams({ section: 'reports', bill: bill.id })}>
            <span><strong>{billAmount(bill)} · {formatVisitDate(bill.billDate, true)}</strong><span>{bill.description}</span></span>
            <span className="bill-row-action">{billStatus(bill)} ›</span></button>)}
        </section>}

      </div>
    </main>
    <footer className={FOOTER}><button type="button" className={BTN_GHOST} onClick={onBack}><ArrowLeft size={22} aria-hidden />Back to dashboard</button></footer>
  </>
}
