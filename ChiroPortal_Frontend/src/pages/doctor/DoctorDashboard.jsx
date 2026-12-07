import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UsersRound, CalendarDays, ClipboardCheck, ArrowRight, ChevronRight, Check } from 'lucide-react'
import { useDoctorResource } from '../../utils/useDoctorResource'
import { portalRequest } from '../../utils/portalApi'
import { useAuth } from '../../context/AuthContext'
import { LoadState, Notice } from '../../components/portal/PortalUI'
import { viewHref } from '../../constants/navigation'
import './doctor-dashboard.css'

/* DOCTOR DASHBOARD (card layout).
   Data: doctor/dashboard (numbers), doctor/schedule (today's visits), doctor/patients (questionnaire status).
   Everything fits on one laptop screen; on narrow screens the cards stack and the page scrolls. */

const PERIODS = [['today', 'Today'], ['week', 'Week'], ['total', 'All']]
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const to12h = (time) => {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
const initials = (v) => `${v.firstName?.[0] ?? ''}${v.lastName?.[0] ?? ''}`.toUpperCase()
const visitText = (v) => [v.visitType === 'NewPatient' ? 'New patient' : v.visitType === 'FollowUp' ? 'Follow-up' : null, v.related].filter(Boolean).join(' · ')
const chartHref = (v) => viewHref('doctor-details', { patient: v.userId, appointment: v.id, ...(v.encounterId ? { encounter: v.encounterId } : {}) })
const greeting = (now) => { const h = new Date(now).getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }

// The donut: new sign-ups (navy) and returning patients (red)
function Donut({ fresh, returning }) {
  const total = fresh + returning, circ = 2 * Math.PI * 60
  const freshLen = total ? (circ * fresh) / total : 0
  return (
    <svg viewBox="0 0 160 160" className="dd-donut" role="img" aria-label={`${fresh} new sign-ups and ${returning} returning patients; a patient may be counted in both`}>
      <circle cx="80" cy="80" r="60" fill="none" stroke="#E6EBF2" strokeWidth="22" />
      {total > 0 && <circle cx="80" cy="80" r="60" fill="none" stroke="var(--navy-800)" strokeWidth="22" strokeDasharray={`${freshLen} ${circ}`} transform="rotate(-90 80 80)" />}
      {total > 0 && <circle cx="80" cy="80" r="60" fill="none" stroke="var(--red-600)" strokeWidth="22" strokeDasharray={`${circ - freshLen} ${circ}`} strokeDashoffset={-freshLen} transform="rotate(-90 80 80)" />}
      <text x="80" y="80" textAnchor="middle" className="dd-donut-total">{total}</text>
      <text x="80" y="100" textAnchor="middle" className="dd-donut-label">combined</text>
    </svg>
  )
}

function Calendar({ now }) {
  const d = new Date(now), year = d.getFullYear(), month = d.getMonth(), today = d.getDate()
  const first = new Date(year, month, 1).getDay(), count = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)]
  return (
    <section className="dd-card dd-calendar" aria-label="Calendar">
      <div className="dd-card-head"><h2>Calendar</h2><span className="dd-month">{d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span></div>
      <div className="dd-cal-grid">
        {WEEKDAYS.map((w, i) => <span key={'w' + i} className="dd-cal-wd">{w}</span>)}
        {cells.map((n, i) => <span key={i} className={n === today ? 'dd-cal-day is-today' : 'dd-cal-day'} aria-current={n === today ? 'date' : undefined}>{n ?? ''}</span>)}
      </div>
    </section>
  )
}

