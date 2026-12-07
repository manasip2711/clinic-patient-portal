import { useState } from 'react'
import { Link } from 'react-router-dom'
import { viewHref } from '../../../../constants/navigation'
import { Save } from 'lucide-react'
import { chartApi, forgetReference } from '../../../../utils/doctorChartApi'
import { useDoctorResource } from '../../../../utils/useDoctorResource'
import { BookTreatment } from '../FindingsSchedule'
import RecordsRelease from '../RecordsRelease'
import { HISTORY_RECIPIENTS, REFERRAL_RECIPIENTS } from '../recordsReleaseData'
import VisitBillEditor from '../VisitBillEditor'
import { AddBox, Card, Fields } from '../ChartParts'
import { area, date, number, readOnly, select, text } from '../fields'
import { useLocked } from '../lock'
import { useReference } from '../useReference'
import { scheduleFromPlan, scheduleLines } from '../findingsTiming'
import { agreementTerms, financialLines, paymentLines, matchingPaymentAgreement } from '../findingsEstimate'
import { CARE_STATUS, EVAL_TYPES, REFERRAL_RELEASE, REFERRED_TO, REF_CHOOSE, REF_GROUPS, REF_OTHER, newId, planMath } from '../chartData'

// 7 · Clinical services: A Referrals, B Evaluation dates, C Care, D Scheduling appointments, E Payments.

/* ---------- 7A Referrals ---------- */
const DETAIL_FIELDS = [text('name', 'Doctor name'), text('organization', 'Organization'), text('specialty', 'Specialty'), text('phone', 'Phone'), text('fax', 'Fax'), text('address', 'Address', '', { full: true })]
const REFERRAL_AFTER = [date('referralDate', 'Referral date'), select('status', 'Referral status', ['', 'Planned', 'Sent', 'Reply received', 'Completed']), date('followUpDate', 'Follow-up date'), area('reason', 'Reason for referral'), select('release', 'Medical records release', REFERRAL_RELEASE), date('dateSent', 'Date sent'), text('reply', 'Reply received')]
const doctorLabel = doctor => doctor.name + (doctor.organization ? ' · ' + doctor.organization : '')

export function Referrals({ data, setData, chart, ctx }) {
  const [reloadKey, setReloadKey] = useState(0)
  const { data: doctors, error } = useReference('referralDoctors', reloadKey)
  const { additionalReferrals = [], recordsRelease, recordsReleaseArchive, ...primary } = data
  const rows = [primary, ...additionalReferrals]
  function updateRows(next) {
    const [first = {}, ...additional] = next
    setData({ ...first, additionalReferrals: additional, recordsRelease, recordsReleaseArchive })
  }
  const history = ctx.sectionData('1'), release = history.recordsRelease
  const previousDraft = ctx.savedSection('1')?.encounterId === ctx.encounterId &&
    REFERRAL_RECIPIENTS.includes(release?.recipientType) && !HISTORY_RECIPIENTS.includes(release.recipientType) &&
    !release.signature && !release.portalReportId
      ? release : undefined
  return <>
    {history.addRecordsRelease && <Card title="Medical records release · from Past medical history" badge={release?.signature?.signedAtUtc ? 'Signed' : 'Draft'}>
      <p className="dc-note">{release?.recipient?.name ? 'Request to ' + release.recipient.name + '. ' : ''}Fax status: {release?.faxStatus || 'Draft'}{release?.faxDate ? ' · ' + release.faxDate : ''}. Fax is recorded manually.</p>
      <div className="dc-inline"><Link className="dc-btn" to={viewHref('doctor-details', { patient: chart.patient.userId, encounter: ctx.encounterId, section: '1' })}>Open release · view, print or update</Link></div>
    </Card>}
    {error && <p className="dc-error" role="alert">{error}</p>}
    {rows.map((row, index) => <ReferralEntry key={row.uid || 'first'} data={row} doctors={doctors} index={index}
      setData={next => updateRows(rows.map((entry, i) => i === index ? next : entry))}
      remove={rows.length > 1 ? () => updateRows(rows.filter((_, i) => i !== index)) : null}
      refresh={() => { forgetReference('referralDoctors'); setReloadKey(key => key + 1) }} />)}
    <AddBox title="Another referral" text="Add another provider for this visit." label="Add referral"
      onAdd={() => updateRows([...rows, { uid: newId() }])} />
    <RecordsRelease chart={chart} data={{ ...data, recordsRelease: recordsRelease ?? previousDraft }} setData={setData} recipientTypes={REFERRAL_RECIPIENTS} />
  </>
}

