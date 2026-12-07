import { useMinuteAutosave } from './useMinuteAutosave'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, History as HistoryIcon, Lock, PenLine, X } from 'lucide-react'
import { chartApi } from '../../../utils/doctorChartApi'
import { viewHref } from '../../../constants/navigation'
import { Modal, Pill } from './ChartParts'
import { signedTimestamp } from '../../../utils/sharedSignupConsent'
import { VISIT_PLAN } from './visitPlan'
import { stageSchedule } from './treatmentCourse'
import { freshDailySoap } from './dailySoap'
import DailySoapFields from './DailySoapFields'
import SoapWording from './SoapWording'
import ReportViewer from '../../../components/portal/ReportViewer'
import { PROCEDURES, STAGES, formatDate, planMath } from './chartData'

// 8 · SOAP note. One note per visit. The draft is filled in from the chart (no AI, no transcript); the doctor edits and signs.
// A signed note can be opened again with "Edit SOAP note"; signing again keeps the first signature time.

const PARTS = [
  ['S', 'subjective', 'Subjective', 'Patient-reported symptoms and response to care', 'Check-in and consultation'],
  ['O', 'objective', 'Objective', 'Record what you observed during this visit', 'Examination and imaging'],
  ['A', 'assessment', 'Assessment', 'Diagnosis and procedures performed today', 'Diagnosis and treatment plan'],
  ['P', 'plan', 'Plan', 'Care instructions and follow-up', 'Treatment plan and scheduling'],
]
function currentData(ctx, code) {
  const section = ctx.savedSection(code)
  return section?.encounterId === ctx.encounterId ? section.data : {}
}

function plannedVisitsLeft(course, visitNumber) {
  if (!Number.isInteger(visitNumber) || !Number.isInteger(Number(course?.startVisit)) || Number(course?.startVisit) < 1 ||
      !course?.stages?.length || !course.stages.every(stage => Number.isInteger(Number(stage.visits)) && Number(stage.visits) > 0)) return null
  const last = stageSchedule(course).at(-1).last
  return visitNumber >= Number(course.startVisit) ? Math.max(0, last - visitNumber) : null
}

function draftFromChart(chart, ctx) {
  const planData = currentData(ctx, '5')
  const diagnoses = currentData(ctx, '4').diagnoses || []
  const assessment = diagnoses.filter(row => row.code).map(row => [row.code, row.description].filter(Boolean).join(' – ')).join('\n')
  const nextSteps = [planData.progression, planData.homeCare, planData.frequency,
    planData.nextReview && 'Next review ' + formatDate(planData.nextReview)].filter(Boolean).join('\n')
  const visit = chart.visit.visitNumber
  let plan = { format: VISIT_PLAN, visit }
  const remaining = plannedVisitsLeft(planData.course, visit)
  if (remaining != null) plan.remaining = remaining
  if (Object.keys(planData).length && planData.format !== VISIT_PLAN) {
    const schedule = planData.times && planData.per && planData.len && planData.unit ? planMath(planData) : null
    plan = { visit, stage: planData.stage || '', times: planData.times || '', per: planData.per || '',
      len: planData.len || '', unit: planData.unit || '', start: planData.start || '', end: schedule?.endDate || '',
      total: planData.visitsPlanned || schedule?.visitsPlanned || '', next: planData.nextReview || '', confirmed: false }
  }
  return { text: { subjective: '', objective: '', assessment, plan: nextSteps }, extras: { pain: '', treatments: {}, plan } }
}

function planChips(plan) {
  return [['Stage of care', plan.stage], ['Frequency', plan.times && plan.per && plan.times + ' x per ' + plan.per],
    ['Duration', plan.len && plan.unit && plan.len + ' ' + plan.unit], ['Visits', [plan.visit, plan.total].filter(Boolean).join(' of ')],
    ['Plan start', plan.start && formatDate(plan.start)], ['Plan end', plan.end && formatDate(plan.end)],
    ['Next examination', plan.next && formatDate(plan.next)]].filter(([, value]) => value)
}

