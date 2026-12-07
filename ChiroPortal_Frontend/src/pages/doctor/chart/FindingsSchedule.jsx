import { useEffect, useState } from 'react'
import { chartApi } from '../../../utils/doctorChartApi'
import { acuityBookingUrl } from '../../../utils/acuity'
import { Card, Fields } from './ChartParts'
import { date, number, select, text } from './fields'
import { formatDate, newId } from './chartData'
import { useLocked } from './lock'

export function BookTreatment({ chart, encounterId }) {
  const locked = useLocked(), [bookings, setBookings] = useState(null), [problem, setProblem] = useState('')
  const [loading, setLoading] = useState(true), [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    chartApi.findingsAppointments(encounterId, attempt > 0).then(rows => { if (active) setBookings(rows) })
      .catch(e => { if (active) setProblem(e.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [encounterId, attempt])
  const bookingUrl = acuityBookingUrl({ ...chart.patient, email: chart.imagingContact?.email })
  return <Card title="Book treatment" legend="Choose an available time in the clinic scheduler. Refresh after booking to see the appointment status.">
      <div className="dc-inline">{bookingUrl && !locked && <a href={bookingUrl} className="dc-btn is-navy" target="_blank" rel="noopener noreferrer">Schedule in Acuity</a>}
        <button type="button" className="dc-btn" disabled={loading} onClick={() => { setLoading(true); setProblem(''); setAttempt(n => n + 1) }}>Refresh appointments</button></div>
      {loading && <p role="status">Checking appointments…</p>}
      {problem && <p role="alert" className="dc-error">{problem}</p>}
      {bookings?.map((booking, i) => <div className="rof-row" key={i}><span>{formatDate(booking.date)} · {booking.time.slice(0, 5)} CT · {booking.type}</span><strong>{booking.status}</strong></div>)}
      {bookings?.length === 0 && !loading && <p className="dc-note">No upcoming appointments are on file.</p>}
    </Card>
}

export default function FindingsSchedule({ value, change, chart, encounterId }) {
  const locked = useLocked()
  const [draftDate, setDate] = useState(''), [time, setTime] = useState(''), [type, setType] = useState('Treatment')
  const proposed = value.proposed || []
  return <>
    <Card title="Treatment frequency and re-evaluation">
      <Fields fields={[date('start', 'Treatment start date'), text('frequency', 'Visit frequency', 'e.g. twice per week'),
        number('length', 'Duration', '', { min: 1 }), select('unit', 'Duration unit', ['weeks', 'months']),
        date('review', 'Estimated re-evaluation date'), text('notes', 'Scheduling notes')]} value={value} onChange={change} />
    </Card>
    <Card title="Proposed visits">
      {proposed.map(v => <div key={v.id} className="rof-row"><span>{v.type} · {formatDate(v.date)} {v.time && v.time + ' CT'}</span>
        <button type="button" disabled={locked} className="dc-btn is-small" onClick={() => change({ ...value, proposed: proposed.filter(p => p.id !== v.id) })}>Remove</button></div>)}
      <div className="dc-inline">
        <label className="dc-field">Visit type<select disabled={locked} value={type} onChange={e => setType(e.target.value)}><option>Treatment</option><option>Re-evaluation</option></select></label>
        <label className="dc-field">Proposed date<input type="date" disabled={locked} value={draftDate} onChange={e => setDate(e.target.value)} /></label>
        <label className="dc-field">Time (clinic time)<input type="time" disabled={locked} value={time} onChange={e => setTime(e.target.value)} /></label>
        <button type="button" className="dc-btn" disabled={locked || !draftDate || proposed.some(v => v.date === draftDate && v.time === time && v.type === type)}
          onClick={() => { change({ ...value, proposed: [...proposed, { id: newId(), type, date: draftDate, time }] }); setDate(''); setTime('') }}>Add proposed visit</button>
      </div>
    </Card>
    <BookTreatment chart={chart} encounterId={encounterId} />
  </>
}
