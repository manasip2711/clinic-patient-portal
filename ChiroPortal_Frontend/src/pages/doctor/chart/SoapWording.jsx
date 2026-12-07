import { useState } from 'react'
import catalog from './soapWordingCatalog.json'

const titles = { S: 'Subjective', O: 'Objective', P: 'Plan' }

// Only clinic templates matched to the supplied workbooks are offered. No patient data
// is used to select wording, and a preview does not change the visit narrative.
export default function SoapWording({ part, onApply, narrative = '' }) {
  const [choice, setChoice] = useState('')
  const groups = catalog[part]
  if (!groups || !onApply) return null

  const text = Object.values(groups).find(options => Object.hasOwn(options, choice))?.[choice]
  const nextLength = (narrative.trimEnd().length ? narrative.trimEnd().length + 1 : 0) + (text?.length || 0)
  const tooLong = nextLength > 16000
  const insert = () => {
    if (!text || tooLong) return
    onApply(text)
    setChoice('')
  }

  return <details className="soap-mobility">
    <summary>{titles[part]} wording</summary>
    <div className="soap-details">
      <label className="dc-field">Clinic wording for {titles[part]}
        <select value={choice} onChange={event => setChoice(event.target.value)}>
          <option value="">Choose wording to preview</option>
          {Object.entries(groups).map(([group, options]) => <optgroup key={group} label={group}>
            {Object.keys(options).map(label => <option key={label}>{label}</option>)}
          </optgroup>)}
        </select>
      </label>
      {text && <div className="soap-values"><div><b>Wording preview</b><span>{text}</span></div></div>}
      {tooLong && <p role="status">Adding this wording would exceed the 16,000-character limit for {titles[part]}.</p>}
      <button type="button" className="dc-btn" disabled={!text || tooLong} onClick={insert}>Add to {titles[part]}</button>
    </div>
  </details>
}
