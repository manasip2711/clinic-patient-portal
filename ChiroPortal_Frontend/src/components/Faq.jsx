import { useState } from 'react'
import { Plus, Minus } from 'lucide-react'

export default function Faq({ items }) {
  const [open, setOpen] = useState(0)
  return (
    <div className="border-t border-line">
      {items.map(([q, a], i) => {
        const isOpen = open === i
        return (
          <div key={q} className="border-b border-line">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="flex min-h-[72px] w-full items-center justify-between gap-4 text-left text-lg font-semibold text-navy-800"
            >
              {q}
              {isOpen ? <Minus size={20} className="shrink-0 text-muted" aria-hidden /> : <Plus size={20} className="shrink-0 text-muted" aria-hidden />}
            </button>
            {isOpen && <p className="pb-6 pr-12 leading-relaxed text-text-2">{a}</p>}
          </div>
        )
      })}
    </div>
  )
}
