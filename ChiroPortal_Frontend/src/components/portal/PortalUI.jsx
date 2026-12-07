import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, AlertCircle, RotateCw } from 'lucide-react'

export function PortalHeading({ eyebrow, title, children }) {
  return <div className="portal-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1></div>{children}</div>
}
export function Notice({ children, error = false }) { return <p className={'portal-notice' + (error ? ' is-error' : '')} role={error ? 'alert' : 'status'}><AlertCircle size={20} aria-hidden="true" />{children}</p> }
export function LoadState({ loading, error, retry }) {
  return <div className="portal-empty">{error ? <><Notice error>{error}</Notice><button className="btn-outline" onClick={retry}><RotateCw size={20} />Try again</button></> : <p role="status">{loading ? 'Loading your records…' : 'Loading your portal…'}</p>}</div>
}
export function Tabs({ items, value, onChange, label }) {
  return <><div className="portal-tabs" role="tablist" aria-label={label}>{items.map(item => <button type="button" role="tab" key={item.id} aria-selected={value === item.id} onClick={() => onChange(item.id)}>{item.icon}{item.label}</button>)}</div><label className="portal-tab-picker">{label}<select value={value} onChange={e => onChange(e.target.value)}>{items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label></>
}
export function Pager({ page, count, onChange, label = 'Pages' }) {
  return <div className="portal-pager" role="group" aria-label={label}><button type="button" className="btn-outline" disabled={page <= 0} onClick={() => onChange(page - 1)}><ChevronLeft size={20} />Back</button><span aria-live="polite">{Math.min(page + 1, count)} of {Math.max(1, count)}</span><button type="button" className="btn-outline" disabled={page >= count - 1} onClick={() => onChange(page + 1)}>Next<ChevronRight size={20} /></button></div>
}
export function PagedCards({ items, render, rowHeight = 64, label = 'Items' }) {
  const root = useRef(null)
  const [capacity, setCapacity] = useState(4)
  const [page, setPage] = useState(0)
  useLayoutEffect(() => {
    const update = () => setCapacity(Math.max(1, Math.floor((root.current.clientHeight - 64) / rowHeight)))
    const observer = new ResizeObserver(update); observer.observe(root.current); update()
    return () => observer.disconnect()
  }, [rowHeight])
  const count = Math.max(1, Math.ceil(items.length / capacity)), current = Math.min(page, count - 1)
  return <div className="portal-paged-cards" ref={root}><div className="portal-paged-rows">{items.slice(current * capacity, (current + 1) * capacity).map(render)}</div>{count > 1 && <Pager page={current} count={count} onChange={setPage} label={label} />}</div>
}
