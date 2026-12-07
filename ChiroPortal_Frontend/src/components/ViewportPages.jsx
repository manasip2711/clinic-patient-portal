import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// Pack whole content blocks into the available viewport. Hidden blocks stay
// mounted so form values survive; inert keeps their controls out of Tab order.
export default function ViewportPages({ items, label = 'Content', validateBeforeNext = false }) {
  const rootRef = useRef(null)
  const itemRefs = useRef([])
  const lastAlert = useRef('')
  const [groups, setGroups] = useState([items.map((_, index) => index)])
  const [page, setPage] = useState(0)
  const current = Math.min(page, groups.length - 1)
  const active = groups[current] ?? []

  useLayoutEffect(() => {
    const root = rootRef.current
    const measure = () => {
      const gap = 10
      const heights = itemRefs.current.slice(0, items.length).map((item) => item?.getBoundingClientRect().height ?? 0)
      const total = heights.reduce((sum, height) => sum + height, 0) + Math.max(0, heights.length - 1) * gap
      const available = Math.max(0, root.clientHeight - (total > root.clientHeight + 1 ? 52 : 0))
      root.style.setProperty('--page-space-height', root.clientHeight + 'px')
      const next = []
      let group = [], used = 0
      heights.forEach((height, index) => {
        const required = height + (group.length ? gap : 0)
        if (group.length && used + required > available + 1) {
          next.push(group)
          group = []
          used = 0
        }
        used += height + (group.length ? gap : 0)
        group.push(index)
      })
      if (group.length) next.push(group)
      if (!next.length) next.push([])
      setGroups((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
      const alert = root.querySelector('[role="alert"]')
      const message = alert?.textContent ?? ''
      if (message && message !== lastAlert.current) {
        const index = Number(alert.closest('.viewport-page-item').dataset.index)
        const destination = next.findIndex((group) => group.includes(index))
        if (destination >= 0) setPage(destination)
      }
      lastAlert.current = message
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    itemRefs.current.slice(0, items.length).forEach((item) => item && observer.observe(item))
    measure()
    return () => observer.disconnect()
  }, [items.length])

  const nextPage = () => {
    if (validateBeforeNext) {
      for (const index of active) {
        const fields = itemRefs.current[index]?.querySelectorAll('input, select, textarea') ?? []
        for (const field of fields) if (!field.reportValidity()) return
      }
    }
    setPage(Math.min(groups.length - 1, current + 1))
  }
  const revealInvalid = (event) => {
    const index = Number(event.target.closest('.viewport-page-item')?.dataset.index)
    if (active.includes(index)) return
    event.preventDefault()
    const destination = groups.findIndex((group) => group.includes(index))
    if (destination < 0) return
    const field = event.target
    setPage(destination)
    requestAnimationFrame(() => requestAnimationFrame(() => field.focus()))
  }

  return <div ref={rootRef} className="viewport-pages">
    <div className="viewport-pages-body" onInvalidCapture={revealInvalid}>
      {items.map((item, index) => <div key={index} ref={(element) => { itemRefs.current[index] = element }}
        data-index={index} className={'viewport-page-item' + (active.includes(index) ? ' is-visible' : '')}
        aria-hidden={active.includes(index) ? undefined : true} inert={active.includes(index) ? undefined : true}>{item}</div>)}
    </div>
    {groups.length > 1 && <div className="viewport-page-controls" role="group" aria-label={label + ' pages'}>
      <button type="button" aria-label={'Previous ' + label.toLowerCase() + ' page'} disabled={current === 0} onClick={() => setPage(Math.max(0, current - 1))}><ChevronLeft size={20} aria-hidden="true" /></button>
      <span aria-live="polite">{current + 1} of {groups.length}</span>
      <button type="button" aria-label={'Next ' + label.toLowerCase() + ' page'} disabled={current === groups.length - 1} onClick={nextPage}><ChevronRight size={20} aria-hidden="true" /></button>
    </div>}
  </div>
}
