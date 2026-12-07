import { useMinuteAutosave } from './useMinuteAutosave'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, FolderOpen, Lock, PenLine, Save } from 'lucide-react'
import { useAuth } from '../../../context/AuthContext'
import { viewHref } from '../../../constants/navigation'
import { chartApi } from '../../../utils/doctorChartApi'
import { signedTimestamp as formatClinicTimestamp } from '../../../utils/sharedSignupConsent'
import { useDoctorResource } from '../../../utils/useDoctorResource'
import { LoadState } from '../../../components/portal/PortalUI'
import { Card, Pill } from './ChartParts'
import { LockContext } from './lock'
import { setChartMenu } from './chartStore'
import { complaintsOf, regionsOf } from './chartDerive'
import { LOCATIONS } from './complaintLocations'
import { FLAT, SOAP, VOICE, formatDate, formatDateTime, formatTime, healthNotes, isChartCode, newId } from './chartData'
import History from './sections/History'
import Consultation from './sections/Consultation'
import ImageTesting from './sections/ImageTesting'
import { Laboratory, VitalSigns } from './sections/Examination'
import { PICK_LABELS, visitJoints } from './examPicks'
import JointExamination, { AddJoint } from './sections/JointExamination'
import FitnessExam from './sections/FitnessExam'
import { Diagnosis } from './sections/DiagnosisPlan'
import TreatmentPlan from './sections/TreatmentPlan'
import { visitPlan } from './visitPlan'
import ReportOfFindings from './sections/ReportOfFindings'
import { Care, EvaluationDates, Payments, Referrals, Scheduling } from './sections/ClinicalServices'
import SoapNote from './SoapNote'
import VoiceRecorder from './VoiceRecorder'
import './doctor-chart.css'

// The patient chart: header strip, one section of the Patient details menu at a time, and the Back / Save bar.
// The menu itself (items 1 to 9) is drawn in the left navigation by DoctorChartMenu.

const SECTIONS = {
  '1': History, '2': Consultation,
  '3A': VitalSigns, '3B': JointExamination, '3E': FitnessExam,
  '4': Diagnosis, '5': TreatmentPlan, '6': ReportOfFindings, '6B': ImageTesting, '6C': Laboratory,
  '7A': Referrals, '7B': EvaluationDates, '7C': Care, '7D': Scheduling, '7E': Payments,
}
const JOINT_CODES = ['3B', '3C', '3D']
const PAGE_ORDER = FLAT.filter(section => !['3C', '3D'].includes(section.code))

export default function PatientChart({ patientId }) {
  const [params] = useSearchParams()
  const encounterId = Number(params.get('encounter') || 0)
  return encounterId > 0 ? <ChartLoader key={encounterId} patientId={patientId} encounterId={encounterId} /> : <FindVisit patientId={patientId} />
}

// Opened without a visit in the address: use the open visit, or the latest one. No visit at all means not checked in yet.
function FindVisit({ patientId }) {
  const { data, error, refresh } = useDoctorResource('doctor/patients/' + patientId)
  const [params] = useSearchParams()
  if (!data) return <LoadState error={error} retry={refresh} />
  const visit = data.encounters.find(item => !item.completedAtUtc) ?? data.encounters[0]
  if (visit) { const next = new URLSearchParams(params); next.set('encounter', visit.id); return <Navigate to={'/?' + next.toString()} replace /> }
  return <section className="dc-screen"><div className="dc-scroll dc-scrollbar">
    <Card title={data.user.firstName + ' ' + data.user.lastName}>
      <p className="dc-empty">This patient has not been checked in yet. Check the patient in from the Patient list to open the chart.</p>
      <div className="dc-inline"><Link className="dc-btn is-navy" to={viewHref('doctor-patients')}>Open the patient list</Link><Link className="dc-btn" to={viewHref('doctor-details', { patient: patientId, legacy: 1 })}>Earlier forms and personal details</Link></div>
    </Card>
  </div></section>
}

