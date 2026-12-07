import { useId } from 'react'
import { newId } from './chartData'
import SoapObjective from './SoapObjective'
import './daily-soap.css'

const changes = ['Better', 'Same', 'Worse']
const adherence = ['Complete', 'Partially', 'Not at all', 'Not assigned']
const planChoices = ['Continue care', 'Re-examination this visit', 'Re-examination next visit', 'Review report of findings', 'Next phase of care']
const planFields = [
  ['stage', 'Stage of care'], ['goals', 'Goals of care'], ['treatment', 'Treatment instructions'],
  ['homeCare', 'Home care'], ['nextVisit', 'Next visit'], ['scheduling', 'Scheduling'], ['nextReview', 'Re-evaluation date'],
]
const nonempty = value => value !== undefined && value !== null && String(value).trim() !== ''
function Choices({ label, value, options, onChange }) {
  return <fieldset className="soap-choices"><legend>{label}</legend><div>{options.map(opt =>
    <button type="button" key={opt} aria-pressed={value === opt} onClick={() => onChange(value === opt ? '' : opt)}>{opt}</button>)}</div></fieldset>
}
function Value({ label, value }) {
  return nonempty(value) ? <div><b>{label}</b><span>{value}</span></div> : null
}
function ServiceList({ services, editable }) {
  return <section className="soap-services"><h3>Procedures performed today</h3>
    {services.length ? <div className="soap-service-table"><table><caption className="sr-only">Services performed during this visit</caption>
      <thead><tr>{['Procedure', 'Location / side', 'Minutes', 'Unit price', 'Treatment details'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{services.map((s, i) => <tr key={i}><th scope="row"><strong>{s.code}</strong> {s.name}</th>
        <td>{s.location || '—'}</td><td>{nonempty(s.minutes) ? s.minutes : '—'}</td>
        <td>{nonempty(s.price) && Number.isFinite(Number(s.price)) ? Number(s.price).toLocaleString('en-US', {style:'currency', currency:'USD'}) : '—'}</td>
        <td>{[nonempty(s.sets) && s.sets + ' sets', nonempty(s.reps) && s.reps + ' reps', s.details, s.outcome].filter(Boolean).join(' · ') || '—'}</td>
      </tr>)}</tbody></table></div> : <p className="dc-note">{editable ? 'Mark services as Performed in section 5 to include them here.' : 'No performed procedures recorded.'}</p>}
  </section>
}
const painOptions = Array.from({ length: 11 }, (_, i) => i)
function Score({ label, value, onChange }) {
  return <label className="dc-field">{label}<select value={value ?? ''} onChange={e => onChange(e.target.value)}>
    <option value="">Not recorded</option>{painOptions.map(n => <option key={n} value={n}>{n} / 10</option>)}</select></label>
}
export default function DailySoapFields({ part, daily, onChange, currentServices, currentPatientStatement, canRefresh,
  checkPatientStatement, checkingPortal, portalStatus }) {
  const prefix = useId()
  if (!daily) return null
  const readOnly = !onChange
  const change = (name, value) => onChange({ ...daily, [name]: value })
  const complaints = daily.complaints || [], services = daily.services || []
  const update = (idx, field, value) => change('complaints', complaints.map((c, i) => idx === i ? { ...c, [field]: value } : c))
  if (part === 'S') return <section className="soap-details"><h3>Chief complaints</h3>
    {!readOnly && <p className="dc-legend">Pain scale: 0 = no pain, 10 = worst pain. Leave unmeasured scores blank.</p>}
    {complaints.map((c, i) => <div className="soap-complaint" key={c.id || i}>
      <div className="soap-complaint-heading">
        {c.added && !readOnly ? <label className="dc-field">Complaint name<input value={c.name} maxLength={160} onChange={e => update(i, 'name', e.target.value)}/></label> : <h4>{c.name}</h4>}
        {(nonempty(c.previousBefore) || nonempty(c.previousAfter)) && <span className="dc-note">Previous signed note · Before {nonempty(c.previousBefore) ? c.previousBefore + '/10' : '—'} · After {nonempty(c.previousAfter) ? c.previousAfter + '/10' : '—'}</span>}
      </div>
      {readOnly ? <div className="soap-values"><Value label="Side" value={c.side}/>
        <Value label="Before treatment" value={nonempty(c.before) && c.before + ' / 10' || ''}/>
        <Value label="After treatment" value={nonempty(c.after) && c.after + ' / 10' || ''}/>
        <Value label="Change" value={c.change}/><Value label="Home-care adherence" value={c.adherence}/><Value label="Home-care comment" value={c.adherenceReason}/><Value label="Progress" value={c.progress}/>
      </div> : <>
        <div className="soap-grid"><label className="dc-field">Side<select value={c.side || ''} onChange={e => update(i, 'side', e.target.value)}>
          <option value="">Not recorded</option>{['Left','Right','Bilateral','Midline'].map(s => <option key={s}>{s}</option>)}</select></label>
          <Score label="Before treatment" value={c.before} onChange={v => update(i, 'before', v)}/>
          <Score label="After treatment" value={c.after} onChange={v => update(i, 'after', v)}/>
          <label className="dc-field">Home-care adherence<select value={c.adherence || ''} onChange={e => update(i, 'adherence', e.target.value)}>
            <option value="">Not recorded</option>{adherence.map(v => <option key={v}>{v}</option>)}</select></label></div>
        <Choices label={'Change in ' + (c.name || 'symptoms')} value={c.change} options={changes} onChange={v => update(i, 'change', v)}/>
        {(['Partially','Not at all'].includes(c.adherence) || c.adherenceReason) && <label className="dc-field">Home-care comment<input value={c.adherenceReason || ''} maxLength={1000} onChange={e => update(i, 'adherenceReason', e.target.value)}/></label>}
        <label className="dc-field">Progress since last visit<input value={c.progress || ''} maxLength={1000} onChange={e => update(i, 'progress', e.target.value)}/></label>
        {c.added && <button type="button" className="dc-btn" onClick={() => change('complaints', complaints.filter((_, n) => n !== i))}>Remove complaint</button>}
      </>}
    </div>)}
    {!readOnly && <button type="button" className="dc-btn" onClick={() => change('complaints', [...complaints, { id: newId(), added: true, name: '', before: '', after: '' }])}>Add a complaint</button>}
    {(daily.patientStatement || !readOnly) && <div className="soap-patient-statement"><h4>Patient portal entry for this visit</h4>
      <p>{daily.patientStatement || 'No patient statement in this note.'}</p>
      {!readOnly && checkPatientStatement && <button type="button" className="dc-btn" disabled={checkingPortal} onClick={checkPatientStatement}>
        {checkingPortal ? 'Checking…' : 'Check patient portal'}</button>}
      {!readOnly && portalStatus && <p role="status">{portalStatus}</p>}
      {!readOnly && typeof currentPatientStatement === 'string' && currentPatientStatement !== (daily.patientStatement || '') &&
        <><p>{currentPatientStatement || 'The patient cleared the portal entry.'}</p><button type="button" className="dc-btn" onClick={() => change('patientStatement', currentPatientStatement)}>Use current patient statement</button></>}
    </div>}
  </section>
  if (part === 'A') return <><ServiceList services={services} editable={!readOnly}/>
    {!readOnly && canRefresh && JSON.stringify(currentServices) !== JSON.stringify(services) && <button type="button" className="dc-btn" onClick={() => change('services', currentServices)}>Use current performed procedures</button>}</>
  if (part === 'O') return <SoapObjective daily={daily} onChange={onChange}/>
  if (part === 'P' && readOnly) return <div className="soap-values"><Value label="Care decision" value={daily.decision}/>{planFields.map(([k, l]) => <Value key={k} label={l} value={daily[k]}/>)}</div>
  if (part === 'P') return <div className="soap-details"><label className="dc-field">Care decision<select value={daily.decision || ''} onChange={e => change('decision', e.target.value)}>
    <option value="">Not recorded</option>{planChoices.map(v => <option key={v}>{v}</option>)}</select></label>
    <div className="soap-grid">{planFields.map(([k, l]) => <label className="dc-field" key={k} htmlFor={prefix + k}>{l}
      {k === 'nextReview' ? <input id={prefix+k} type="date" value={daily[k] || ''} onChange={e => change(k, e.target.value)}/> :
        <textarea id={prefix+k} rows={2} maxLength={3000} value={daily[k] || ''} onChange={e => change(k, e.target.value)}/>}</label>)}</div>
  </div>
  return null
}
