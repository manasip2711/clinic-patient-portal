import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { chartApi } from '../../../../utils/doctorChartApi'
import { procedureGroup } from '../visitPlan'
import { useLocked } from '../lock'

const codeEntries = [
  { kind: 'individual', label: 'Individual code', placeholder: 'Choose a procedure', action: 'Add service' },
  { kind: 'combination', label: 'Combination code', placeholder: 'Choose a code', action: 'Add combination', create: 'New combination' },
  { kind: 'equipment', label: 'Equipment (DME)', placeholder: 'Choose equipment', action: 'Add equipment', create: 'New equipment' },
]
const groups = ['Exams and office visits', 'Adjustments', 'Therapies', 'Exercises and activities', 'Other services', 'Equipment']

function ProcedureOptions({ items }) {
  return groups.map(group => {
    const matches = items.filter(item => procedureGroup(item) === group)
    return matches.length > 0 && <optgroup key={group} label={group}>
      {matches.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
    </optgroup>
  })
}

function CatalogForm({ id, equipment, catalog, busy, setBusy, reload, onSaved, onCancel }) {
  const [code, setCode] = useState(''), [name, setName] = useState(''), [price, setPrice] = useState('')
  const [member, setMember] = useState(''), [members, setMembers] = useState([])
  const [error, setError] = useState('')
  const locked = useLocked()
  const valid = code.trim() && (equipment
    ? name.trim() && /^\d+(\.\d{1,2})?$/.test(price) && Number(price) <= 9999999999.99
    : members.length >= 2)
  async function save() {
    if (!valid || busy || locked) return
    setBusy(true)
    setError('')
    try {
      const result = equipment
        ? await chartApi.saveEquipment({ code: code.trim(), name: name.trim(), price: Number(price) })
        : await chartApi.saveTreatmentCombination({ code: code.trim(), procedureCodes: members })
      onSaved(result.code)
    } catch (err) {
      if (err.status === 409) reload()
      setError(err.message)
    } finally { setBusy(false) }
  }
  return <fieldset id={id} className="dc-tx-catalog-form" disabled={busy || locked}>
    <legend>{equipment ? 'New equipment' : 'New combination'}</legend>
    <div className="dc-tx-picker">
      <label className="dc-field">{equipment ? 'Equipment code' : 'Combination name or code'}
        <input type="text" maxLength={equipment ? 30 : 60} value={code} onChange={e => setCode(e.target.value)} /></label>
      {equipment ? <>
        <label className="dc-field">Equipment name<input type="text" maxLength={200} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="dc-field">Default unit price (USD)<input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} /></label>
      </> : <>
        <label className="dc-field">Code to include<select value={member} onChange={e => setMember(e.target.value)}>
          <option value="">Choose a code</option><ProcedureOptions items={catalog.filter(p => !members.includes(p.code))} /></select></label>
        <button type="button" className="dc-btn" disabled={!member || members.length >= 100} onClick={() => {
          setMembers([...members, member]); setMember('')
        }}>Include code</button>
      </>}
    </div>
    {!equipment && members.length < 2 && <p className="dc-legend">Include at least two codes in the combination.</p>}
    {!equipment && members.length > 0 && <ul className="dc-tx-members">{members.map(key => <li key={key}>
      {key} · {catalog.find(p => p.code === key)?.name}
      <button type="button" className="dc-btn is-xs" aria-label={'Remove code ' + key} onClick={() => setMembers(members.filter(m => m !== key))}><X size={15} /></button>
    </li>)}</ul>}
    <div className="dc-inline">
      <button type="button" className="dc-btn is-navy" disabled={!valid} onClick={save}>{busy ? 'Saving…' : 'Save to clinic catalog'}</button>
      <button type="button" className="dc-btn" onClick={onCancel}>Cancel</button>
    </div>
    {error && <p className="dc-error" role="alert">{error}</p>}
  </fieldset>
}

export default function TreatmentServicePicker({ catalog, combinations, onAdd, reload, remaining }) {
  const locked = useLocked(), id = useId()
  const [choices, setChoices] = useState({})
  const [form, setForm] = useState(null), [busy, setBusy] = useState(false)
  const selectCode = (kind, code) => setChoices(previous => ({ ...previous, [kind]: code }))

  return <div className="dc-tx-catalog">
    <div className="dc-tx-code-entries">{codeEntries.map(({ kind, label, placeholder, action, create }) => {
      const combo = kind === 'combination', equipment = kind === 'equipment', choice = choices[kind] || ''
      const options = combo ? combinations : catalog.filter(item => Boolean(item.dme) === equipment)
      const bundle = combo ? combinations.find(item => item.code === choice) : null
      const chosenCodes = combo ? bundle?.procedureCodes || [] : choice ? [choice] : []
      const items = chosenCodes.map(code => catalog.find(p => p.code === code))
      const canAdd = items.length > 0 && items.length <= remaining && items.every(Boolean)
      const selectId = id + '-' + kind

      return <div className="dc-tx-code-entry" key={kind} role="group" aria-labelledby={selectId + '-label'}>
        <div className="dc-tx-code-head">
          <label id={selectId + '-label'} htmlFor={selectId}>{label}</label>
          {create && <button type="button" className="dc-btn is-xs" disabled={locked || busy} aria-expanded={form === kind}
            aria-controls={form === kind ? id + '-editor' : undefined} onClick={() => setForm(form === kind ? null : kind)}>{create}</button>}
        </div>
        <div className="dc-tx-code-input">
          <select id={selectId} disabled={locked || !options.length} value={choice} onChange={e => selectCode(kind, e.target.value)}>
            <option value="">{placeholder}</option>
            {combo ? options.map(item => <option key={item.code} value={item.code}>{item.code}</option>) : <ProcedureOptions items={options}/>}
          </select>
          <button type="button" className="dc-btn is-navy" disabled={locked || !canAdd} onClick={() => {
            onAdd(items, bundle?.code); selectCode(kind, '')
          }}><Plus size={16}/>{action}</button>
        </div>
        {bundle && <p className="dc-legend">{items.map((item, i) => item ? item.code + ' · ' + item.name : chosenCodes[i]).join(' / ')}</p>}
        {items.length > remaining && <p className="dc-error" role="alert">This visit has room for {remaining} more service rows.</p>}
      </div>
    })}</div>
    {form && <CatalogForm key={form} id={id + '-editor'} equipment={form === 'equipment'} catalog={catalog} busy={busy} setBusy={setBusy}
      reload={reload} onCancel={() => setForm(null)} onSaved={code => {
        reload(); selectCode(form, code); setForm(null)
      }}/>}
  </div>
}
