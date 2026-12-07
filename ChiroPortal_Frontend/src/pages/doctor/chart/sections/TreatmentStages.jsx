import { useEffect, useId, useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { formatDate, newId, STAGES } from '../chartData'
import { useLocked } from '../lock'
import { applyCourse, newCareStage, servicesForStage, stageFrequency, stageSchedule } from '../treatmentCourse'
import { serviceSummary } from '../visitPlan'

export function CourseSummary({ plan }) {
  if (!plan) return <p className="dc-legend">There is no saved plan for this visit.</p>
  const course = plan.course
  const groups = course ? stageSchedule(course) : [{ stage: { name: 'Visit services' } }]
  return <div className="dc-ws-preview">{groups.map(({ stage, first, last }) => {
    const services = course ? servicesForStage(plan, stage.id) : plan.services || []
    return <section key={stage.id || 'visit'}><h4>{stage.name}</h4>
      {first && <p>Visits {first}–{last}{stageFrequency(stage) && ' · ' + stageFrequency(stage)}{stage.length && ' · ' + stage.length + ' ' + stage.unit}</p>}
      {services.length ? <ul>{services.map(s => <li key={s.id}>{serviceSummary(s)}</li>)}</ul> : <p>No services entered.</p>}</section>
  })}{plan.homeCare && <p>Home care · {plan.homeCare}</p>}{plan.nextReview && <p>Next review · {formatDate(plan.nextReview)}</p>}</div>
}

export default function TreatmentStages({ plan, selectedId, selectStage, setPlan, visit, ctx, busy, shared, canCopy, canDelete,
  onAction, onView }) {
  const disabled = useLocked()
  const names = useId()
  const stageList = useRef(null)
  const course = plan.course, schedule = stageSchedule(course)
  const selected = course.stages.find(s => s.id === selectedId)
  const active = course.stages.find(s => s.id === course.activeId)
  const end = schedule.at(-1)?.end
  const updateCourse = next => setPlan(applyCourse(plan, next, visit.visitNumber))
  useEffect(() => {
    const list = stageList.current
    if (!list || list.scrollHeight <= list.clientHeight) return
    const row = list.querySelector('.is-selected')?.getBoundingClientRect()
    if (!row) return
    const bounds = list.getBoundingClientRect()
    const top = bounds.top + list.querySelector('thead').getBoundingClientRect().height
    if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom
    else if (row.top < top) list.scrollTop -= top - row.top
  }, [selectedId])

  function patch(stagePatch) {
    updateCourse({ ...course, stages: course.stages.map(s => s.id === selectedId ? { ...s, ...stagePatch } : s) })
  }
  function addStage() {
    const stage = newCareStage(newId(), 'Stage ' + (course.stages.length + 1))
    updateCourse({ ...course, stages: [...course.stages, stage] }); selectStage(stage.id)
  }
  function removeStage() {
    if (!selected || course.stages.length === 1 || !window.confirm('Remove this stage and its services from this working plan?')) return
    const stages = course.stages.filter(s => s.id !== selected.id)
    updateCourse({ ...course, stages }); selectStage(stages[0].id)
  }
  return <section className="dc-card dc-ws-controls" aria-label="Treatment plan controls">
    <div className="dc-card-head"><h2>Treatment plan</h2>
      {selected && <span className="dc-ws-editing">Editing <strong>{selected.name || 'unnamed stage'}</strong> · {selected.id === active?.id ? 'Current visit' :
        active ? 'Stage services and schedule' : 'Planned visits complete. Extend or add a stage to include this visit.'}</span>}</div>
    <div className="dc-ws-meta">
      <dl className="dc-ws-facts"><div><dt>Visit</dt><dd>{visit.visitNumber}</dd></div>
        <div><dt>Current stage</dt><dd>{active?.name || 'Planned visits complete'}</dd></div>
        <div><dt>End date</dt><dd>{end ? formatDate(end) : '—'}</dd></div></dl>
      <label className="dc-field dc-ws-start">Plan start date<input type="date" disabled={disabled} value={course.startDate}
        onChange={e => updateCourse({ ...course, startDate: e.target.value })}/></label>
    </div>
    <div className="dc-ws-tools"><button type="button" className="dc-btn is-xs" disabled={busy || shared} onClick={() => onAction('new')}>New TX plan</button>
      <button type="button" className="dc-btn is-xs" disabled={busy || shared || !canCopy} onClick={() => onAction('copy')}>Copy TX plan</button>
      <button type="button" className="dc-btn is-xs" onClick={onView}>View TX plan</button>
      <button type="button" className="dc-btn is-xs" disabled={busy || shared || !canDelete} onClick={() => onAction('delete')}>Delete TX plan</button></div>
    <div className="dc-ws-stage-work">
      <div className="dc-ws-stage-index">
        <div className="dc-ws-subhead">
          <h3>Created stages</h3>
          <button type="button" className="dc-btn is-xs" disabled={disabled} onClick={addStage}><Plus size={15}/>Add stage</button>
        </div>
        <div className="dc-ws-stage-list" role="region" aria-label="Created stages" tabIndex={0} ref={stageList}>
          <table>
            <thead><tr><th scope="col">Stage of care</th><th scope="col">Visits</th><th scope="col">Frequency</th></tr></thead>
            <tbody>{schedule.map(({ stage, first, last }) => <tr key={stage.id} className={stage.id === selectedId ? 'is-selected' : ''}>
              <td><button type="button" aria-pressed={stage.id === selectedId} onClick={() => selectStage(stage.id)}>{stage.name || 'Unnamed stage'}</button></td>
              <td>{first === last ? first : first + '–' + last}</td><td>{stageFrequency(stage) || '—'}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>
      {selected && <fieldset className="dc-ws-schedule" disabled={disabled}>
        <legend>Selected stage</legend>
        <datalist id={names}>{STAGES.map(s => <option key={s} value={s}/>)}</datalist>
        <div className="dc-ws-stage-fields">
          <label className="dc-field">Stage name<input type="text" list={names} maxLength={120} value={selected.name} onChange={e => patch({ name: e.target.value })}/></label>
          <label className="dc-field">Number of visits<input type="number" min="1" max="999" step="1" value={selected.visits} onChange={e => patch({ visits: e.target.value })}/></label>
          <label className="dc-field">Frequency<input type="number" min="1" max="999" step="1" value={selected.times} onChange={e => patch({ times: e.target.value })}/></label>
          <label className="dc-field">Times per<select value={selected.per} onChange={e => patch({ per: e.target.value })}>
            <option value="week">Week</option><option value="month">Month</option><option value="day">Day</option></select></label>
          <label className="dc-field">Duration<input type="number" min="1" max="999" step="1" value={selected.length} onChange={e => patch({ length: e.target.value })}/></label>
          <label className="dc-field">Duration unit<select value={selected.unit} onChange={e => patch({ unit: e.target.value })}>
            <option value="weeks">Weeks</option><option value="months">Months</option></select></label>
        </div>
        {selected.frequencyNote && !selected.times && <p className="dc-legend">Recorded frequency · {selected.frequencyNote}</p>}
        {course.stages.length > 1 && <button type="button" className="dc-btn is-xs" onClick={removeStage}><Trash2 size={13}/>Remove stage</button>}
      </fieldset>}
    </div>
    <div className="dc-ws-tools"><button type="button" className="dc-btn is-xs is-navy" disabled={busy} onClick={ctx.scheduleTreatmentPlan}>Sched Appts</button>
      <button type="button" className="dc-btn is-xs" disabled={busy} onClick={() => ctx.openFindings(null)}>View ROF</button>
      <button type="button" className="dc-btn is-xs" onClick={() => ctx.go('2')}>View chief complaints</button>
      <button type="button" className="dc-btn is-xs" onClick={() => ctx.go('1')}>Informed consent</button></div>
    <p className="dc-legend">Save the schedule here. Sched Appts opens Report of Findings for booking.</p>
  </section>
}
