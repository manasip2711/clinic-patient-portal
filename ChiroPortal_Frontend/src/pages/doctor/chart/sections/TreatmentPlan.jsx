import { useState } from 'react'
import { CheckCheck, ClipboardList, Sparkles } from 'lucide-react'
import { Card, Fields } from '../ChartParts'
import { area, date, number, select, text } from '../fields'
import { LockContext, useLocked } from '../lock'
import { useReference } from '../useReference'
import { formatDate, formatDateTime, newId } from '../chartData'
import { forgetReference } from '../../../../utils/doctorChartApi'
import { signedTimestamp as formatClinicTimestamp } from '../../../../utils/sharedSignupConsent'
import { GOAL_FIELDS } from '../sectionFields'
import { LegacyTreatmentPlan, MealPlan } from './DiagnosisPlan'
import { serviceSummary, visitPlan } from '../visitPlan'
import { courseForVisit, servicesForStage, withStageServices } from '../treatmentCourse'
import TreatmentWorksheet from './TreatmentWorksheet'
import TreatmentStages, { CourseSummary } from './TreatmentStages'
import '../treatment-plan.css'

const assessment = [number('arrival','Check-in pain','0–10',{ max:10 }), number('departure','Checkout pain','0–10',{ max:10 }), select('adherence','Home-care adherence',['','Complete','Partially','Not at all','Not assigned']), select('status','Complaint status',['Active','Monitoring','Released'])]
const nextSteps = [date('nextReview','Next review'), area('progression','Progression and release criteria'), area('homeCare','Home-care instructions')]
const historyLabels = { deleted: 'Unshared draft deleted', saved: 'Saved', autosaved: 'Autosaved', shared: 'Signed and shared with patient' }