function ChartLoader({ patientId, encounterId }) {
  const [state, setState] = useState({ chart: null, error: '' }), [reloadKey, setReloadKey] = useState(0)
  useEffect(() => {
    let alive = true
    chartApi.chart(encounterId).then(chart => { if (alive) setState({ chart, error: '' }) }).catch(error => { if (alive) setState(current => ({ ...current, error: error.message })) })
    return () => { alive = false }
  }, [encounterId, reloadKey])
  if (!state.chart) return <LoadState error={state.error} retry={() => setReloadKey(key => key + 1)} />
  if (state.chart.patient.userId !== patientId) return <section className="dc-screen"><div className="dc-scroll dc-scrollbar"><Card><p className="dc-empty">This visit belongs to another patient. Open the chart again from the Patient list.</p><Link className="dc-btn is-navy" to={viewHref('doctor-patients')}>Open the patient list</Link></Card></div></section>
  return <ChartScreen chart={state.chart} reload={async () => setReloadKey(key => key + 1)} />
}

function ChartScreen({ chart, reload }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const scroller = useRef(null)
  const { patient, visit } = chart
  const encounterId = visit.encounterId
  const patientName = patient.firstName + ' ' + patient.lastName
  const followUp = visit.visitType === 'FollowUp'
  // The visit treatment plan stays editable. Other sections use the follow-up chart's correction controls.
  const lockedMode = followUp || Boolean(visit.intakeCompletedAtUtc || visit.completedAtUtc)
  const patientLabel = lockedMode || params.get('listTab') === 'follow' ? 'Follow-up patient' : 'New patient'

  const [savedNow, setSavedNow] = useState({}), [drafts, setDrafts] = useState({}), [unlocked, setUnlocked] = useState({})
  const [deletedPlan, setDeletedPlan] = useState(Boolean(chart.treatmentDraftDeleted))
  const [deletingPlan, setDeletingPlan] = useState(false)
  const [regionSaved, setRegionSaved] = useState({}), [regionDrafts, setRegionDrafts] = useState({})
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [notice, setNotice] = useState('')
  const sections = useMemo(() => ({ ...chart.sections, ...savedNow }), [chart.sections, savedNow])
  const regionRows = useMemo(() => ({ ...(chart.regionExams ?? {}), ...regionSaved }), [chart.regionExams, regionSaved])

  const [reviewed, setReviewed] = useState(null)
  const [extraFor, setExtraFor] = useState(null)
  const requested = params.get('section')
  const valid = requested === SOAP || requested === VOICE || isChartCode(requested)
  const current = valid ? (JOINT_CODES.includes(requested) ? '3B' : requested) : followUp ? SOAP : PAGE_ORDER.find(section => !sections[section.code])?.code ?? '1'
  const hasRegionDrafts = Object.keys(regionDrafts).length > 0
  const hasDrafts = Object.keys(drafts).length > 0 || hasRegionDrafts
  const sectionData = code => drafts[code] ?? (code === '5' && !(current !== '5' && sections['5']?.data && !sections['5'].data.format)
    ? visitPlan(sections['5']?.data, deletedPlan ? null : chart.previousTreatmentPlan?.data, complaints, visit)
    : sections[code]?.data ?? {})
  const complaints = complaintsOf(chart, sectionData('2')), regions = regionsOf(complaints)
  const regionExam = key => regionDrafts[key] ?? regionRows[key]?.data ?? null
  const joints = visitJoints(regions, sectionData, key => Boolean(regionExam(key)))
  const joint = joints.includes(params.get('joint')) ? params.get('joint') : joints[0]
  const jointSignature = JSON.stringify(joints)
  const reviewKey = location.key + jointSignature
  const needsReview = current === '3E' && reviewed !== reviewKey
  const jointDirty = JOINT_CODES.some(code => code in drafts) || hasRegionDrafts
  useEffect(() => {
    setChartMenu({
      patientId: patient.userId, patientName: current === SOAP ? '' : patientName, current, joint, joints: JSON.parse(jointSignature), locked: lockedMode,
      saved: Object.fromEntries(FLAT.map(section => [section.code, Boolean(sections[section.code])])),
      dirty: Object.fromEntries([...Object.keys(drafts), ...(hasRegionDrafts ? ['3B', '3C', '3D'] : [])].map(code => [code, true])),
    })
  }, [patient.userId, patientName, current, lockedMode, sections, drafts, hasRegionDrafts, jointSignature, joint])
  const focusedComplaint = current === '2' ? location.state?.complaintId : null
  useEffect(() => {
    const card = focusedComplaint && document.getElementById('complaint-' + focusedComplaint)
    if (card) {
      card.scrollIntoView({ block: 'start' })
      card.querySelector('input:not(:disabled)')?.focus({ preventScroll: true })
    } else if (scroller.current) scroller.current.scrollTop = 0
  }, [current, joint, focusedComplaint])
  useEffect(() => () => setChartMenu(null), [])
  useEffect(() => {
    if (!hasDrafts) return
    const warn = event => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasDrafts])



  const sectionSaved = code => Boolean(sections[code]) || code in drafts
  const isLocked = code => code !== '5' && lockedMode && !unlocked[code]

  // A section that came from an earlier visit is corrected where it was first saved; everything else saves with this visit.
  async function saveSection(code, data, autosave = false) {
    const existing = sections[code]
    const newVisitComplaint = code === '2' && data.complaints?.some(item => item.addedForEncounter === encounterId)
    const target = newVisitComplaint || ['4', '5', '6', '6B', '6C', '7A', '7B', '7C', '7D', '7E'].includes(code) ? encounterId : existing?.encounterId ?? encounterId
    const saved = await chartApi.saveSection(target, code, data, existing?.encounterId === target ? existing.version : null, autosave)
    setSavedNow(now => ({ ...now, [code]: saved }))
    if (code === '5') setDeletedPlan(false)
    setDrafts(now => { if (now[code] && now[code] !== drafts[code]) return now; const next = { ...now }; delete next[code]; return next })
    return saved
  }
  function go(code, selectedJoint, findingsTab) {
    setExtraFor(null)
    if (code !== '3E') setReviewed(null)
    setNotice(''); setProblem('')
    setParams(now => {
      const next = new URLSearchParams(now)
      next.set('section', code)
      if (selectedJoint) next.set('joint', selectedJoint); else next.delete('joint')
      if (findingsTab) next.set('rofTab', findingsTab); else next.delete('rofTab')
      return next
    })
    if (scroller.current) scroller.current.scrollTop = 0
  }
  function addJoint(key) {
    const examRegion = PICK_LABELS[key]
    if (!examRegion || joints.includes(key)) return
    const locations = LOCATIONS.filter(([, region]) => region === examRegion)
    const symptomLocation = key === 'cervical' ? 'Neck' : locations.length === 1 ? locations[0][0] : ''
    const complaint = {
      uid: newId(), source: 'doctor', addedForEncounter: encounterId,
      title: symptomLocation || examRegion, symptomLocation, examRegion,
    }
    const consultation = { ...sectionData('2'), patientPrefillVersion: 1, complaints: [...complaints, complaint] }
    setDrafts(now => ({ ...now, '2': consultation }))
    setExtraFor(null)
    setReviewed(null)
    setProblem('')
    setNotice('')
    const next = new URLSearchParams(params)
    next.set('section', '2')
    next.delete('joint')
    next.delete('rofTab')
    setParams(next, { state: { complaintId: complaint.uid } })
  }
  async function saveJoint() {
    const codes = JOINT_CODES.filter(code => code in drafts || (code === '3B' && !sections[code]))
    if (!codes.length && !hasRegionDrafts) return
    const result = await chartApi.saveJointExam(encounterId, {
      sections: Object.fromEntries(codes.map(code => [code, { data: sectionData(code), version: sections[code]?.version ?? null }])),
      regions: Object.fromEntries(Object.entries(regionDrafts).map(([key, data]) => [key, { data, version: regionRows[key]?.version ?? null }])),
    })
    setSavedNow(now => ({ ...now, ...result.sections }))
    setRegionSaved(now => ({ ...now, ...result.regions }))
    setDrafts(now => Object.fromEntries(Object.entries(now).filter(([code, value]) => !codes.includes(code) || value !== drafts[code])))
    setRegionDrafts(now => Object.fromEntries(Object.entries(now).filter(([key, value]) => value !== regionDrafts[key])))
  }
  async function persist(code, autosave = false) {
    if (code === '5' && deletedPlan && !drafts['5'] && !sections['5']) return
    const data = sectionData(code)
    if (code === '3B') await saveJoint()
    else await saveSection(code, code === '2' ? { ...data, patientPrefillVersion: 1, complaints: complaintsOf(chart, data), other: data.other ?? healthNotes(chart.questionnaires.health) } : data, autosave)
  }
  async function save(code, { next, nextJoint, findingsTab, finish } = {}) {
    setBusy(true); setProblem(''); setNotice('')
    try {
      await persist(code)
      if (finish) { await chartApi.completeIntake(encounterId); navigate(viewHref('doctor-patients', { tab: 'follow', date: visit.examDate })); return }
      if (next) go(next, nextJoint, findingsTab); else setNotice('Saved ' + formatTime(new Date().toISOString()))
    } catch (error) { setProblem(error.message) } finally { setBusy(false) }
  }

  useMinuteAutosave(hasDrafts, async () => {
    if (busy) return
    const codes = Object.keys(drafts).filter(code => !JOINT_CODES.includes(code) && !isLocked(code))
    if (jointDirty && !isLocked('3B')) codes.push('3B')
    if (!codes.length) return
    setBusy(true)
    try {
      const results = await Promise.allSettled(codes.map(code => persist(code, true)))
      const errors = results.flatMap((result, index) => result.status === 'rejected'
        ? ['Section ' + codes[index] + ': ' + result.reason.message] : [])
      setProblem(errors.join(' '))
      setNotice(errors.length ? 'Some changes are still pending' : 'Autosaved ' + formatTime(new Date().toISOString()))
    } finally { setBusy(false) }
  })

  if (!valid || requested !== current) { const next = new URLSearchParams(params); next.set('section', current); return <Navigate to={'/?' + next.toString()} replace /> }

  const ctx = {
    encounterId, sectionData, sectionSaved, saveSection, regions, doctorName: user ? 'Dr. ' + user.firstName + ' ' + user.lastName : '',
    savedRegion: key => regionRows[key]?.data ?? null,
    findingsTab: params.get('rofTab'), openFindings: tab => go('6', null, tab),
    buildFindings: async payload => {
      setBusy(true)
      try {
        const section = await chartApi.buildFindings(encounterId, { ...payload, version: sections['6']?.version ?? null })
        setSavedNow(now => ({ ...now, '6': section }))
        setDrafts(now => {
          if (now['6'] !== drafts['6']) return now
          const next = { ...now }
          delete next['6']
          return next
        })
        return section
      } finally { setBusy(false) }
    },
    complaints, joint, joints, addJoint, go, regionExam, hasRegionDrafts, regionSavedAt: key => regionRows[key]?.savedAtUtc,
    patchSection: (code, patch) => setDrafts(now => ({ ...now, [code]: { ...(now[code] ?? sections[code]?.data), ...patch } })),
    signTreatmentPlan: async () => {
      const section = sections['5']
      if (!section || drafts['5']) throw new Error('Save this treatment plan before signing.')
      setBusy(true)
      try {
        const updated = await chartApi.signTreatmentPlan(encounterId, section.version)
        setSavedNow(now => ({ ...now, '5': updated }))
      } finally { setBusy(false) }
    },
    saveTreatmentPlan: () => save('5'),
    scheduleTreatmentPlan: () => save('5', { next: '6', findingsTab: 'schedule' }),
    treatmentDraftDeleted: deletedPlan && !sections['5'] && !drafts['5'],
    deleteTreatmentDraft: async () => {
      if (busy) return
      setDeletingPlan(true); setBusy(true); setProblem(''); setNotice('')
      try {
        if (sections['5']) await chartApi.deleteTreatmentDraft(encounterId, sections['5'].version)
        setSavedNow(now => ({ ...now, '5': null }))
        setDrafts(now => { const next = { ...now }; delete next['5']; return next })
        setDeletedPlan(true)
      } finally { setDeletingPlan(false); setBusy(false) }
    },
    treatmentPlanBusy: busy,
    saveImagingSection: () => save('6B'),
    attachImagingResult: async (referralKey, file) => {
      const section = sections['6B']
      if (!section || '6B' in drafts) throw new Error('Save the imaging referral before attaching a result.')
      setBusy(true)
      try {
        const updated = await chartApi.attachImagingResult(section.encounterId, referralKey, file, section.version)
        setSavedNow(now => ({ ...now, '6B': updated }))
      } finally { setBusy(false) }
    },
    savedSection: code => sections[code] ?? null, isDraft: code => code in drafts,
    setRegionExam: (key, data) => setRegionDrafts(now => ({ ...now, [key]: data })),
    editSection: (code, data) => setDrafts(now => ({ ...now, [code]: data })),
    patient,
  }
  const health = chart.questionnaires.health, fitness = chart.questionnaires.fitness
  const legacyHref = viewHref('doctor-details', { patient: patient.userId, encounter: encounterId, legacy: 1 })

  let body
  if (current === SOAP) body = <SoapNote chart={chart} encounterId={encounterId} ctx={ctx} onSigned={reload} />
  else if (current === VOICE) body = <VoiceRecorder chart={chart} encounterId={encounterId} />
  else {
    const here = PAGE_ORDER.find(section => section.code === current), index = PAGE_ORDER.indexOf(here)
    const jointIndex = current === '3B' ? joints.indexOf(joint) : -1
    const previousJoint = current === '3E' ? joints.at(-1) : jointIndex > 0 ? joints[jointIndex - 1] : undefined
    const nextJoint = jointIndex >= 0 ? joints[jointIndex + 1] : undefined
    const previous = previousJoint && current === '3B' ? here : PAGE_ORDER[index - 1]
    const next = nextJoint ? { code: '3B', label: PICK_LABELS[nextJoint] } : PAGE_ORDER[index + 1]
    const Section = SECTIONS[current]
    const locked = isLocked(current), saved = sections[current], dirty = current in drafts || (current === '3B' && jointDirty)
    const timestamps = current === '3B'
      ? [...JOINT_CODES.map(code => sections[code]?.savedAtUtc), ...Object.values(regionRows).map(row => row?.savedAtUtc)]
      : [saved?.savedAtUtc]
    const lastSaved = timestamps.filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0]
    const isPlan = current === '5'
    const pendingPlan = dirty ? (busy ? 'Saving…' : 'Unsaved changes') : ''
    const planSavedAt = isPlan && lastSaved ? formatClinicTimestamp(lastSaved) : ''
    const footerNotice = isPlan ? pendingPlan || (planSavedAt && 'Saved ' + planSavedAt) : notice
    const editStatus = isPlan ? pendingPlan : locked ? 'Locked' : dirty && !problem ? 'Saving' : ''
    const savedLabel = lastSaved ? 'Last Saved at ' + (planSavedAt || formatDateTime(lastSaved)) : 'Not saved yet'
    const fromEarlierVisit = saved && saved.encounterId !== encounterId
    body = <>
      <div className="dc-section-head">
        <div>
          <p className="dc-crumb">{here.parent.n} · {here.parent.label}{here.letter ? ' › ' + here.letter + ' · ' + here.label : ''}</p>
          <h1>{here.label}</h1>
          <p className="dc-lead">{current === '6B' ? 'Prepare imaging referrals, attach returned reports and record findings for this visit.' : here.parent.lead}</p>
        </div>
        <Pill tone={locked ? 'doc' : dirty ? 'warn' : lastSaved ? 'patient' : 'doc'}>
          <span role="status">{[editStatus, savedLabel].filter(Boolean).join(' · ')}</span>
        </Pill>
      </div>
      {current.startsWith('3') && chart.previousExam && <div><Link className="dc-btn is-xs" to={viewHref('doctor-details', {
        patient: patient.userId, encounter: chart.previousExam.encounterId, section: current, ...(joint && current === '3B' ? { joint } : {}),
      })}>Previous examination · {formatDate(chart.previousExam.date)}</Link></div>}
      {!isPlan && lockedMode && <div className={'dc-lock-banner' + (locked ? '' : ' is-open')}>
        <span>{locked
          ? <><Lock size={18} aria-hidden="true" /> Locked. {saved ? 'This is the record saved ' + formatDate(saved.savedAtUtc) + (fromEarlierVisit ? ' at an earlier visit' : '') + '.' : 'Nothing was recorded here at the first visit.'} Unlock it only to correct or complete it.</>
          : <><PenLine size={18} aria-hidden="true" /> Unlocked for editing. Save section stores the correction in the patient&apos;s record.</>}</span>
        {locked
          ? <button type="button" className="dc-btn" onClick={() => setUnlocked({ ...unlocked, [current]: true })}><PenLine size={16} aria-hidden="true" />Edit this section</button>
          : <button type="button" className="dc-btn" disabled={dirty} title={dirty ? 'Save the section first' : undefined} onClick={() => setUnlocked({ ...unlocked, [current]: false })}><Lock size={16} aria-hidden="true" />Lock again</button>}
      </div>}
      {current === '6B' && regions.length > 0 && <div className="dc-regions"><span>Regions from the chief complaints</span>{regions.map(region => <Pill key={region}>{region}</Pill>)}</div>}
      <LockContext.Provider value={locked || (isPlan ? deletingPlan : busy)}>
        {needsReview ? <Card title="Examine another joint before fitness?">
          <p>{joints.length ? 'Joints on this visit: ' + joints.map(key => PICK_LABELS[key]).join(', ') : 'No joint examination has been selected for this visit.'}</p>
          <div className="dc-inline">
            <button type="button" className="dc-btn" disabled={joints.length >= Object.keys(PICK_LABELS).length} onClick={() => {
              if (lockedMode && !unlocked['3B']) { go('3B'); return }
              setExtraFor(reviewKey)
            }}>Yes, select a joint</button>
            <button type="button" className="dc-btn is-navy" onClick={() => { setReviewed(reviewKey); setExtraFor(null) }}>No, continue to fitness</button>
          </div>
          {extraFor === reviewKey && <LockContext.Provider value={isLocked('3B') || busy}><AddJoint ctx={ctx} /></LockContext.Provider>}
        </Card> : <Section key={current === '3B' ? joint || 'empty' : current} data={sectionData(current)} setData={next => setDrafts(now => ({ ...now, [current]: next }))} chart={chart} ctx={ctx} />}
      </LockContext.Provider>
      {problem && <p className="dc-error" role="alert">{problem}</p>}
      <div className="dc-footer">
        <button type="button" className="dc-btn" disabled={!previous || busy} onClick={() => go(previous.code, previousJoint)}><ArrowLeft size={18} aria-hidden="true" />Back</button>
        <span className="dc-footer-note" role="status">Section {index + 1} of {PAGE_ORDER.length}{footerNotice ? ' · ' + footerNotice : ''}</span>
        {!needsReview && <div className="dc-footer-actions">
          <button type="button" className="dc-btn is-navy" disabled={busy || locked || (isPlan && ctx.treatmentDraftDeleted)} onClick={() => save(current)}><Save size={18} aria-hidden="true" />{busy ? 'Saving…' : 'Save section'}</button>
          {locked || (nextJoint && !dirty)
            ? <button type="button" className="dc-btn" disabled={busy} onClick={() => go(next ? next.code : SOAP, nextJoint)}>{next ? 'Next: ' + next.label : 'Open SOAP note'}<ArrowRight size={18} aria-hidden="true" /></button>
            : next
              ? <button type="button" className="dc-btn is-primary" disabled={busy} onClick={() => save(current, { next: next.code, nextJoint })}>Save and go to {next.label}<ArrowRight size={18} aria-hidden="true" /></button>
              : !lockedMode && <>
                <button type="button" className="dc-btn" disabled={busy} onClick={() => save(current, { next: SOAP })}>Save and open SOAP note<ArrowRight size={18} aria-hidden="true" /></button>
                <button type="button" className="dc-btn is-primary" disabled={busy} onClick={() => save(current, { finish: true })}>Save and finish visit<ArrowRight size={18} aria-hidden="true" /></button>
              </>}
        </div>}
      </div>
      {!lockedMode && <p className="dc-foot-hint">This first visit is in progress. You can reopen the chart from Follow-up patients and sign the SOAP note when finished.</p>}
    </>
  }

  return <section className="dc-screen">
    <div className="dc-strip">
      <Link className="dc-btn" to={viewHref('doctor-patients', { tab: 'follow', date: visit.examDate })}><ArrowLeft size={18} aria-hidden="true" />Patient list</Link>
      <div className="dc-strip-name"><span className="dc-crumb">{patientLabel}</span><strong>{current === SOAP ? 'Visit chart' : patientName}</strong></div>
      <span className="dc-strip-facts">
        {current !== SOAP && <span>Age {patient.age ?? '-'}{patient.dateOfBirth ? ' · DOB ' + formatDate(patient.dateOfBirth) : ''}</span>}
        <Pill tone="patient">Checked in {formatTime(visit.checkedInAtUtc)}</Pill>
        {health && fitness && <Pill>Questionnaires submitted {formatDate(health.submittedAtUtc > fitness.submittedAtUtc ? health.submittedAtUtc : fitness.submittedAtUtc)}</Pill>}
      </span>
      <span className="dc-strip-right">
        <Link className="dc-btn" to={viewHref('doctor-details', { patient: patient.userId, encounter: encounterId, legacy: 1, tab: 'exam' })}>Visit questionnaires</Link>
        <Link className="dc-btn" to={legacyHref}><FolderOpen size={18} aria-hidden="true" />Earlier forms and personal details</Link>
      </span>
    </div>
    <div className="dc-scroll dc-scrollbar" ref={scroller}>{body}</div>
  </section>
}