export default function DoctorDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const stats = useDoctorResource('doctor/dashboard')
  const schedule = useDoctorResource('doctor/schedule?pageSize=4')
  const patients = useDoctorResource('doctor/patients?page=1&pageSize=25')
  const [period, setPeriod] = useState('total')
  const [picked, setPicked] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const forms = useMemo(() => {
    const items = patients.data?.items ?? []
    const pct = (n) => (items.length ? Math.round((n / items.length) * 100) : 0)
    return {
      count: items.length,
      bars: [
        ['Health questionnaire', pct(items.filter(p => p.healthSubmitted).length), 'is-navy'],
        ['Fitness questionnaire', pct(items.filter(p => p.fitnessSubmitted).length), 'is-blue'],
        ['Both completed', pct(items.filter(p => p.healthSubmitted && p.fitnessSubmitted).length), 'is-red'],
      ],
      missing: items.filter(p => !p.healthSubmitted || !p.fitnessSubmitted).length,
    }
  }, [patients.data])

  if (!stats.data) return <LoadState error={stats.error} retry={stats.refresh} />
  const data = stats.data
  const visits = schedule.data?.items ?? []
  const selected = visits[Math.min(picked, Math.max(visits.length - 1, 0))]
  const checkedInToday = data.today.checkIns
  const p = data[period]

  async function checkIn(v) {
    setBusy(true); setProblem('')
    try {
      const result = await portalRequest('doctor/appointments/' + v.id + '/check-in', { method: 'POST' })
      navigate(viewHref('doctor-details', { patient: result.userId ?? v.userId, appointment: v.id, ...(result.encounterId ? { encounter: result.encounterId } : {}) }))
    } catch (e) { setProblem(e.message) } finally { setBusy(false) }
  }

  const todo = [
    { count: visits.filter(v => !v.questionnairesComplete).length, label: "Today's patients with forms pending", to: viewHref('doctor-patients'), urgent: false },
    { count: forms.missing, label: 'Patients missing a questionnaire', to: viewHref('doctor-patients'), urgent: false },
    { count: schedule.data?.noShowTotal ?? 0, label: 'No-shows in the last 7 days', to: viewHref('doctor-patients'), urgent: true },
  ]

  return (
    <section className="portal-screen dd">
      <div className="dd-top">
        <div>
          <h1>{greeting(data.now)}, Dr. {user?.lastName || user?.firstName || ''}</h1>
          <p className="dd-date">{new Date(data.now).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · Clinic time, Central</p>
        </div>
        <Link className="btn-primary" to={viewHref('doctor-patients')}>Patient list<ArrowRight size={20} aria-hidden="true" /></Link>
      </div>
      {problem && <Notice error>{problem}</Notice>}

      <div className="dd-stats">
        <div className="dd-card dd-stat"><span className="dd-icon is-navy"><UsersRound size={26} aria-hidden="true" /></span><div><span className="dd-stat-label">Total patients</span><strong>{data.total.signups + data.total.returningPatients}</strong><small>Sign-ups + returning patients</small></div></div>
        <div className="dd-card dd-stat"><span className="dd-icon is-red"><CalendarDays size={26} aria-hidden="true" /></span><div><span className="dd-stat-label">Today's appointments</span><strong>{schedule.data?.total ?? data.today.bookedAppointments}</strong><small>{data.week.bookedAppointments} booked this week</small></div></div>
        <div className="dd-card dd-stat"><span className="dd-icon is-blue"><ClipboardCheck size={26} aria-hidden="true" /></span><div><span className="dd-stat-label">Checked in today</span><strong>{checkedInToday}</strong><small>{data.week.checkIns} this week</small></div></div>
      </div>

      <div className="dd-row dd-middle">
        <section className="dd-card dd-summary" aria-label="Patients summary">
          <div className="dd-card-head">
            <h2>Patients</h2>
            <div className="dd-seg" role="group" aria-label="Time period">
              {PERIODS.map(([key, label]) => <button type="button" key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
            </div>
          </div>
          <div className="dd-donut-box"><Donut fresh={p.signups} returning={p.returningPatients} /></div>
          <div className="dd-legend"><span><i className="is-navy" />New Patients {p.signups}</span><span><i className="is-red" /> Follow-Up Patients {p.returningPatients}</span></div>
          
        </section>

        <section className="dd-card dd-today" aria-label="Today's appointments">
          <div className="dd-card-head"><h2>Today's appointments</h2><Link to={viewHref('doctor-patients')}>See all</Link></div>
          {!schedule.data
            ? <p className="dd-empty">{schedule.error || 'Loading…'}</p>
            : visits.length === 0
              ? <p className="dd-empty">No visits booked today.</p>
              : <ul className="dd-visits">{visits.map((v, i) => {
                  const inNow = Boolean(v.checkedInAtUtc)
                  return <li key={v.id}><button type="button" className={'dd-visit' + (selected?.id === v.id ? ' is-picked' : '')} aria-pressed={selected?.id === v.id} onClick={() => setPicked(i)}>
                    <span className="dd-avatar">{initials(v)}</span>
                    <span className="dd-visit-text"><strong>{v.firstName} {v.lastName}</strong><small>{visitText(v) || 'Appointment'}</small></span>
                    <span className={'dd-time' + (inNow ? ' is-in' : i === 0 ? ' is-next' : '')}>{inNow ? 'Checked in' : to12h(v.time)}</span>
                  </button></li>
                })}</ul>}
        </section>

        <section className="dd-card dd-detail" aria-label="Patient details">
          <h2>Patient details</h2>
          {!selected ? <p className="dd-empty">Choose a visit to see the patient.</p> : <>
            <div className="dd-person"><span className="dd-avatar is-big">{initials(selected)}</span><div><strong>{selected.firstName} {selected.lastName}</strong><small>{visitText(selected) || 'Appointment'} · {to12h(selected.time)}</small></div></div>
            <div className="dd-facts">
              <div><span>Age</span><strong>{selected.age ?? '—'}</strong></div>
              <div><span>Visit</span><strong>{selected.visitType === 'NewPatient' ? 'New' : 'Follow-up'}</strong></div>
              <div><span>Status</span><strong>{selected.checkedInAtUtc ? 'In clinic' : 'Booked'}</strong></div>
            </div>
            <div className="dd-tags">
              <span className={selected.healthSubmitted ? 'dd-tag' : 'dd-tag is-missing'}>{selected.healthSubmitted ? '✓ Health' : '! Health missing'}</span>
              <span className={selected.fitnessSubmitted ? 'dd-tag' : 'dd-tag is-missing'}>{selected.fitnessSubmitted ? '✓ Fitness' : '! Fitness missing'}</span>
            </div>
            {selected.checkInBlockedReason && !selected.checkedInAtUtc && <p className="dd-reason">{selected.checkInBlockedReason}</p>}
            <div className="dd-actions">
              {!selected.checkedInAtUtc && <button type="button" className="btn-navy" disabled={busy || !selected.canCheckIn} onClick={() => checkIn(selected)}><Check size={18} aria-hidden="true" />{busy ? 'Checking in…' : 'Check in'}</button>}
              {selected.userId && <Link className={selected.checkedInAtUtc ? 'btn-navy' : 'btn-outline'} to={chartHref(selected)}>Patient details</Link>}
            </div>
          </>}
        </section>
      </div>

      <div className="dd-row dd-bottom">
        <section className="dd-card dd-forms" aria-label="Forms completed">
          <div className="dd-card-head"><h2>Forms completed</h2><span className="dd-muted">{forms.count} patients</span></div>
          {forms.bars.map(([label, pct, tone]) => <div className="dd-bar" key={label}><span>{label}</span><div className="dd-bar-track"><div className={'dd-bar-fill ' + tone} style={{ width: pct + '%' }} /></div><strong>{pct}%</strong></div>)}
        </section>
        <section className="dd-card dd-todo" aria-label="Needs attention">
          <h2>Needs attention</h2>
          {todo.map(t => <Link key={t.label} to={t.to} className="dd-todo-row"><span className={'dd-badge' + (t.urgent && t.count ? ' is-red' : '')}>{t.count}</span><span>{t.label}</span><ChevronRight size={18} aria-hidden="true" /></Link>)}
        </section>
        <Calendar now={data.now} />
      </div>
    </section>
  )
}