export default function TreatmentPlan({ data, setData, chart, ctx }) {
  const locked = useLocked()
  const [catalogRevision, setCatalogRevision] = useState(0), [selected, setSelected] = useState(null)
  const [action, setAction] = useState(''), [copySource, setCopySource] = useState('previous')
  const { data: reference, error } = useReference('treatmentPlan', catalogRevision)
  const [problem, setProblem] = useState(''), [signing, setSigning] = useState(false), [mealOpen, setMealOpen] = useState(false)
  const catalog = reference?.procedures || [], prior = chart.previousTreatmentPlan, saved = ctx.savedSection('5')
  const dirty = ctx.isDraft('5'), services = data.services, complaints = data.complaints
  const history = saved?.history ?? []
  const lastShared = saved?.data.signedAtUtc || history.find(entry => entry.kind === 'shared')?.atUtc
  const currentShared = Boolean(saved?.data.signedAtUtc) && !dirty
  const busy = locked || signing || ctx.treatmentPlanBusy
  const plan = courseForVisit(data, chart.visit)
  const stage = plan.course.stages.find(s => s.id === selected) || plan.course.stages.find(s => s.id === plan.course.activeId) || plan.course.stages.at(-1)
  const selectedId = stage.id
  const section4 = ctx.savedSection('4')?.data
  const suggestions = ctx.sectionData('4')?.aiDraft
  const ai = suggestions?.encounterId === ctx.encounterId ? suggestions : null

  function reloadCatalog() {
    forgetReference('treatmentPlan')
    setCatalogRevision(value => value + 1)
  }
  function createService(proc) {
    return { id: newId(), code: proc.code, name: proc.name, price: String(proc.treatmentPrice), status: 'Planned',
      complaintIds: complaints.length === 1 ? [complaints[0].id] : [], locations: [] }
  }
  function approveSuggestion(proc, suggestion, index) {
    if (locked || !proc || !plan.course.activeId || services.length >= 100) return
    const row = { ...createService(proc), complaintIds: (suggestion.complaintIds || []).filter(id => complaints.some(c => c.id === id)),
      locations: suggestion.location ? [{ name: suggestion.location, side: suggestion.side || '' }] : [],
      minutes: suggestion.minutes ?? '', reason: [suggestion.reason, suggestion.findings].filter(Boolean).join(' · '),
      suggestionId: ai.generatedAtUtc + '-' + index }
    if (['97110','97116','97112'].includes(proc.code)) Object.assign(row, { sets: suggestion.sets ?? '', reps: suggestion.reps ?? '' })
    setData({ ...plan, services: [...services, row] }); setSelected(plan.course.activeId)
  }
  function beginAction(next) {
    setProblem(''); setCopySource(prior ? 'previous' : 'saved'); setAction(next)
  }
  async function confirmAction() {
    if (busy || lastShared) return
    try {
      if (action === 'delete') await ctx.deleteTreatmentDraft()
      else {
        const source = action === 'copy' ? (copySource === 'previous' ? prior?.data : saved?.data) : null
        setData(visitPlan(null, source, ctx.complaints, chart.visit, true))
      }
      setSelected(null); setAction('')
    } catch (e) { setProblem(e.message) }
  }
  async function sign() {
    setSigning(true);setProblem('')
    try {await ctx.signTreatmentPlan()} catch(e){setProblem(e.message)} finally{setSigning(false)}
  }
  return <div className="dc-tx">
    <div className="dc-tx-summary"><ClipboardList size={23} aria-hidden="true"/><div><strong>Visit {chart.visit.visitNumber} treatment plan</strong>
      <span>{formatDate(chart.visit.examDate)} · {services.length} {services.length === 1 ? 'service' : 'services'} for this visit</span></div>
      {currentShared && <span className="dc-pill is-patient">Signed and shared</span>}</div>
    {action && <section className="dc-card dc-ws-confirm" aria-label="Plan action">
      <h3>{{ new: 'Start a new plan for this visit?', copy: 'Copy a plan to this visit', delete: 'Delete this unshared draft?', view: 'View treatment plan' }[action]}</h3>
      {action === 'view' ? <CourseSummary plan={plan}/> : <>
        {action === 'copy' && <label className="dc-field">Copy from<select value={copySource} onChange={e => setCopySource(e.target.value)}>
          {prior && <option value="previous">Previous visit · {formatDate(prior.date)}</option>}
          {saved && <option value="saved">Saved plan for this visit</option>}</select></label>}
        <p className="dc-legend">{action === 'delete' ? 'This removes the draft and its service rows from this visit.'
          : action === 'copy' ? 'The copied course starts its first stage at this visit and replaces the working draft.'
          : 'This starts a blank course at this visit and replaces the working draft.'}</p>
        <button type="button" className="dc-btn is-navy is-xs" disabled={busy} onClick={confirmAction}>
          {{ new: 'Start new plan', copy: 'Copy to this visit', delete: 'Delete unshared draft' }[action]}</button>
      </>}
      <button type="button" className="dc-btn is-xs" disabled={busy} onClick={() => setAction('')}>{action === 'view' ? 'Close preview' : 'Cancel'}</button>
    </section>}
    {ctx.treatmentDraftDeleted ? <Card title="Draft deleted">
      <div className="dc-inline"><button type="button" className="dc-btn is-navy" onClick={() => beginAction('new')}>New TX plan</button>
        {prior && <button type="button" className="dc-btn" onClick={() => beginAction('copy')}>Copy TX plan</button>}</div>
    </Card> : <>
    <TreatmentWorksheet key={selectedId} rows={servicesForStage(plan, selectedId)} changeRows={next => setData(withStageServices(plan, selectedId, next))}
      create={createService} catalog={catalog} reference={reference} reload={reloadCatalog} error={error} complaints={complaints} active={Boolean(stage)}>
      <TreatmentStages plan={plan} selectedId={selectedId} selectStage={setSelected} setPlan={setData} visit={chart.visit} ctx={ctx}
        busy={busy} shared={Boolean(lastShared)} canCopy={Boolean(prior || saved)} canDelete={Boolean(saved || dirty)}
        onAction={beginAction} onView={() => beginAction('view')}/>
    </TreatmentWorksheet>
    {prior && <details className="dc-tx-details"><summary>Previous visit · {formatDate(prior.date)}</summary>
      <p className="dc-legend">Eligible services carry forward as planned for the doctor to review at this visit.</p>
      {prior.data.services?.length ? <ul>{prior.data.services.map(s=><li key={s.id}>{s.status} · {serviceSummary(s)}</li>)}</ul> : <p>See the earlier visit for its recorded plan.</p>}
      {!!prior.data.complaints?.length && <ul>{prior.data.complaints.map(c=><li key={c.id}>{c.name} · {c.status}{c.departure !== undefined && c.departure !== '' ? ' · checkout '+c.departure+'/10' : ''}</li>)}</ul>}
    </details>}
    <Card title="Chief complaints and visit outcomes">
      {complaints.length===0 && <p className="dc-note">Save the chief complaints in Section 2 to include them in this plan.</p>}
      {ctx.complaints.some(c=>c.uid && c.title && !complaints.some(old=>old.id===c.uid)) && <button type="button" className="dc-btn" disabled={locked} onClick={()=>setData({...data,complaints:[...complaints,...ctx.complaints.filter(c=>c.uid && c.title && !complaints.some(old=>old.id===c.uid)).map(c=>({id:c.uid,name:c.title,status:'Active'}))]})}>Add new consultation complaints</button>}
      {complaints.map((c,i)=><div className="dc-tx-complaint" key={c.id}><h3>{c.name}</h3>
        <Fields compact fields={[...assessment,...(['Partially','Not at all'].includes(c.adherence)?[area('adherenceReason','Reason for partial or missed home care')]:[]),text('progress','Progress since last visit')]} value={c} onChange={next=>setData({...data,complaints:complaints.map((v,n)=>i===n?next:v)})}/>
      </div>)}
    </Card>
    <Card title="Diagnosis and suggested services" badge={ai ? 'Doctor review' : reference?.aiAvailable ? 'Available' : 'AI setup required'}>
      {section4?.diagnoses?.some(d=>d.code) && <div className="dc-chips">{section4.diagnoses.filter(d=>d.code).map((d,i)=><span key={i}>{d.code} · {d.description}</span>)}</div>}
      <p className="dc-legend">{ai ? 'Suggestions prepared '+formatDateTime(ai.generatedAtUtc)+'. Choose the services you approve, then edit their locations, timing and other details for this visit.' : reference?.aiAvailable ? 'Generate suggestions in Section 4 or add services manually below.' : 'You can enter the plan manually below.'}</p>
      <div><button type="button" className="dc-btn" onClick={()=>ctx.go('4')}><Sparkles size={16}/>Review Section 4 diagnosis</button></div>
      {ai?.services?.map((s,i)=>{
        const included=services.some(row=>row.suggestionId===ai.generatedAtUtc+'-'+i)
        return <div className="dc-tx-suggestion" key={i}><strong>{s.code} · {catalog.find(c=>c.code===s.code)?.name} · {s.status}</strong><span>{[s.location,s.side,s.minutes!=null && s.minutes+' min',s.sets!=null && s.sets+' sets',s.reps!=null && s.reps+' reps'].filter(Boolean).join(' · ')}</span><p>{s.reason} {s.findings}</p>
          {s.status!=='Excluded' && <button type="button" className="dc-btn" disabled={locked || !plan.course.activeId || included || services.length >= 100 || !catalog.some(p => p.code === s.code)} onClick={() => approveSuggestion(catalog.find(p => p.code === s.code), s, i)}>{included?'Added to plan':'Approve and add service'}</button>}</div>
      })}
    </Card>
    <Card title="Progression and home care"><Fields fields={nextSteps} value={data} onChange={setData}/></Card>
    <details className="dc-tx-details"><summary>Personal Wellness Plan</summary><Fields fields={[...GOAL_FIELDS,area('misc','Additional instructions')]} value={data} onChange={setData}/>
      <button type="button" className="dc-btn" onClick={()=>setMealOpen(v=>!v)}>{mealOpen?'Hide meal plan':'Open meal plan'}</button>
      {mealOpen && <MealPlan meal={data.meal || {}} start={chart.visit.examDate} endText={formatDate(data.nextReview)} onChange={meal=>setData({...data,meal})} onClose={()=>setMealOpen(false)}/>}
    </details>
    {data.legacyPlan && <details className="dc-tx-details"><summary>Original stage-based plan</summary><LockContext.Provider value={true}><LegacyTreatmentPlan data={data.legacyPlan} setData={()=>{}}/></LockContext.Provider></details>}
    <Card title="Doctor review and patient report">
      {lastShared && <p className="dc-status-line is-good">
        {saved.data.signedBy ? 'Signed by ' + saved.data.signedBy : 'Last shared with patient'} · <time dateTime={lastShared}>{formatClinicTimestamp(lastShared)}</time>.
        {' '}{currentShared ? 'The patient can view this report. You can keep editing the plan.' : 'The patient can view that version in Reports.'}
      </p>}
      {!currentShared && <p className="dc-legend">{dirty || !saved || saved.data.format !== data.format
        ? 'Save the plan before signing and sharing it with the patient.'
        : lastShared ? 'Sign to share the updated plan with the patient.' : 'Sign to make this plan available in the patient’s Reports.'}</p>}
      <div className="dc-inline">
        <button type="button" className="dc-btn" disabled={busy} onClick={ctx.saveTreatmentPlan}>Save plan</button>
        <button type="button" className="dc-btn is-navy" disabled={busy || currentShared || dirty || !saved || saved.data.format !== data.format} onClick={sign}>
          <CheckCheck size={16} aria-hidden="true" />{signing ? 'Signing…' : lastShared ? 'Sign and share updated report' : 'Sign and share with patient'}
        </button>
      </div>
      {history.length > 0 && <details className="dc-tx-history">
        <summary>Save history <span>Last updated <time dateTime={saved.savedAtUtc}>{formatClinicTimestamp(saved.savedAtUtc)}</time></span></summary>
        <ol>{history.map((entry, index) => <li key={entry.kind + '-' + entry.atUtc + '-' + index}>
          <span>{historyLabels[entry.kind]}</span>
          <time dateTime={entry.atUtc}>{formatClinicTimestamp(entry.atUtc)}</time>
        </li>)}</ol>
      </details>}
    </Card>
    </>}
    {problem && <p className="dc-error" role="alert">{problem}</p>}
  </div>
}
