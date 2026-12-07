import { useId } from 'react'
import { useLocked } from '../lock'
import { STRENGTH_GRADES } from '../chartData'

// Small, dense controls for 3 · Examination: left and right side by side, 28px choice buttons,
// so a whole region fits on one screen like the clinic's RE/NI form.

/** Segmented control (style guide "Selected | Segment"). options: [[value, label]]. */
export function Segmented({ value, onChange, options, label }) {
  return <div className="dc-segmented" role="tablist" aria-label={label}>
    {options.map(([key, text]) => <button key={key} type="button" role="tab" aria-selected={value === key} className={value === key ? 'is-on' : undefined} onClick={() => onChange(key)}>{text}</button>)}
  </div>
}

/** One small button per choice; clicking the chosen one again clears it. multiple = letters can be combined (stored as "TP"). */
export function MiniChoices({ options, value = '', onChange, label, multiple = false, titles = {} }) {
  const locked = useLocked()
  const current = String(value ?? '')
  const isOn = option => multiple ? current.includes(option) : current === option
  function toggle(option) {
    if (!multiple) return onChange(current === option ? '' : option)
    const next = isOn(option) ? current.replace(option, '') : current + option
    onChange(options.filter(letter => next.includes(letter)).join(''))   // keep the form's order
  }
  return <span className={'dc-mini' + (multiple ? ' is-multiple' : '')} role="group" aria-label={label}>
    {options.map(option => <button key={option} type="button" disabled={locked} aria-pressed={isOn(option)} title={titles[option]} onClick={() => toggle(option)}>{option}</button>)}
  </span>
}

/** Rows of left and right letter choices bound to flat keys: item.key + 'L' and item.key + 'R'. */
export function SideLetterRows({ items, options, value = {}, onChange, multiple = true, titles }) {
  return <div className="dc-mini-rows is-two">
    {items.map(item => <div key={item.key} className="dc-mini-row">
      <span className="dc-mini-label">{item.label}</span>
      {['L', 'R'].map(side => <span key={side} className="dc-mini-side"><b aria-hidden="true">{side === 'L' ? 'Left' : 'Right'}</b>
        <MiniChoices options={options} multiple={multiple} titles={titles} label={item.label + (side === 'L' ? ' left' : ' right')}
          value={value[item.key + side]} onChange={next => onChange({ ...value, [item.key + side]: next })} />
      </span>)}
    </div>)}
  </div>
}

/** Rows with one choice each (orthopedic P / N, or a 0-5 score), bound to flat keys. */
export function SingleRows({ items, options, value = {}, onChange, suffix = '', columns = 2, titles }) {
  return <div className={'dc-mini-rows' + (columns === 2 ? ' is-two' : '')}>
    {items.map(item => <div key={item.key} className="dc-mini-row">
      <span className="dc-mini-label">{item.label}</span>
      <MiniChoices options={options} titles={titles} label={item.label} value={value[item.key + suffix]} onChange={next => onChange({ ...value, [item.key + suffix]: next })} />
    </div>)}
  </div>
}

/** Bilateral reflex and strength scores, keyed by movement and anatomical side. */
export function ScoreGrid({ rows, scores, value = {}, onChange, titles }) {
  return <div className="dc-mini-rows is-two">
    {rows.map(row => <div key={row} className="dc-mini-row">
      <span className="dc-mini-label">{row}</span>
      {['Left', 'Right'].map(side => <span key={side} className="dc-mini-side"><b aria-hidden="true">{side}</b>
        <MiniChoices options={scores} titles={titles} label={row + ' ' + side.toLowerCase()} value={value[row]?.[side]}
          onChange={next => onChange({ ...value, [row]: { ...(value[row] ?? {}), [side]: next } })} />
      </span>)}
    </div>)}
  </div>
}

/** The 0-5 grading key, one line. */
export function StrengthKey() {
  return <p className="dc-grade-key">{STRENGTH_GRADES.map(([grade, word, finding]) => <span key={grade} title={finding}><b>{grade}</b> {word}</span>)}</p>
}

/** Region range of motion: degrees, normal and a P (pain) tick per movement. Keys: item.key + 'Deg' / 'Pain'. */
export function RegionRomTable({ groups, value = {}, onChange }) {
  const locked = useLocked(), id = useId()
  return <div className="dc-rom-groups">
    {groups.map(group => <div key={group.title} className="dc-table-wrap"><table className="dc-table is-compact is-rom">
      <thead><tr><th>{group.title}</th><th>Deg.</th><th>Normal</th><th>Pain</th></tr></thead>
      <tbody>{group.items.map(item => <tr key={item.key}>
        <td className="is-name">{item.label}</td>
        <td><input type="number" disabled={locked} min="-90" max="360" aria-label={group.title + ' ' + item.label + ' degrees'} value={value[item.key + 'Deg'] ?? ''}
          onChange={e => onChange({ ...value, [item.key + 'Deg']: e.target.value })} /></td>
        <td className="is-muted">/{item.normal}</td>
        <td><label className="dc-rom-pain"><input type="checkbox" id={id + item.key} disabled={locked} checked={Boolean(value[item.key + 'Pain'])}
          onChange={e => onChange({ ...value, [item.key + 'Pain']: e.target.checked })} /><span aria-hidden="true">P</span><span className="dc-sr">{item.label} pain</span></label></td>
      </tr>)}</tbody>
    </table></div>)}
  </div>
}

/** Compact select bound to one key. */
export function MiniSelect({ label, options, value, onChange, blank = '—' }) {
  const locked = useLocked()
  return <label className="dc-mini-select">{label}
    <select disabled={locked} value={value ?? ''} onChange={e => onChange(e.target.value)}>
      <option value="">{blank}</option>{options.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>
}
