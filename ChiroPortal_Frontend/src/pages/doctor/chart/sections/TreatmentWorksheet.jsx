import { useId, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { LOCATIONS } from '../complaintLocations'
import { useLocked } from '../lock'
import { worksheetGroups, serviceGroup, serviceSlots } from '../worksheetServices'
import TreatmentServiceRow from './TreatmentServiceRow'
import TreatmentServicePicker from './TreatmentServicePicker'

const columns = {
  location: ['Location'], side: ['Side', ['', 'Left', 'Right', 'Bilateral']],
  pack: ['Ice / heat', ['', 'Ice', 'Cold', 'Heat']], program: ['Program'], angle: ['Angle'], device: ['Device'],
  acuity: ['Acute / chronic', ['', 'Acute', 'Chronic']], intensity: ['Range'], minutes: ['Min', 1440], weight: ['Lb', 10000],
  sets: ['Sets', 1000], reps: ['Reps', 10000], repeat: ['Repeat', 1000], price: ['Unit $', 9999999999.99],
}

function Cell({ field, row, label, disabled, areasId, change }) {
  const [heading, choices] = columns[field]
  const primaryArea = row?.locations?.[0] || { name: '', side: '' }
  const area = field === 'side' || field === 'location'
  const areaField = field === 'location' ? 'name' : 'side'
  const value = area ? primaryArea[areaField] : row?.[field]
  const props = { 'aria-label': heading + ' · ' + label, value: value ?? '', disabled: disabled || !row,
    onChange: e => change(area ? { ...row, locations: [{ ...primaryArea, [areaField]: e.target.value }, ...(row.locations || []).slice(1)] }
      : { ...row, [field]: e.target.value }) }
  if (Array.isArray(choices)) return <select {...props}>{choices.map(option => <option key={option} value={option}>{option || '—'}</option>)}</select>
  if (typeof choices === 'number') return <input {...props} type="number" min={field === 'repeat' ? 1 : 0}
    max={choices} step={field === 'price' ? '0.01' : ['sets','reps','repeat'].includes(field) ? 1 : 'any'} />
  return <input {...props} type="text" list={field === 'location' ? areasId : undefined} maxLength={160} />
}

function WorksheetSlot({ groupKey, slot, row, options, editor }) {
  const { title, fields, formRows } = worksheetGroups[groupKey]
  const { rows, disabled, areasId, expanded, setExpanded, add, replace, remove } = editor
  const label = title + ' ' + slot
  const Row = formRows ? 'fieldset' : 'tr'
  const Column = formRows ? 'div' : 'td'
  const toggleDetails = () => setExpanded(expanded === row.id ? null : row.id)

  return <Row className={formRows ? 'dc-ws-form-row' : undefined}>
    {formRows ? <legend className="sr-only">{label}</legend> : <th scope="row">{slot}</th>}
    {formRows && groupKey !== 'individual' && <span className="dc-ws-slot" aria-hidden="true">{slot}</span>}
    <Column className="dc-ws-procedure">
      {formRows && <span className="dc-ws-field-label" aria-hidden="true">{slot}. Procedure / code</span>}
      {row ? <button type="button" className="dc-ws-line-name" title={row.name}
        aria-expanded={expanded === row.id} onClick={toggleDetails}><strong>{row.code}</strong> {row.name}</button>
        : <select aria-label={'Add ' + label} disabled={disabled || rows.length >= 100 || !options.length} value="" onChange={e => {
          const proc = options.find(p => p.code === e.target.value)
          if (proc) add([proc], null, { worksheetGroup: groupKey, worksheetSlot: slot })
        }}><option value="">Choose…</option>{options.map(p => <option value={p.code} key={p.code}>{p.code} · {p.name}</option>)}</select>}
    </Column>
    {fields.map(key => <Column key={key} className={'dc-ws-cell col-' + key}>
      {formRows && <span className="dc-ws-field-label" aria-hidden="true">{columns[key][0]}</span>}
      <Cell row={row} field={key} label={label} areasId={areasId} disabled={disabled} change={replace}/>
    </Column>)}
    <Column className="dc-ws-actions">{row && <>
      <button type="button" title="Service details" aria-label={'Details for ' + label} aria-expanded={expanded === row.id} onClick={toggleDetails}><ChevronDown size={15}/></button>
      <button type="button" title="Remove service" aria-label={'Remove ' + label} disabled={disabled} onClick={() => remove(row.id)}><X size={15}/></button>
    </>}</Column>
  </Row>
}

export function ServiceBand({ groupKey, editor }) {
  const { title, slots: minimum = 0, fields, formRows } = worksheetGroups[groupKey]
  const { rows, catalog, complaints, expanded, setExpanded, replace } = editor
  const list = rows.filter(row => serviceGroup(row, catalog.find(p => p.code === row.code)) === groupKey)
  const slotMap = serviceSlots(list)
  let length = Math.max(minimum, ...slotMap.keys(), 0)
  if (minimum && length === slotMap.size && length < 100 && rows.length < 100) length++
  if (!length) return null
  const options = catalog.filter(p => groupKey === 'activities' ? !p.dme : serviceGroup(p, p) === groupKey)
  const slots = Array.from({ length }, (_, index) => <WorksheetSlot key={index + 1} slot={index + 1} row={slotMap.get(index + 1)}
    groupKey={groupKey} options={options} editor={editor}/>)

  return <section className={'dc-card dc-ws-band band-' + groupKey} aria-label={title}>
    <div className="dc-card-head"><h2>{title}</h2></div>
    {groupKey === 'activities' && <p className="dc-legend">Choose a procedure to enter details in that row.</p>}
    {formRows ? <div className="dc-ws-form-rows">
      {groupKey !== 'individual' && <div className="dc-ws-form-head" aria-hidden="true">
        <span>#</span><span>Procedure / code</span>{fields.map(key => <span key={key}>{columns[key][0]}</span>)}<span>Actions</span>
      </div>}
      {slots}
    </div> :
      <div className="dc-ws-table-scroll" role="region" tabIndex={0} aria-label={title + ' worksheet'}>
        <table className="dc-ws-table"><thead><tr><th scope="col">#</th><th scope="col" className="dc-ws-procedure">Procedure / code</th>
          {fields.map(key => <th scope="col" key={key} className={'col-' + key}>{columns[key][0]}</th>)}
          <th scope="col" className="dc-ws-actions">Actions</th>
        </tr></thead><tbody>{slots}</tbody></table>
      </div>}
    {list.filter(s => s.id === expanded).map(row => <TreatmentServiceRow key={row.id} service={row} procedure={catalog.find(p => p.code === row.code)}
      complaints={complaints} change={replace} close={() => setExpanded(null)} />)}
  </section>
}

export function ExamChoices({ editor }) {
  const { rows, catalog, changeRows, create, disabled } = editor
  const codes = worksheetGroups.exam.codes
  const isExam = s => serviceGroup(s, catalog.find(p => p.code === s.code)) === 'exam'
  const chosen = rows.filter(isExam)
  const name = useId()
  function exam(code) {
    const others = rows.filter(s => !isExam(s))
    const procedure = catalog.find(p => p.code === code)
    if (procedure && others.length >= 100) return
    changeRows(procedure ? [...others, chosen.find(s => s.code === code) || create(procedure)] : others)
  }
  function toggle(code) {
    const found = rows.filter(s => s.code === code)
    if (found.length) changeRows(rows.filter(s => s.code !== code))
    else if (rows.length < 100) changeRows([...rows, create(catalog.find(p => p.code === code))])
  }
  const check = (code, label) => <label key={code} title={catalog.find(s => s.code === code)?.name}><input type="checkbox"
    disabled={disabled || !catalog.some(p => p.code === code) || (rows.length >= 100 && !rows.some(s => s.code === code))}
    checked={rows.some(s => s.code === code)} onChange={() => toggle(code)} />{label}</label>
  return <section className="dc-card dc-ws-choices" aria-label="Exams and adjustments">
    <div className="dc-ws-code-groups">
      <fieldset disabled={disabled}><legend>Exams</legend>
        <div className="dc-ws-code-list">{codes.map(code => <label key={code} title={catalog.find(p => p.code === code)?.name}>
          <input type="radio" name={name} checked={chosen[0]?.code === code} disabled={!catalog.some(p => p.code === code)}
            onChange={() => exam(code)} />{code}</label>)}</div>
        <label><input type="radio" name={name} checked={!chosen.length} onChange={() => exam('')} />None</label>
      </fieldset>
      <fieldset disabled={disabled}><legend>Adjustments (CMT)</legend>
        <div className="dc-ws-code-list">{worksheetGroups.adjustment.codes.map(code => check(code, code))}</div>
        <div className="dc-ws-quick">{check('97012', 'Add IST')}{check('97750', 'Add PPE · 97750')}</div>
      </fieldset>
    </div>
    <ServiceBand groupKey="exam" editor={editor} /><ServiceBand groupKey="adjustment" editor={editor} />
  </section>
}

export default function TreatmentWorksheet({ rows, changeRows, create, catalog, reference, reload, error, complaints, active, children }) {
  const locked = useLocked()
  const [expanded, setExpanded] = useState(null)
  const areasId = useId()
  const disabled = locked || !active
  function add(procedures, combo, extra = {}) {
    if (disabled || rows.length + procedures.length > 100) return
    changeRows([...rows, ...procedures.map(p => ({ ...create(p), ...extra, ...(combo ? { combinationCode: combo } : {}) }))])
  }
  const editor = { rows, changeRows, create, catalog, complaints, expanded, setExpanded, areasId, disabled, add,
    replace: next => changeRows(rows.map(row => row.id === next.id ? next : row)), remove: id => changeRows(rows.filter(row => row.id !== id)) }
  return <div className="dc-ws">
    <datalist id={areasId}>{LOCATIONS.map(([name]) => <option key={name} value={name} />)}</datalist>
    {error && <p className="dc-error" role="alert">{error} <button type="button" onClick={reload}>Retry catalog</button></p>}
    <div className="dc-ws-opening">
      {children}
      <ExamChoices editor={editor} />
    </div>
    <section className="dc-card dc-ws-catalog" aria-label="Individual and combination codes">
      <div className="dc-card-head"><h2>Individual and combination codes</h2></div>
      {reference ? <TreatmentServicePicker catalog={catalog} combinations={reference.combinations || []} reload={reload}
        remaining={disabled ? 0 : 100 - rows.length} onAdd={(items, combo) => add(items, combo, combo || items[0]?.dme ? {} : { worksheetGroup: 'individual' })} />
        : !error && <p role="status">Loading catalog…</p>}
      <ServiceBand groupKey="individual" editor={editor}/>
    </section>
    <div className="dc-ws-equipment"><ServiceBand groupKey="idd" editor={editor}/><ServiceBand groupKey="equipment" editor={editor}/></div>
    <div className="dc-ws-therapies">
      <ServiceBand groupKey="heat" editor={editor}/><ServiceBand groupKey="stim" editor={editor}/>
    </div>
    <div className="dc-ws-therapies dc-ws-therapy-pair">
      <ServiceBand groupKey="manual" editor={editor}/><ServiceBand groupKey="ultrasound" editor={editor}/>
    </div>
    <ServiceBand groupKey="activities" editor={editor}/>
  </div>
}
