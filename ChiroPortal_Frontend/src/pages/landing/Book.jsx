import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import ViewportPages from '../../components/ViewportPages'
import { appointmentsApi } from '../../utils/api'
import { useServices } from '../../utils/useApiData'
import { CLINIC } from '../../constants/clinic';
import { usePatientPortal } from '../../context/PatientPortalContext';
import { useClinic } from '../../context/ClinicContext';
import { to12h, isoDate } from '../../utils/formatTime';
import PhoneNumber from '../../components/PhoneNumber';

const VISIT_TYPES = [['NewPatient', 'New patient'], ['FollowUp', 'Follow-up visit']]

export default function Book() {
  const [params] = useSearchParams()
  const { hours, apiOnline } = useClinic()
  const { data: patientData, refresh: refreshPatient } = usePatientPortal()
  const { data: services } = useServices()

  const [visitType, setVisitType] = useState(params.get('type') === 'FollowUp' ? 'FollowUp' : 'NewPatient')
  const [serviceId, setServiceId] = useState(params.get('service') ?? '')
  const [dayIndex, setDayIndex] = useState(0)
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(true)
  const [time, setTime] = useState(null)
  // Profile data arrives asynchronously on a direct visit or page refresh.
  // Derive untouched fields from it on every render; preserve anything the patient edits.
  const [contactEdits, setContactEdits] = useState({})
  const form = {
    fullName: contactEdits.fullName ?? [patientData?.user.firstName, patientData?.user.lastName].filter(Boolean).join(' '),
    phone: contactEdits.phone ?? patientData?.profile.phone ?? '',
    email: contactEdits.email ?? patientData?.user.email ?? '',
  }
  const editContact = (field, value) => setContactEdits(previous => ({ ...previous, [field]: value }))
  const [status, setStatus] = useState({ state: 'idle', message: '' }) // idle | sending | done | error
  const [booked, setBooked] = useState(null)
  const [step, setStep] = useState(0)
  const [slotsError, setSlotsError] = useState(false)

  // Next 6 days the clinic is open
  const days = useMemo(() => {
    const out = []
    const d = new Date()
    for (let i = 1; out.length < 6 && i < 30; i++) {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)
      const name = day.toLocaleDateString('en-US', { weekday: 'long' })
      const row = hours.find((h) => h.day === name)
      if (row?.open) out.push({ date: day, row })
    }
    return out
  }, [hours])

  const selectedDay = days[dayIndex]

  // Text key for the selected date, e.g. "2026-10-12" (undefined until hours load)
  const dateKey = selectedDay ? isoDate(selectedDay.date) : undefined

  const selectDay = (i) => {
    if (i === dayIndex) return
    setDayIndex(i)
    setTime(null)
    setSlotsLoading(true)
  }

  // Load the time slots whenever the selected date changes
  useEffect(() => {
    if (!dateKey) return
    let alive = true
    appointmentsApi.getSlots(dateKey)
      .then((list) => { if (alive) { setSlots(list); setSlotsError(false) } })
      .catch(() => { if (alive) { setSlots([]); setSlotsError(true) } })
      .finally(() => { if (alive) setSlotsLoading(false) })
    return () => { alive = false }
  }, [dateKey])

  const validEmail = !form.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
  const validContact = form.fullName.trim() && form.phone.trim() && validEmail
  const canSubmit = time && validContact && apiOnline === true && !slotsLoading && !slotsError && status.state !== 'sending'
  const canContinue = step === 0 || (step === 1 && time && !slotsLoading && !slotsError) || (step === 2 && validContact)

  async function submit(e) {
    e.preventDefault()
    if (step < 3) { if (canContinue) setStep(step + 1); return }
    if (!canSubmit) return
    setStatus({ state: 'sending', message: '' })
    try {
      const result = await appointmentsApi.create({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        date: dateKey,
        time: `${time}:00`,
        visitType,
        serviceId: serviceId ? Number(serviceId) : null,
      })
      setBooked(result)
      await refreshPatient()
      setStatus({ state: 'done', message: '' })
    } catch (err) {
      const message = err.status === 409 ? err.message
        : err.status === 403 ? err.message : err.status === 400 ? 'Please check your name and phone number.'
        : `We couldn’t send your request. Please call ${CLINIC.phone}.`
      setStatus({ state: 'error', message })
    }
  }

  const dateLabel = selectedDay?.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return <section className="compact-page booking-view">
    <div className="page-heading"><p className="eyebrow">Plan your visit</p><h1>Book a visit</h1></div>
    {status.state === 'done' ? <div className="card booking-confirmation" role="status">
      <div className="confirmation-heading"><Check size={32} aria-hidden="true" /><h2>Request sent</h2></div>
      <ViewportPages label="Booking confirmation" items={[
        <p key="visit">{visitType === 'NewPatient' ? 'New patient visit' : 'Follow-up visit'} · {dateLabel} at {to12h(time)}</p>,
        ...(booked?.id ? [<p key="reference">Reference #{booked.id}</p>] : []),
        <p key="confirmation">We’ll call you to confirm.</p>,
        ...(patientData ? [<Link key="my-appointments" className="btn-navy" to="/patient?section=appointments">See my appointments</Link>] : []),
        <button key="another" type="button" className="btn-outline" onClick={() => { setStatus({ state: 'idle', message: '' }); setTime(null); setStep(0) }}>Book another</button>,
      ]} />
    </div> : <form onSubmit={submit} className="card booking-form">
      <div className="booking-progress" aria-live="polite"><span>Step {step + 1} of 4</span><h2>{['Visit details', 'Date & time', 'Your details', 'Review & request'][step]}</h2></div>
      <div className="booking-fields"><ViewportPages key={step} label="Booking details" validateBeforeNext items={[
        ...(step === 0 ? [
          <fieldset key="visit"><legend>Visit type</legend><div className="visit-type-buttons">{VISIT_TYPES.map(([value, label]) => <button type="button" key={value} aria-pressed={visitType === value} disabled={value === 'FollowUp' && patientData && !patientData.eligibility.canBookFollowUp} onClick={() => setVisitType(value)}>{label}</button>)}</div></fieldset>,
          <label key="reason">Reason for visit (optional)<select className="input" value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="">Not sure yet</option>{services.map((service) => <option key={service.id} value={service.id}>{service.title}</option>)}</select></label>,
          <p key="help">Choose a new patient or follow-up visit. Our front desk confirms every request by phone.</p>,
          <PhoneNumber key="call" className="text-link" plainClassName="phone-text">Call {CLINIC.phone} if you need help.</PhoneNumber>,
        ] : []),
        ...(step === 1 ? [
          <label key="date">Date<select className="input" value={dayIndex} disabled={!days.length} onChange={(event) => selectDay(Number(event.target.value))}>{days.length ? days.map((day, index) => <option key={isoDate(day.date)} value={index}>{day.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</option>) : <option value="0">No dates are available</option>}</select></label>,
          <label key="time">Time<select className="input" value={time ?? ''} disabled={slotsLoading || slotsError || !days.length} onChange={(event) => setTime(event.target.value || null)}><option value="">{!days.length ? 'No dates are available' : slotsLoading ? 'Loading times…' : slotsError ? 'Times are unavailable' : 'Choose a time'}</option>{slots.map((slot) => <option key={slot.time} value={slot.time} disabled={!slot.available}>{to12h(slot.time)}{slot.available ? '' : ' — unavailable'}</option>)}</select></label>,
          ...(slotsError ? [<p key="times-error" role="alert">We couldn’t load available times. Please call {CLINIC.phone}.</p>] : []),
          ...(!days.length ? [<p key="no-dates">No dates are available. Please call {CLINIC.phone} to arrange a visit.</p>] : []),
          ...(!slotsLoading && !slotsError && slots.length === 0 ? [<p key="no-times">No times are available. Please choose another date or call.</p>] : []),
        ] : []),
        ...(step === 2 ? [
          <label key="name">Full name *<input className="input" required autoComplete="name" name="fullName" value={form.fullName} onChange={(event) => editContact('fullName', event.target.value)} /></label>,
          <label key="phone">Phone *<input className="input" required type="tel" autoComplete="tel" name="phone" inputMode="tel" value={form.phone} onChange={(event) => editContact('phone', event.target.value.replace(/[^\d-]/g, '').slice(0, 14))} /></label>,
          <label key="email">Email (optional)<input className="input" type="email" autoComplete="email" name="contactEmail" value={form.email} onChange={(event) => editContact('email', event.target.value)} /></label>,
        ] : []),
        ...(step === 3 ? [
          <dl key="visit" className="booking-summary"><div><dt>Visit</dt><dd>{visitType === 'NewPatient' ? 'New patient' : 'Follow-up'} · {services.find((service) => String(service.id) === serviceId)?.title || 'Reason not specified'}</dd></div></dl>,
          <dl key="when" className="booking-summary"><div><dt>When</dt><dd>{dateLabel} · {to12h(time)}</dd></div></dl>,
          <dl key="contact" className="booking-summary"><div><dt>Contact</dt><dd>{form.fullName} · {form.phone}{form.email && ' · ' + form.email}</dd></div></dl>,
          <h3 key="checklist-heading">New patient checklist</h3>,
          <p key="checklist">Bring a photo ID, insurance card, recent X-rays or MRIs (if any), and a list of current medications.</p>,
        ] : []),
        ...(status.state === 'error' ? [<p key="error" role="alert" className="form-error">{status.message}</p>] : []),
        ...(apiOnline === false ? [<p key="offline" role="status">Online booking is unavailable.</p>, <PhoneNumber key="offline-call" className="text-link" plainClassName="phone-text">Call {CLINIC.phone}.</PhoneNumber>] : []),
      ]} /></div>
      <div className="booking-actions">
        <button type="button" className="btn-outline" disabled={step === 0 || status.state === 'sending'} onClick={() => setStep(step - 1)}>Back</button>
        {step < 3
          ? <button type="submit" className="btn-navy" disabled={!canContinue}>Next</button>
          : <button type="submit" className="btn-primary" disabled={!canSubmit}>{status.state === 'sending' ? 'Sending…' : 'Request appointment'}</button>}
      </div>
    </form>}
  </section>
}
