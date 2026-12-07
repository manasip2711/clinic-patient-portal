import { useId } from 'react'
import { SOAP_MEASURES } from './soapMeasures'
import './soap-objective.css'

const mobilitySites = [
  'Cervical left', 'Cervical right',
  'Upper thoracic P/A', 'Upper thoracic A/P',
  'Lower thoracic P/A', 'Lower thoracic A/P',
  'Lumbar left', 'Lumbar right',
  'Pelvis left', 'Pelvis right',
  'Sacrum midline', 'Extremity left', 'Extremity right',
]
const trendFields = [['cervical', 'Cervical findings'], ['lumbar', 'Lumbar findings']]
const textFields = [['examFindings', 'Examination findings'], ['imaging', 'Imaging findings']]
const trends = ['Improved', 'Unchanged', 'Worse']
const adjustmentCodes = ['NM', 'NC', 'SC', 'EC']
const pnfReadings = Array.from({ length: 23 }, (_, i) => 50 + 5 * i)
const recorded = value => value != null && String(value).trim() !== ''
const siteLabel = site => site.replace(/^Pelvis /, 'Ilium ')
const clinicDate = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium' })

function MeasureInput({ field, label, today, hasFlexReadings, pnfList, onChange }) {
  const inputProps = {
    'aria-label': label + ' this visit',
    value: today[field] ?? '',
    onChange: event => onChange(field, event.target.value),
  }
  if (field === 'flexDone') return <select {...inputProps}>
    <option value="">Not recorded</option>
    <option>Performed</option>
    <option disabled={hasFlexReadings}>Not performed</option>
  </select>
  const isPnf = field.startsWith('pnf')
  return <input {...inputProps} type="number" step="1" list={isPnf ? pnfList : undefined}
    min={isPnf ? -2147483648 : -32768} max={isPnf ? 2147483647 : 32767}
    disabled={!isPnf && today.flexDone === 'Not performed' && !hasFlexReadings}/>
}

function Measures({ daily, onChange }) {
  const pnfList = useId()
  const today = daily.measures || {}
  const previous = daily.previousMeasures?.measures || {}
  const previousDate = Date.parse(daily.previousMeasures?.visitStartedAtUtc)
  const compare = Boolean(onChange || Object.keys(previous).length)
  const visible = SOAP_MEASURES.filter(([key]) => onChange || recorded(today[key]) || recorded(previous[key]))
  const hasFlexReadings = ['flex1', 'flex2', 'flex3'].some(key => recorded(today[key]))
  const setMeasure = (key, value) => onChange({ ...daily, measures: { ...today, [key]: value } })
  if (!visible.length) return null
  return <><table className="soap-measures">
    <caption>Hamstring PNF and sit-and-reach flexibility</caption>
    <thead><tr><th scope="col">Measure</th>{compare && <th scope="col">Previous signed visit
      {Number.isFinite(previousDate) && <small>{clinicDate.format(previousDate)}</small>}</th>}<th scope="col">This visit</th></tr></thead>
    <tbody>{visible.map(([key, label]) => <tr key={key}>
      <th scope="row">{label}</th>
      {compare && <td>{recorded(previous[key]) ? previous[key] : 'Not recorded'}</td>}
      <td>{onChange
        ? <MeasureInput field={key} label={label} today={today} hasFlexReadings={hasFlexReadings} pnfList={pnfList} onChange={setMeasure}/>
        : (recorded(today[key]) ? today[key] : 'Not recorded')}</td>
    </tr>)}</tbody>
  </table>
    {onChange && <datalist id={pnfList}>{pnfReadings.map(reading => <option key={reading} value={reading}/>)}</datalist>}
  </>
}

function Mobility({ daily, onChange }) {
  const mobility = daily.mobility || {}
  const entries = Object.entries(mobility).filter(([, value]) => recorded(value))
  if (!onChange) {
    if (!entries.length) return null
    return <section><h3>Joint mobility</h3><div className="soap-values">{entries.map(([site, code]) =>
      <div key={site}><b>{siteLabel(site)}</b><span>{code}</span></div>
    )}</div></section>
  }
  // Earlier notes can record a thoracic direction without an upper or lower level.
  const sites = mobilitySites.concat(entries.map(([site]) => site).filter(site => !mobilitySites.includes(site)))
  return <details className="soap-mobility">
    <summary>Joint mobility{entries.length ? ' (' + entries.length + ' recorded)' : ''}</summary>
    <div className="soap-grid">{sites.map(site => {
      const value = mobility[site] || ''
      return <label key={site} className="dc-field">{siteLabel(site)}<select value={value}
        onChange={e => onChange({ ...daily, mobility: { ...mobility, [site]: e.target.value } })}>
        <option value="">Not recorded</option>
        {value && !adjustmentCodes.includes(value) && <option value={value}>{value}</option>}
        {adjustmentCodes.map(code => <option key={code} value={code}>{code}</option>)}
      </select></label>
    })}</div>
  </details>
}

export default function SoapObjective({ daily, onChange }) {
  if (!daily) return null
  return <div className="soap-details">
    <Measures daily={daily} onChange={onChange}/>
    {onChange ? <>
      {trendFields.map(([key, label]) => <fieldset className="soap-choices" key={key}><legend>{label}</legend>
        <div>{trends.map(trend => <button type="button" key={trend} aria-pressed={daily[key] === trend}
          onClick={() => onChange({ ...daily, [key]: daily[key] === trend ? '' : trend })}>{trend}</button>)}</div>
      </fieldset>)}
      <div className="soap-grid">{textFields.map(([key, label]) => <label className="dc-field" key={key}>{label}
        <textarea rows={3} maxLength={5000} value={daily[key] || ''}
          onChange={e => onChange({ ...daily, [key]: e.target.value })}/>
      </label>)}</div>
    </> : <div className="soap-values">{[...trendFields, ...textFields].filter(([key]) => recorded(daily[key])).map(([key, label]) =>
      <div key={key}><b>{label}</b><span>{daily[key]}</span></div>
    )}</div>}
    <Mobility daily={daily} onChange={onChange}/>
  </div>
}
