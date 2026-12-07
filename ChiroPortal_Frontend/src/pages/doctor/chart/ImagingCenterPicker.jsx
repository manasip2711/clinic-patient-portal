import { useState } from 'react'
import { MapPin, Save, X } from 'lucide-react'
import { Fields, Modal } from './ChartParts'
import { text } from './fields'
import { useLocked } from './lock'
import { useReference } from './useReference'
import { chartApi, forgetReference } from '../../../utils/doctorChartApi'

const centerFields = [
  text('name', 'Center name'), text('address', 'Street address, city, state and ZIP'),
  text('phone', 'Office phone'), text('recordsFax', 'Records fax'),
  text('schedulingPhone', 'Scheduling phone'), text('schedulingFax', 'Scheduling fax'),
  text('email', 'Referral email or email-to-fax address', '', { type: 'email', full: true }),
]
const blank = Object.fromEntries(centerFields.map(field => [field.k, '']))

export default function ImagingCenterPicker({ value = {}, onChange }) {
  const [revision, setRevision] = useState(0), [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const { data: centers = [], error: loadError } = useReference('imagingCenters', revision)
  const locked = useLocked()
  const directory = centers || []
  const selected = directory.find(c => c.id === value.id || (!value.id && c.name === value.name))
  function choose(center) {
    const { rowVersion: _version, ...snapshot } = center
    onChange(snapshot)
  }
  async function save(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const center = await chartApi.saveImagingCenter(editing)
      choose(center)
      forgetReference('imagingCenters'); setRevision(v => v + 1); setEditing(null)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <div className="dc-stack">
    <div className="dc-inline">
      <label className="dc-field dc-img-center-select">Imaging center
        <select aria-label="Imaging center" disabled={locked} value={selected?.id ?? (value.name ? 'snapshot' : '')} onChange={e => {
          const pick = directory.find(c => c.id === Number(e.target.value))
          if (pick) choose(pick)
          else onChange({})
        }}>
          <option value="">Choose an imaging center…</option>
          {!selected && value.name && <option value="snapshot">{value.name}</option>}
          {directory.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <button type="button" className="dc-btn" disabled={locked} onClick={() => { setEditing({ ...blank }); setError('') }}>Add center</button>
      {value.name && <button type="button" className="dc-btn" disabled={locked} onClick={() => {
        setEditing(selected || { ...blank, ...value, schedulingPhone: value.schedulingPhone || value.phone, schedulingFax: value.schedulingFax || value.fax })
        setError('')
      }}>Edit center</button>}
    </div>
    {loadError && <p className="dc-error" role="alert">{loadError}</p>}
    {value.name && <div className="dc-img-address"><MapPin size={18} aria-hidden="true" /><div><strong>{value.name}</strong>
      <span>{value.address}</span><span>{[value.schedulingPhone || value.phone, (value.schedulingFax || value.fax) && 'Fax ' + (value.schedulingFax || value.fax), value.email].filter(Boolean).join(' · ')}</span>
    </div></div>}
    {editing && <Modal labelledBy="imaging-center-title" onClose={() => !busy && setEditing(null)}>
      <div className="dc-dialog-head"><h2 id="imaging-center-title">{editing.id ? 'Edit imaging center' : 'Add imaging center'}</h2><button type="button" className="dc-btn is-icon" disabled={busy} aria-label="Close center editor" onClick={() => setEditing(null)}><X size={18} /></button></div>
      <form onSubmit={save} className="dc-stack dc-img-center-form"><fieldset disabled={busy || locked}><Fields fields={centerFields} value={editing} onChange={setEditing} /></fieldset>
        {error && <p className="dc-error" role="alert">{error}</p>}
        <button className="dc-btn is-navy" disabled={busy || locked || !editing.name?.trim()}><Save size={16} />{busy ? 'Saving…' : 'Save to center directory'}</button>
      </form>
    </Modal>}
  </div>
}
