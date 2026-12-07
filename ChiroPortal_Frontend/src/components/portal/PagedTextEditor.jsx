import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

function splitPages(value, columns, rows) {
  const pages = []; let text = '', column = 0, row = 0
  for (const char of Array.from(value)) {
    if (row >= rows) { pages.push(text); text = ''; column = 0; row = 0 }
    text += char
    if (char === '\n') { row++; column = 0 } else if (++column >= columns) { row++; column = 0 }
  }
  pages.push(text)
  return pages
}
export default function PagedTextEditor({ value, onChange, label, disabled = false, maxLength = 16000, placeholder = '' }) {
  const text = useRef(null)
  const [geometry, setGeometry] = useState({ columns: 24, rows: 3 }), [page, setPage] = useState(0)
  useLayoutEffect(() => {
    const measure = () => { const element = text.current; const columns = Math.max(8, Math.floor((element.clientWidth - 24) / 19)); const rows = Math.max(1, Math.floor((element.clientHeight - 20) / 27)); setGeometry(old => old.columns === columns && old.rows === rows ? old : { columns, rows }) }
    const observer = new ResizeObserver(measure); observer.observe(text.current); measure(); return () => observer.disconnect()
  }, [])
  const pages = splitPages(value || '', geometry.columns, geometry.rows), current = Math.min(page, pages.length), pageValue = pages[current] ?? ''
  return <div className="paged-text-editor"><textarea ref={text} aria-label={label} rows={3} disabled={disabled} value={pageValue} placeholder={placeholder} maxLength={Math.max(0, Math.min(geometry.columns * geometry.rows, maxLength - (value.length - pageValue.length)))} onChange={e => { const next = [...pages]; next[current] = e.target.value; onChange(next.join('')) }} /><div className="text-editor-controls"><button type="button" disabled={!current} aria-label={'Previous page of ' + label} onClick={() => setPage(current - 1)}><ChevronLeft size={20} /></button><span>{current + 1} / {Math.max(pages.length, current + 1)}</span><button type="button" disabled={disabled ? current >= pages.length - 1 : !pageValue || value.length >= maxLength && current >= pages.length - 1} aria-label={'Next page of ' + label} onClick={() => setPage(current + 1)}><ChevronRight size={20} /></button><small>{value.length} / {maxLength}</small></div></div>
}