function ReferralEntry({ data, setData, doctors, index, remove, refresh }) {
  const [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [problem, setProblem] = useState('')
  const locked = useLocked()
  const group = data.group ?? REF_GROUPS[0], chosen = data.doctor ?? ''
  const list = (doctors ?? []).filter(doctor => group === REF_GROUPS[0] || doctor.group === group)
  const details = data.details ?? {}
  function choose(label) {
    const doctor = list.find(item => doctorLabel(item) === label)
    setMessage('')
    setData({ ...data, group, doctor: label === REF_CHOOSE ? '' : label, details: doctor ? { name: doctor.name, organization: doctor.organization, specialty: doctor.specialty, phone: doctor.phone, fax: doctor.fax, address: doctor.address } : {} })
  }
  async function saveToList() {
    setSaving(true); setProblem(''); setMessage('')
    try {
      await chartApi.saveReferralDoctor({ ...details, group })
      refresh()
      setMessage('Saved to the referral list.')
    } catch (failure) { setProblem(failure.message) } finally { setSaving(false) }
  }
  return <Card title={'Referral ' + (index + 1)} action={remove ? { label: 'Remove referral', onClick: remove } : undefined}
    legend="Choose a provider or select Other to enter a new one.">
    <div className="dc-stack">
      <div className="dc-fields">
        <label className="dc-field">Referred to<select disabled={locked} value={data.referredTo ?? 'Specialist'} onChange={event => setData({ ...data, referredTo: event.target.value })}>{REFERRED_TO.map(option => <option key={option}>{option}</option>)}</select></label>
        <label className="dc-field">Specialty<select disabled={locked} value={group} onChange={event => setData({ ...data, group: event.target.value, doctor: '', details: {} })}>{REF_GROUPS.map(option => <option key={option}>{option}</option>)}</select></label>
        <label className="dc-field is-full">Referral doctor ({doctors ? list.length + ' in this list' : 'loading…'})
          <select disabled={locked} value={chosen || REF_CHOOSE} onChange={event => choose(event.target.value)}>
            <option>{REF_CHOOSE}</option>
            {chosen && chosen !== REF_OTHER && !list.some(doctor => doctorLabel(doctor) === chosen) && <option>{chosen}</option>}
            {list.map((doctor, index) => <option key={index}>{doctorLabel(doctor)}</option>)}
            <option>{REF_OTHER}</option>
          </select>
        </label>
      </div>
      {chosen && <>
        <Fields fields={DETAIL_FIELDS} value={details} onChange={next => setData({ ...data, details: next })} />
        <div className="dc-inline">
          <button type="button" className="dc-btn" disabled={locked || saving || !details.name?.trim()} onClick={saveToList}><Save size={18} aria-hidden="true" />{saving ? 'Saving…' : chosen === REF_OTHER ? 'Add this doctor to the referral list' : 'Save my changes to the referral list'}</button>
          {message && <span className="dc-pill is-patient" role="status">{message}</span>}
          {problem && <span className="dc-pill is-new" role="alert">{problem}</span>}
        </div>
      </>}
      <Fields fields={REFERRAL_AFTER} value={data} onChange={setData} />
    </div>
  </Card>
}

/* ---------- 7B Evaluation dates ---------- */
const EVAL_FIELDS = [select('type', 'Type of examination', EVAL_TYPES), date('date', 'Evaluation date'), select('status', 'Evaluation status', ['', 'Planned', 'Completed', 'Rescheduled']), area('note', 'Notes', 'What to check or bring, results, follow-up…')]

export function EvaluationDates({ data, setData, ctx }) {
  const dates = data.dates ?? []
  const review = ctx.savedSection('6')?.data.schedule?.review || scheduleFromPlan(ctx.savedSection('5')?.data || {}).review
  const locked = useLocked()
  const save = list => setData({ ...data, dates: list })
  return <>
    {review && <Card title="Planned re-evaluation"><p>Review date from the care plan: <strong>{review}</strong></p>
      <button type="button" className="dc-btn" disabled={locked || dates.some(row => row.date === review && row.type === 'Re-examination')}
        onClick={() => save([...dates, { uid: newId(), type: 'Re-examination', date: review, status: 'Planned' }])}>Use this review date</button></Card>}
    {dates.length === 0 && <Card><p className="dc-empty">No evaluation dates have been saved for this visit.</p></Card>}
    {dates.map((item, index) => <Card key={item.uid} title={'Examination date ' + (index + 1) + ' · ' + (item.type ?? EVAL_TYPES[0])} badge="Added by doctor" tone="new"
      action={{ label: 'Remove', onClick: () => save(dates.filter(other => other.uid !== item.uid)) }}>
      <Fields fields={EVAL_FIELDS} value={item} onChange={next => save(dates.map(other => other.uid === item.uid ? next : other))} />
    </Card>)}
    <AddBox title="Add an examination date" label="Add examination date"
      text="Need another check-up? Each click adds an examination date with its own type, date and notes."
      note="Evaluation dates are the check-ups after care starts, not the visits themselves. Patients update their fitness exam each quarter and reassess the Personal Wellness Plan on the goals met."
      onAdd={() => save([...dates, { uid: newId(), type: EVAL_TYPES[0], date: '', note: '' }])} />
  </>
}

/* ---------- 7C Care ---------- */
export function Care({ data, setData, ctx }) {
  const plan = ctx.savedSection('5')?.data || {}
  const timing = scheduleFromPlan(plan)
  const planned = plan.times && plan.len ? planMath(plan).visitsPlanned : null
  return <Card title="Care progress">
    <Fields fields={[readOnly('Stage of care', plan.stage || plan.legacyPlan?.stage || 'Not recorded'),
      readOnly('Visit frequency', timing.frequency || 'Not recorded'), readOnly('Next review', timing.review || 'Not recorded'),
      ...(planned ? [readOnly('Visits planned', planned)] : []),
      number('visitsDone', 'Visits completed'), select('status', 'Care status', ['', ...CARE_STATUS]),
      date('reviewedOn', 'Care reviewed on'), area('notes', 'Care notes'), area('nextStep', 'Next step in care')]} value={data} onChange={setData} />
  </Card>
}

/* 6A owns the agreed terms. Clinical services records the follow-through for this visit. */
export function Scheduling({ data, setData, ctx, chart }) {
  const schedule = { ...scheduleFromPlan(ctx.savedSection('5')?.data || {}), ...ctx.savedSection('6')?.data.schedule }
  const lines = scheduleLines(schedule)
  return <><Card title="Treatment scheduling">
    {lines.length ? <ul>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul> : <p className="dc-note">No treatment schedule has been saved in 6A.</p>}
    <button type="button" className="dc-btn" onClick={() => ctx.openFindings('schedule')}>Open 6A scheduling and appointments</button>
    <Fields fields={[select('status', 'Scheduling follow-up', ['', 'Contact needed', 'Awaiting confirmation', 'Reviewed with patient']),
      date('followUpDate', 'Scheduling follow-up date'), area('notes', 'Scheduling follow-up notes')]} value={data} onChange={setData} />
  </Card><BookTreatment chart={chart} encounterId={ctx.encounterId} /></>
}

export function Payments({ data, setData, ctx }) {
  const finance = ctx.savedSection('6')?.data.finance || {}
  const released = useDoctorResource('doctor/visits/' + ctx.encounterId + '/report-of-findings/payment-agreement')
  const current = matchingPaymentAgreement(finance, released.data?.agreement)
  const payment = current?.lines || paymentLines(finance)
  const signed = current ? current.acceptance : finance.paymentSignature
  const signedTerms = signed ? payment : !current && finance.hardship && finance.hardshipSignature ? payment.slice(0, 2) : []
  const lines = [...financialLines(finance), ...payment]
  return <><VisitBillEditor data={data} setData={setData} ctx={ctx} signedTerms={signedTerms} termsLoading={Boolean(agreementTerms(finance)) && !released.loaded} /><Card title="Payment arrangements">
    {released.error && <p className="dc-note" role="alert">Could not load the shared agreement. <button type="button" className="dc-btn is-small" onClick={released.refresh}>Retry</button></p>}
    {lines.length ? <details className="rof-source"><summary>Saved financial RoF</summary>{lines.map((line, i) => <p key={i}>{line}</p>)}</details>
      : <p className="dc-note">No financial arrangement has been saved in 6A.</p>}
    <button type="button" className="dc-btn" onClick={() => ctx.openFindings('finance')}>Open 6A financial arrangements</button>
    <Fields fields={[select('processorStatus', 'External payment setup', ['', 'Not requested', 'Pending setup', 'Set up with processor']),
      date('setupDate', 'Setup or review date'), area('notes', 'Payment follow-up notes', 'Record follow-up only. Keep card details in the payment processor.')]} value={data} onChange={setData} />
  </Card></>
}
