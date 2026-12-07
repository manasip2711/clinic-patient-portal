import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarPlus, ExternalLink, X } from 'lucide-react'
import { BTN_NAVY, BTN_GHOST } from '../signup/ui'

/* "Book" button for online booking in Acuity Scheduling.
   Acuity opens in a NEW tab and has no "back to the website" button (only an X in its top right corner),
   so first a short message tells the patient how to come back here. Then "Open the booking page" opens Acuity.
   (The page the patient comes back to reloads their visits by itself.) */
export default function AcuityBookButton({ url, className = '', children }) {
  const [open, setOpen] = useState(false)
  const firstRef = useRef(null)
  const startRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    firstRef.current?.focus()
    const onKey = (event) => { if (event.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  function close() { setOpen(false); startRef.current?.focus() }

  return <>
    <button ref={startRef} type="button" onClick={() => setOpen(true)} className={`${BTN_NAVY} ${className}`}>
      <CalendarPlus size={22} aria-hidden />{children}
    </button>
    {open && createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(15,39,71,.75)] p-4" role="dialog" aria-modal="true" aria-labelledby="acuity-help-title"
        onClick={(event) => { if (event.target === event.currentTarget) close() }}>
        <div className="flex max-h-full w-full max-w-[620px] flex-col gap-4 overflow-auto rounded-2xl bg-white p-[clamp(18px,3dvh,28px)] text-navy-800 shadow-xl">
          <h2 id="acuity-help-title" className="text-[clamp(22px,3.4dvh,30px)] font-bold leading-tight">Booking opens in a new page</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-7 text-[clamp(17px,2.5dvh,21px)] leading-snug">
            <li>Choose your visit, day and time on the booking page.</li>
            <li>When you see that your appointment is confirmed, click the <b className="whitespace-nowrap">X in the top right corner</b> of the booking page, or close that tab.</li>
            <li>You will be back here, and your visit will show under <b>My appointments</b>.</li>
          </ol>
          <div className="flex flex-wrap justify-end gap-3">
            <button ref={firstRef} type="button" onClick={close} className={BTN_GHOST}><X size={22} aria-hidden />Not now</button>
            <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={BTN_NAVY}>
              <ExternalLink size={22} aria-hidden />Open the booking page
            </a>
          </div>
        </div>
      </div>, document.body)}
  </>
}
