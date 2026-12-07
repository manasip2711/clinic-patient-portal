import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, X } from 'lucide-react'
import { chartApi } from '../../utils/doctorChartApi'
import { viewHref } from '../../constants/navigation'
import { Modal, Pill } from './chart/ChartParts'
import { formatTime } from './chart/chartData'
import './chart/doctor-chart.css'

// Patient list: new patients first, follow-up patients second. Check in is open once both questionnaires are submitted.
// Checking in creates the visit and opens the chart: the Patient details menu for a new patient, the SOAP note for a follow-up.

const opensSoap = item => item.visitType === 'FollowUp' || item.visitCompleted
const chartHref = item => viewHref('doctor-details', {
  patient: item.userId,
  encounter: item.encounterId,
  ...(item.kind === 'followUp' ? { listTab: 'follow' } : {}),
  ...(opensSoap(item) ? { section: 'soap' } : {}),
})
const statusPill = submitted => <Pill tone={submitted ? 'patient' : 'warn'}>{submitted ? 'Submitted' : 'Not submitted'}</Pill>

export default function DoctorPatientList() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const checkingIn = useRef(false)
  const tab = params.get('tab') === 'follow' ? 'follow' : 'new'
  const [date, setDate] = useState(params.get('date') || ''), [typed, setTyped] = useState(''), [search, setSearch] = useState(''), [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({ data: null, error: '' })
  const [busy, setBusy] = useState(null), [problem, setProblem] = useState(''), [popup, setPopup] = useState(null)

  useEffect(() => {
    const refreshList = () => setReloadKey(key => key + 1)
    window.addEventListener('focus', refreshList)
    return () => window.removeEventListener('focus', refreshList)
  }, [])

  // Search a moment after the doctor stops typing.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 350)
    return () => clearTimeout(timer)
  }, [typed])
  useEffect(() => {
    let alive = true
    chartApi.patientList(date, search).then(data => { if (alive) setState({ data, error: '' }) }).catch(error => { if (alive) setState(current => ({ ...current, error: error.message })) })
    return () => { alive = false }
  }, [date, search, reloadKey])

  const { data, error } = state
  const items = data?.items ?? []
  const newPatients = items.filter(item => item.kind === 'new'), followUps = items.filter(item => item.kind === 'followUp')
  const rows = tab === 'new' ? newPatients : followUps
  const showTab = next => setParams(current => { const copy = new URLSearchParams(current); copy.set('tab', next); return copy })

  async function checkIn(item) {
    if (checkingIn.current) return
    checkingIn.current = true
    setBusy(item.userId); setProblem('')
    try {
      const visit = await chartApi.checkIn(item.userId)
      navigate(chartHref({ ...item, encounterId: visit.encounterId, visitType: visit.visitType }))
    } catch (failure) { setProblem(failure.message) } finally {
      checkingIn.current = false
      setBusy(null)
    }
  }
  return <section className="dc-screen">
    <div className="dc-scroll dc-scrollbar">
      <div className="dc-list-head">
        <div>
          <p className="dc-crumb">Patient list</p>
          <h1>Patients</h1>
          <p className="dc-lead">New patients first, follow-up patients second. Check a patient in to open their chart.</p>
        </div>
        <div className="dc-list-tools">
          <label>Clinic date<input type="date" value={date || data?.date || ''} onChange={event => setDate(event.target.value)} /></label>
          <label>Find a patient<input type="search" placeholder="Name, ID or phone" value={typed} onChange={event => setTyped(event.target.value)} /></label>
        </div>
      </div>

      <div className="dc-tabs">
        <button type="button" className="dc-tab" aria-pressed={tab === 'new'} onClick={() => showTab('new')}>1 · New patients<span className="dc-count">{newPatients.length}</span></button>
        <button type="button" className="dc-tab" aria-pressed={tab === 'follow'} onClick={() => showTab('follow')}>2 · Follow-up patients<span className="dc-count">{followUps.length}</span></button>
      </div>

      {(problem && !popup || error) && <p className="dc-error" role="alert">{problem || error}</p>}
      <section className="dc-card">
        <div className="dc-card-head">
          <h2>{(tab === 'new' ? 'New patients' : 'Follow-up patients') + (data?.searched ? ' · search results' : ' for this date')}</h2>
          <span className="dc-muted">{tab === 'new' ? 'Checking in opens the Patient details menu' : 'Open a chart to continue the visit'}</span>
        </div>
        {!data && !error && <p className="dc-empty" role="status">Loading the patient list…</p>}
        {data && rows.length === 0 && <p className="dc-empty">{data.searched
          ? 'No ' + (tab === 'new' ? 'new' : 'follow-up') + ' patient matches the search. Check the other tab.'
          : 'No ' + (tab === 'new' ? 'new' : 'follow-up') + ' patients are booked or checked in for this date. Use Find a patient to check in someone without an appointment.'}</p>}
        {rows.length > 0 && <div className="dc-table-wrap"><table className="dc-table dc-list-table">
          <thead><tr><th>Name</th><th>Age</th><th>Health questionnaire</th><th>Fitness questionnaire</th><th>Check in</th></tr></thead>
          <tbody>{rows.map(item => {
            const ready = item.healthSubmitted && item.fitnessSubmitted
            return <tr key={item.userId}>
              <td className="is-name">{item.firstName} {item.lastName}{item.appointmentTime && <span className="dc-muted"> · {item.appointmentTime}</span>}</td>
              <td>{item.age ?? '—'}</td>
              <td>{statusPill(item.healthSubmitted)}</td>
              <td>{statusPill(item.fitnessSubmitted)}</td>
              <td>{item.encounterId
                ? <span className="dc-list-actions"><Pill tone="patient"><Check size={14} aria-hidden="true" />{item.visitCompleted ? 'Visit completed' : 'Checked in ' + formatTime(item.checkedInAtUtc)}</Pill><Link className="dc-btn" to={chartHref(item)}>{opensSoap(item) ? 'Open SOAP note' : 'Open patient details'}</Link></span>
                : <button type="button" className={'dc-btn' + (ready ? ' is-primary' : '')} disabled={!ready || busy !== null} title={ready ? undefined : 'Both questionnaires must be submitted first'} onClick={() => { setProblem(''); setPopup(item) }}>{busy === item.userId ? 'Checking in…' : 'Check in'}</button>}</td>
            </tr>
          })}</tbody>
        </table></div>}
        <p className="dc-foot-hint">Check in is available once both questionnaires are submitted. Checking in opens the patient&apos;s chart.</p>
      </section>
    </div>

    {popup && <Modal labelledBy="dc-popup-title" onClose={() => { if (!checkingIn.current) setPopup(null) }}>
      <div className="dc-dialog-head">
        <div>
          <p className="dc-dialog-meta">Confirm check-in</p>
          <h2 id="dc-popup-title">{popup.firstName} {popup.lastName}</h2>
          <p className="dc-popup-lead">{popup.kind === 'new' ? 'New patient' : 'Follow-up patient'} · Age {popup.age ?? '—'}</p>
        </div>
        <button type="button" disabled={busy !== null} className="dc-btn is-icon" onClick={() => setPopup(null)} aria-label="Close"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="dc-popup-tiles">
        <div><span>Health questionnaire</span><strong>Submitted</strong></div>
        <div><span>Fitness questionnaire</span><strong>Submitted</strong></div>
      </div>
      <p className="dc-popup-lead">{popup.kind === 'new'
        ? 'Confirm to open the new-patient chart. You can continue this visit from the Follow-up patients tab.'
        : 'Confirm to open the SOAP note for this follow-up visit.'}</p>
      {problem && <p className="dc-error" role="alert">{problem}</p>}
      <div className="dc-popup-actions">
        <button type="button" className="dc-btn" disabled={busy !== null} onClick={() => setPopup(null)}>Cancel</button>
        <button type="button" className="dc-btn is-navy" disabled={busy !== null} onClick={() => checkIn(popup)}>{busy !== null ? 'Checking in…' : 'Confirm check-in'}<ArrowRight size={18} aria-hidden="true" /></button>
      </div>
    </Modal>}
  </section>
}
