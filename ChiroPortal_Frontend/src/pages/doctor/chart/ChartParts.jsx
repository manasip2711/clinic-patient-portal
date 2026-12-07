import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { MiniChoices } from './sections/examParts'
import { REGIONS, ROM_PAIN } from './chartData'
import { useLocked } from './lock'

// Building blocks shared by every section of the Patient details menu.
// A section is a list of cards; a card holds fields, a choice grid, a table or an "add" box.

export function Pill({ tone = 'doc', children }) {
  return <span className={'dc-pill is-' + tone}>{children}</span>
}

/** A white card with a title, an optional badge and an optional action button (for example Remove). */
export function Card({ title, badge, tone = 'doc', action, legend, note, children, id }) {
  const locked = useLocked()
  return <section className="dc-card" id={id}>
    {(title || badge || action) && <div className="dc-card-head">
      {title && <h2>{title}</h2>}
      <span className="dc-card-tools">
        {badge && <Pill tone={tone}>{badge}</Pill>}
        {action && <button type="button" className="dc-btn is-small" disabled={locked && !action.always} onClick={action.onClick}>{action.icon ?? <X size={16} aria-hidden="true" />}{action.label}</button>}
      </span>
    </div>}
    {legend && <p className="dc-legend">{legend}</p>}
    {children}
    {note && <p className="dc-note">{note}</p>}
  </section>
}

/* Field descriptions are made with the helpers in fields.js: { k, label, type, options, hint, unit, full, wide, value }. */
export function Field({ field, value, onChange }) {
  const locked = useLocked()
  const label = <span>{field.label}{field.unit && <span className="dc-unit"> · {field.unit}</span>}</span>
  const className = 'dc-field' + (field.full ? ' is-full' : field.wide ? ' is-wide' : '')
  if (field.type === 'check') return <label className={'dc-check' + (field.full ? ' is-full' : '')}><input type="checkbox" disabled={locked} checked={Boolean(value)} onChange={e => onChange(field.k, e.target.checked)} />{field.label}</label>
  if (field.type === 'ro') return <label className={className}>{label}<input type="text" readOnly value={field.value ?? ''} className="is-readonly" /></label>
  if (field.type === 'select') return <label className={className}>{label}<select aria-label={field.label} disabled={locked} value={value ?? field.options[0]} onChange={e => onChange(field.k, e.target.value)}>{field.options.map(option => <option key={option} value={option}>{option || 'Not reported'}</option>)}</select></label>
  if (field.type === 'area') return <label className={className}>{label}<textarea aria-label={field.label} rows={3} disabled={locked} placeholder={field.hint} value={value ?? ''} onChange={e => onChange(field.k, e.target.value)} /></label>
  return <label className={className}>{label}<input aria-label={field.label} type={field.type ?? 'text'} disabled={locked} placeholder={field.hint} value={value ?? ''} min={field.type === 'number' ? field.min ?? 0 : undefined} max={field.max} step={field.type === 'number' ? 'any' : undefined} onChange={e => onChange(field.k, e.target.value)} /></label>
}

/** A grid of fields bound to one object: value[field.k]. onChange gets the whole new object. compact = the smaller Examination layout. */
export function Fields({ fields, value = {}, onChange, compact = false }) {
  return <div className={'dc-fields' + (compact ? ' is-compact' : '')}>{fields.map(field => <Field key={field.k} field={field} value={value[field.k]} onChange={(k, v) => onChange({ ...value, [k]: v })} />)}</div>
}

/**
 * Rows of small choices, for example T / S / N / P for left and right, the left and right groups side by side.
 * rows: [{ label } | { section } | { label, single: true }]; value: { [label]: { Left, Right } | { Result } }.
 * Click the chosen letter again to clear it. columns = 2 puts the rows in two columns on wide screens.
 */
