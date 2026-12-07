import { useId } from 'react'
import { Plus, X } from 'lucide-react'
import { Fields } from '../ChartParts'
import { area, number, select, text } from '../fields'
import { useLocked } from '../lock'
import { LOCATIONS } from '../complaintLocations'
import { exerciseCodes } from '../visitPlan'

const exerciseFields = [number('sets', 'Sets', '', { max: 1000 }), number('reps', 'Repetitions', '', { max: 10000 }),
  number('weight', 'Weight', 'lb', { max: 10000 }), text('angle', 'Angle')]
const techniqueFields = {
  '97010': [select('pack', 'Cold or heat', ['', 'Cold', 'Heat'])],
  '97014': [text('device', 'Stimulation device or setting')],
  'G0283': [text('device', 'Stimulation device or setting')],
  '97124': [text('device', 'Massage device or method')],
  '97139': [text('device', 'Massage device or method')],
  '97035': [select('mode', 'Ultrasound mode', ['', 'Pulsed', 'Continuous']), text('intensity', 'Intensity / range')],
}
const notes = [area('reason', 'Clinical rationale'), area('outcome', 'Service outcome')]
const blankArea = { name: '', side: '' }

export default function TreatmentServiceRow({ service, procedure, complaints, change, close }) {
  const locked = useLocked(), id = useId()
  const areas = service.locations || [], shownAreas = areas.length ? areas : [blankArea]
  const links = service.complaintIds || []
  const set = patch => change({ ...service, ...patch })
  const title = service.name || procedure?.name
  const details = exerciseCodes.includes(service.code) ? exerciseFields : techniqueFields[service.code] || []
  const updateArea = (index, patch) => set({ locations: shownAreas.map((a, i) => i === index ? { ...a, ...patch } : a) })
  return <section id={id} className="dc-tx-line-details" aria-label={title + ' details'}>
      <div className="dc-inline"><h4>{title} · {service.code}</h4>
        <button type="button" className="dc-btn is-xs" aria-label="Close service details" onClick={close}><X size={16}/></button></div>
      <div className="dc-tx-picker"><label className="dc-field">Service status<select disabled={locked} value={service.status} onChange={e => set({ status: e.target.value })}>
        {['Planned','Performed','Deferred'].map(v => <option key={v}>{v}</option>)}</select></label>
        <label className="dc-field">Unit price (USD)<input type="number" min="0" max="9999999999.99" step="0.01" disabled={locked}
          value={service.price ?? ''} onChange={e => set({ price: e.target.value })} /></label></div>
      <datalist id={id + '-areas'}>{LOCATIONS.map(([name]) => <option key={name} value={name} />)}</datalist>
      {shownAreas.map((a, index) => <div key={index} className="dc-tx-picker">
        <label className="dc-field">Body area<input type="text" list={id + '-areas'} disabled={locked} value={a.name} maxLength={160}
          placeholder="Choose or enter a body area" onChange={e => updateArea(index, { name: e.target.value })} /></label>
        <label className="dc-field">Side<select disabled={locked} value={a.side} onChange={e => updateArea(index, { side: e.target.value })}>
          <option value="">Unspecified</option><option>Left</option><option>Right</option><option>Bilateral</option></select></label>
        {areas.length > 0 && <button type="button" className="dc-btn is-xs" disabled={locked} onClick={() => set({ locations: areas.filter((_, i) => i !== index) })}>Remove area</button>}
      </div>)}
      {areas.length > 0 && <div><button type="button" className="dc-btn is-xs" disabled={locked || !areas.at(-1).name || areas.length >= 50}
        onClick={() => set({ locations: [...areas, { ...blankArea }] })}><Plus size={15} />Add body area</button></div>}
      {complaints.length > 0 && <fieldset className="dc-tx-links"><legend>Applies to complaints</legend>{complaints.map(c =>
        <label key={c.id}><input type="checkbox" checked={links.includes(c.id)} disabled={locked} onChange={e =>
          set({ complaintIds: e.target.checked ? [...links, c.id] : links.filter(key => key !== c.id) })} />{c.name}</label>
      )}</fieldset>}
      <Fields compact fields={[text('activity', 'Activity or technique'), number('minutes', 'Time', 'minutes', { max: 1440 }), ...details]}
        value={service} onChange={change} />
      <label className="dc-field">Name on patient report<input type="text" disabled={locked} maxLength={200} value={service.reportName || ''}
        placeholder={procedure?.reportName || title} onChange={e => set({ reportName: e.target.value })} /></label>
      <Fields compact fields={notes} value={service} onChange={change} />
  </section>
}
