import { useId, useState } from 'react'
import ViewportPages from './ViewportPages'

// Keep long content in the same viewport with keyboard-accessible buttons.
export default function SectionPanels({ items, initial, label = 'Sections' }) {
  const [selected, setSelected] = useState(initial ?? items[0].id)
  const prefix = useId()
  const current = items.find((item) => item.id === selected) ?? items[0]
  return <div className="section-panels">
    <label className="panel-select">Section<select className="input" value={current.id} onChange={(event) => setSelected(event.target.value)}>{items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    <div role="group" aria-label={label} className="panel-controls">
      {items.map((item) => <button key={item.id} type="button" id={prefix + item.id}
        aria-pressed={current.id === item.id} aria-controls={prefix + 'content'}
        onClick={() => setSelected(item.id)}>{item.label}</button>)}
    </div>
    <section id={prefix + 'content'} aria-labelledby={prefix + current.id} className="panel-body"><ViewportPages key={current.id} label={current.label} items={current.blocks ?? [current.content]} /></section>
  </div>
}