function VisitSummary({ visit, plan, course }) {
  const hasLegacyCount = plan?.format !== VISIT_PLAN && Number(plan?.total) > 0 && Number(plan?.visit) > 0
  const left = plan?.remaining ?? plannedVisitsLeft(course, visit.visitNumber) ??
    (hasLegacyCount ? Math.max(0, Number(plan.total) - Number(plan.visit)) : null)
  const facts = [['Date of service', formatDate(visit.examDate)],
    ['Check-in', visit.checkedInAtUtc && signedTimestamp(visit.checkedInAtUtc)],
    ['Visit end', visit.completedAtUtc ? signedTimestamp(visit.completedAtUtc) : 'Visit in progress'],
    ['Visit number', visit.visitNumber], ['Planned visits after today', left]]
  return <section className="dc-card" aria-label="Visit details"><dl className="dc-ws-facts">
    {facts.filter(([, value]) => value != null).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl></section>
}

function NoteText({ note }) {
  const extras = note.extras ?? {}, plan = extras.plan ?? {}
  const given = PROCEDURES.filter(name => extras.treatments?.[name])
  const extra = {
    O: ['Pain today:', extras.pain !== '' && extras.pain != null ? extras.pain + ' / 10' : ''],
    A: ['Treatment given:', given.join(', ')],
    P: ['Plan details:', plan.format !== VISIT_PLAN && [...planChips(plan).map(chip => chip.join(' ')),
      plan.confirmed && 'Confirmed with the patient'].filter(Boolean).join(' · ')],
  }
  return <>
    <DailySoapFields part="S" daily={extras.daily}/>
    {PARTS.map(([letter, key, title]) => <div className="dc-soap-read" key={letter}>
      <span aria-hidden="true">{letter}</span>
      <div><h3>{title}</h3><p>{(note[key] || '').trim() || '—'}</p>
        {extra[letter]?.[1] && <p className="dc-soap-extra"><b>{extra[letter][0]}</b> {extra[letter][1]}</p>}
        {letter !== 'S' && <DailySoapFields part={letter} daily={extras.daily}/>}</div>
    </div>)}
  </>
}

function SignedNote({ note, title, onEdit, onReport, busy }) {
  return <section className="dc-card is-signed">
    <div className="dc-card-head">
      <div><h2>{title}</h2><p className="dc-signed-line">Signed · {signedTimestamp(note.signedAtUtc)}{note.resignedAtUtc ? ' · edited and re-signed ' + signedTimestamp(note.resignedAtUtc) : ''}</p></div>
      <span className="dc-card-tools"><Pill tone="patient"><Lock size={14} aria-hidden="true" /> Signed</Pill>{onReport && <button type="button" className="dc-btn is-navy" disabled={busy} onClick={() => onReport(note)}>View signed report</button>}{onEdit && <button type="button" className="dc-btn" disabled={busy} onClick={onEdit}><PenLine size={16} aria-hidden="true" />Edit SOAP note</button>}</span>
    </div>
    <NoteText note={note}/>
  </section>
}

function Editor({ chart, encounterId, ctx, note, previous, patientStatement, onChanged }) {
  const editing = Boolean(note?.signedAtUtc)
  // What the chart suggests. A new note starts from it; a saved note only borrows what it does not have yet.
  const [base] = useState(() => draftFromChart(chart, ctx))
  const [fromChart] = useState(() => freshDailySoap(chart, ctx, previous[0]))
  const [text, setText] = useState(() => note ? { subjective: note.subjective, objective: note.objective, assessment: note.assessment, plan: note.plan } : base.text)
  const [extras, setExtras] = useState(() => ({
    ...base.extras, ...note?.extras,
    daily: note?.extras?.daily ?? (note ? { complaints: [], services: [] } : {
      ...fromChart, patientStatement,
    }),
  }))
  const [version, setVersion] = useState(note?.version ?? null), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [saved, setSaved] = useState(() => note?.updatedAtUtc ? signedTimestamp(note.updatedAtUtc) : '')
  const [persisted, setPersisted] = useState(() => ({ text, extras }))
  const [portalText, setPortalText] = useState(patientStatement)
  const [portalStatus, setPortalStatus] = useState('')
  const [checkingPortal, setCheckingPortal] = useState(false)
  const dirty = text !== persisted.text || extras !== persisted.extras
  useMinuteAutosave(dirty, () => { if (!busy) save(false) })
  const plan = extras.plan
  const setPlan = (key, value) => setExtras({ ...extras, plan: { ...plan, [key]: value } })
  const dailyFields = letter => <DailySoapFields part={letter} daily={extras.daily}
    onChange={daily => setExtras(current => ({ ...current, daily }))}
    currentPatientStatement={portalText} currentServices={fromChart.services} canRefresh={ctx.savedSection('5')?.encounterId === encounterId}
    checkPatientStatement={checkPatientStatement} checkingPortal={checkingPortal} portalStatus={portalStatus}/>

  async function checkPatientStatement() {
    setCheckingPortal(true)
    setPortalStatus('')
    try {
      const response = await chartApi.soap(encounterId)
      const latest = response.patientStatement || ''
      setPortalText(latest)
      setPortalStatus(latest === (extras.daily.patientStatement || '') ? 'The note matches the current portal entry.' : 'The patient’s portal entry has changed.')
    } catch (error) {
      setPortalStatus(error.message || 'The portal entry could not be checked.')
    } finally {
      setCheckingPortal(false)
    }
  }

  async function save(sign) {
    setBusy(true); setProblem('')
    try {
      if (extras.daily.complaints.some(c => !c.name?.trim())) throw new Error('Enter a name for each complaint or remove the empty row.')
      const result = await chartApi.saveSoap(encounterId, { ...text, extras, sign, version })
      setPersisted({ text, extras })
      setVersion(result.version); setSaved(signedTimestamp(result.updatedAtUtc))
      if (sign) await onChanged(result.version)
      return true
    } catch (error) { setProblem(error.message); return false } finally { setBusy(false) }
  }
  async function cancel() {
    setBusy(true); setProblem('')
    try { await chartApi.cancelSoapEdit(encounterId, version); await onChanged() } catch (error) { setProblem(error.message); setBusy(false) }
  }

  return <>
    {editing && <div className="dc-soap-banner">
      <span><strong>Editing the signed SOAP note</strong><small>Change any box, then sign again. The note keeps its first signature time and shows when it was edited.</small></span>
      <button type="button" className="dc-btn" disabled={busy} onClick={cancel}>Cancel</button>
    </div>}
    <fieldset className="soap-editor-fields" disabled={busy}>
    <section className="dc-card" aria-label="Chief complaints">{dailyFields('S')}</section>
    {PARTS.map(([letter, key, title, hint, source]) => <section className="dc-card" key={letter}>
      <div className="dc-card-head">
        <div className="dc-soap-title"><span aria-hidden="true">{letter}</span><div><h2>{title}</h2><small>{hint}</small></div></div>
        <Pill tone="patient">{source}</Pill>
      </div>
      {letter === 'O' && (!extras.daily.complaints.length || extras.pain !== '' && extras.pain != null) && <div className="dc-soap-pain">
        <label>Pain today, 0–10<input type="number" min="0" max="10" value={extras.pain} onChange={event => setExtras({ ...extras, pain: event.target.value })} /></label>
        <small>Asked at every visit</small>
      </div>}
      <label className="dc-soap-text"><span className="sr-only">{title}</span><textarea rows={5} maxLength={16000} value={text[key]} onChange={event => setText({ ...text, [key]: event.target.value })} /></label>
      {letter !== 'A' && <SoapWording part={letter} narrative={text[key] || ''} onApply={wording => setText(current => ({
        ...current, [key]: [current[key]?.trimEnd(), wording].filter(Boolean).join('\n'),
      }))}/>}
      {letter !== 'S' && dailyFields(letter)}
      {letter === 'A' && base.extras.plan.format === VISIT_PLAN && <div className="dc-inline">
        <button type="button" className="dc-btn" disabled={busy} onClick={async () => { if (await save(false)) ctx.go('5') }}>Save draft and open treatment plan</button>
        {base.text.assessment && text.assessment !== base.text.assessment && <button type="button" className="dc-btn" disabled={busy} onClick={() => {
          if (!text.assessment.trim() || window.confirm('Replace the assessment text with the current diagnoses?')) {
            setText(current => ({ ...current, assessment: base.text.assessment }))
          }
        }}>Use current diagnoses</button>}
      </div>}
      {letter === 'A' && plan.format !== VISIT_PLAN && <div className="dc-stack">
        <span className="dc-inline-label">Treatment today · options from the treatment plan</span>
        <div className="dc-toggles">{PROCEDURES.map(name => <label key={name} className={'dc-toggle' + (extras.treatments[name] ? ' is-on' : '')}><input type="checkbox" checked={Boolean(extras.treatments[name])} onChange={() => setExtras({ ...extras, treatments: { ...extras.treatments, [name]: !extras.treatments[name] } })} />{name}</label>)}</div>
      </div>}
      {letter === 'P' && plan.format !== VISIT_PLAN && <div className="dc-soap-plan">
        <span className="dc-inline-label">Plan details · edit and confirm with the patient</span>
        <div className="dc-fields">
          <label className="dc-field">Stage of care<select value={plan.stage} onChange={event => setPlan('stage', event.target.value)}>{STAGES.map(option => <option key={option}>{option}</option>)}</select></label>
          <div className="dc-field"><span>Frequency</span><span className="dc-pair"><input type="number" min="1" aria-label="Frequency, how many times" value={plan.times ?? ''} onChange={event => setPlan('times', event.target.value)} /><select aria-label="Frequency, per" value={plan.per} onChange={event => setPlan('per', event.target.value)}><option value="day">× per day</option><option value="week">× per week</option><option value="month">× per month</option></select></span></div>
          <div className="dc-field"><span>Duration</span><span className="dc-pair"><input type="number" min="1" aria-label="Duration" value={plan.len ?? ''} onChange={event => setPlan('len', event.target.value)} /><select aria-label="Duration unit" value={plan.unit} onChange={event => setPlan('unit', event.target.value)}><option value="weeks">weeks</option><option value="months">months</option></select></span></div>
          <div className="dc-field"><span>Visits</span><span className="dc-pair"><input type="number" min="1" aria-label="This visit number" value={plan.visit ?? ''} onChange={event => setPlan('visit', event.target.value)} /><span>of</span><input type="number" min="1" aria-label="Visits planned" value={plan.total ?? ''} onChange={event => setPlan('total', event.target.value)} /></span></div>
          <label className="dc-field">Plan start<input type="date" value={plan.start ?? ''} onChange={event => setPlan('start', event.target.value)} /></label>
          <label className="dc-field">Plan end<input type="date" value={plan.end ?? ''} onChange={event => setPlan('end', event.target.value)} /></label>
          <label className="dc-field">Next examination<input type="date" value={plan.next ?? ''} onChange={event => setPlan('next', event.target.value)} /></label>
        </div>
        <label className="dc-toggle is-inline"><input type="checkbox" checked={Boolean(plan.confirmed)} onChange={() => setPlan('confirmed', !plan.confirmed)} />Confirmed with the patient</label>
      </div>}
    </section>)}
    </fieldset>
    {problem && <p className="dc-error" role="alert">{problem}</p>}
    <div className="dc-footer">
      <span className="dc-footer-note" role="status">{[busy ? 'Saving' : dirty ? 'Unsaved changes' : '', saved ? 'Last Saved at ' + saved : 'Not saved yet'].filter(Boolean).join(' · ')}</span>
      <div className="dc-footer-actions">
        <button type="button" className="dc-btn" disabled={busy} onClick={() => save(false)}>Save draft</button>
        <button type="button" className="dc-btn is-primary" disabled={busy} onClick={() => save(true)}><Check size={18} aria-hidden="true" />{editing ? 'Sign again and finish' : 'Sign and finish visit'}</button>
      </div>
    </div>
  </>
}

export default function SoapNote({ chart, encounterId, ctx, onSigned }) {
  const [state, setState] = useState({ loaded: false, error: '', note: null, previous: [], patientStatement: '' }), [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState(false), [showPrevious, setShowPrevious] = useState(false)
  useEffect(() => {
    let alive = true
    chartApi.soap(encounterId).then(result => { if (alive) setState({ loaded: true, error: '', note: result.note, previous: result.previous, patientStatement: result.patientStatement || '' }) }).catch(error => { if (alive) setState({ loaded: true, error: error.message, note: null, previous: [], patientStatement: '' }) })
    return () => { alive = false }
  }, [encounterId, reloadKey])
  const [reportId, setReportId] = useState(null), [actionError, setActionError] = useState('')
  const { note, previous, patientStatement } = state
  const signed = Boolean(note?.signedAtUtc) && !note.isReopened
  async function changed(signedVersion) {
    setState(current => ({ ...current, loaded: false }))
    setReloadKey(key => key + 1)
    await onSigned()
    if (signedVersion) await openReport({ encounterId, version: signedVersion }, true)
  }
  async function edit() {
    setBusy(true)
    try { setActionError(''); await chartApi.reopenSoap(encounterId, note.version); setReloadKey(key => key + 1) } catch (error) { setActionError(error.message) } finally { setBusy(false) }
  }
  async function openReport(item, justSigned = false) {
    setBusy(true); setActionError('')
    try {
      const result = await chartApi.soapReport(item.encounterId, item.version)
      setReportId(result.id); setShowPrevious(false)
    } catch (failure) {
      setActionError(justSigned ? 'The visit is signed. ' + failure.message : failure.message)
    } finally { setBusy(false) }
  }
  if (reportId) return <ReportViewer key={reportId} reportId={reportId} doctor onClose={() => setReportId(null)}/>
  const visitLabel = value => value?.extras?.plan?.visit ? ' · visit ' + value.extras.plan.visit + (value.extras.plan.total ? ' of ' + value.extras.plan.total : '') : ''

  return <>
    <div className="dc-section-head">
      <div>
        <p className="dc-crumb">Doctor chart · Section 8</p>
        <h1>SOAP note</h1>
        <p className="dc-lead">{signed ? 'Review the signed visit report or reopen the note to make a correction.' : 'Review the chart details, record today’s findings, then sign the visit note.'}</p>
      </div>
      <span className="dc-card-tools">
        <button type="button" className="dc-btn" onClick={() => setShowPrevious(true)}><HistoryIcon size={16} aria-hidden="true" />Previous SOAP notes ({previous.length})</button>
        <Pill tone={signed ? 'patient' : 'warn'}>{!state.loaded ? 'Loading…' : signed ? 'Signed' : note?.isReopened ? 'Editing a signed note' : 'Draft · not signed'}</Pill>
      </span>
    </div>
    <VisitSummary visit={chart.visit} plan={note?.extras?.plan} course={currentData(ctx, '5').course}/>
    {state.error && <div className="dc-error" role="alert">{state.error}{' '}
      <button type="button" className="dc-btn" onClick={() => setReloadKey(key => key + 1)}>Reload note</button>
    </div>}
    {actionError && <p className="dc-error" role="alert">{actionError}</p>}
    {state.loaded && !state.error && (signed
      ? <>
        <SignedNote note={note} title={'Signed SOAP note' + visitLabel(note)} onEdit={edit} onReport={openReport} busy={busy} />
        <div className="dc-footer">
          <span className="dc-footer-note">Signed notes stay in the chart and are listed under Previous SOAP notes on later visits. <b>Edit SOAP note</b> reopens the signed note to correct it.</span>
          <div className="dc-footer-actions"><Link className="dc-btn" to={viewHref('doctor-patients', { tab: 'follow' })}>Back to patient list</Link></div>
        </div>
      </>
      : <Editor key={(note?.id ?? 'new') + ':' + reloadKey} chart={chart} encounterId={encounterId} ctx={ctx} note={note} previous={previous} patientStatement={patientStatement} onChanged={changed} />)}
    {showPrevious && <Modal labelledBy="dc-previous-title" onClose={() => setShowPrevious(false)} wide>
      <div className="dc-dialog-head">
        <h2 id="dc-previous-title">Previous SOAP notes ({previous.length})</h2>
        <div className="dc-dialog-tools"><button type="button" className="dc-btn is-icon" onClick={() => setShowPrevious(false)} aria-label="Close"><X size={20} aria-hidden="true" /></button></div>
      </div>
      <div className="dc-dialog-body dc-scrollbar">
        {previous.length === 0 && <p className="dc-empty">No signed notes from earlier visits yet.</p>}
        {previous.map(item => <SignedNote key={item.id} note={item} onReport={openReport} busy={busy} title={'Visit of ' + signedTimestamp(item.visitStartedAtUtc) + visitLabel(item)} />)}
      </div>
    </Modal>}
  </>
}