export function ChoiceRows({ rows, options, value = {}, onChange, columns = 1 }) {
  const name = useId(), locked = useLocked()
  // Alternate row shading, starting again under each group heading.
  const striped = []
  let count = 0
  for (const row of rows) { if (row.section) { count = 0; striped.push(false) } else striped.push(count++ % 2 === 0) }
  return <div className={'dc-choice-rows' + (columns === 2 ? ' is-two' : '')}>{rows.map((row, index) => {
    if (row.section) return <h3 key={'s' + index}>{row.section}</h3>
    const sides = row.single ? ['Result'] : ['Left', 'Right']
    const current = value[row.label] ?? {}
    return <div className={'dc-choice-row' + (striped[index] ? ' is-striped' : '')} key={row.label}>
      <span className="dc-choice-label">{row.label}</span>
      {sides.map(side => <fieldset key={side}>
        <legend>{row.label} {side}</legend>
        {!row.single && <span className="dc-choice-side" aria-hidden="true">{side}</span>}
        {options.map(option => <label key={option}>
          <input type="radio" disabled={locked} name={name + index + side} checked={current[side] === option} onChange={() => {}}
            onClick={() => onChange({ ...value, [row.label]: { ...current, [side]: current[side] === option ? '' : option } })} />
          {option}
        </label>)}
      </fieldset>)}
    </div>
  })}</div>
}

/** Range of motion table (compact). rows: [[movement, normal]]; value: { [movement]: { deg, pain, note } }. */
export function RomTable({ rows, value = {}, onChange }) {
  const locked = useLocked()
  const set = (move, key, next) => onChange({ ...value, [move]: { ...(value[move] ?? {}), [key]: next } })
  return <div className="dc-table-wrap dc-movement-rom"><table className="dc-table is-compact">
    <thead><tr><th>Movement</th><th>Deg.</th><th>Normal</th><th>Pain (P)</th><th>Note</th></tr></thead>
    <tbody>{rows.map(([move, normal]) => {
      const row = value[move] ?? {}
      return <tr key={move}>
        <td className="is-name">{move}</td>
        <td><span className="dc-rom-field-label" aria-hidden="true">Degrees</span><input type="number" disabled={locked} min="0" max="360" aria-label={move + ' degrees'} value={row.deg ?? ''} onChange={e => set(move, 'deg', e.target.value)} /></td>
        <td className="is-muted"><span className="dc-rom-field-label" aria-hidden="true">Normal</span>/{normal}</td>
        <td><span className="dc-rom-field-label" aria-hidden="true">Pain</span><MiniChoices options={ROM_PAIN} titles={{ No: 'No pain', Yes: 'Pain' }}
          label={move + ' pain'} value={row.pain === 'Yes · end range' ? 'Yes' : row.pain}
          onChange={choice => set(move, 'pain', choice || 'Not assessed')} /></td>
        <td><span className="dc-rom-field-label" aria-hidden="true">Note</span><input type="text" disabled={locked} aria-label={move + ' note'} placeholder="P:" value={row.note ?? ''} onChange={e => set(move, 'note', e.target.value)} /></td>
      </tr>
    })}</tbody>
  </table></div>
}

/** Dashed box with a short line and a navy + button. With withRegion it shows the "Add a region" dropdown. */
export function AddBox({ title, text: line, label, onAdd, withRegion = false, disabled = false, badge, tone, note, regions = REGIONS, regionSelectRef }) {
  const [region, setRegion] = useState('')
  const locked = useLocked()
  return <Card title={title} badge={badge} tone={tone} note={note}>
    <div className="dc-add">
      <p>{line}</p>
      {withRegion && <label className="dc-add-region">Add a region<select ref={regionSelectRef} disabled={locked} value={region} onChange={e => setRegion(e.target.value)}><option value="">Choose a region…</option>{regions.map(option => <option key={option} value={option}>{option || 'Not reported'}</option>)}</select></label>}
      <button type="button" className="dc-btn is-navy" disabled={disabled || locked || (withRegion && regions !== REGIONS && !region)} onClick={() => { onAdd(region); setRegion('') }}><Plus size={18} aria-hidden="true" />{label}</button>
    </div>
  </Card>
}

/** Centered dialog over the page (document viewer, report viewer, check-in popup). */
export function Modal({ labelledBy, onClose, wide = false, children }) {
  return <div className="dc-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }} onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <section role="dialog" aria-modal="true" aria-labelledby={labelledBy} className={'dc-dialog' + (wide ? ' is-wide' : '')}>{children}</section>
  </div>
}
