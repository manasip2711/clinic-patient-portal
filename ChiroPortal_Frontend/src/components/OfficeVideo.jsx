import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Play, X } from 'lucide-react'

const VIDEO_ID = ''   // the clinic's "Welcome to the Office" video ID on YouTube (empty in the portfolio version)
const TITLE = 'Welcome to the Office'

/* The "Welcome to the Office" video on the home page (under the doctor's details).
   The page shows only a "Welcome to the Office" button (no picture). Pressing it plays the video LARGE in a pop-up,
   so it is easy to watch even where the home page has little room (the pop-up is placed on the page body,
   so the small video box around the button cannot squeeze it). YouTube is loaded only after Play
   (the page opens faster and YouTube sets no cookies until then). */
export default function OfficeVideo() {
  const [open, setOpen] = useState(false)
  const closeRef = useRef(null)
  const startRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    closeRef.current?.focus()
    const onKey = (event) => { if (event.key === 'Escape') { setOpen(false); startRef.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => { setOpen(false); startRef.current?.focus() }

  return <div className="office-video">
    <button ref={startRef} type="button" className="btn-primary office-video-button" onClick={() => setOpen(true)} aria-label={`Play the video: ${TITLE}`}>
      <Play size={18} fill="currentColor" aria-hidden="true" />{TITLE}
    </button>
    {open && createPortal(<div className="office-video-popup" role="dialog" aria-modal="true" aria-label={TITLE} onClick={(event) => { if (event.target === event.currentTarget) close() }}>
      <div className="office-video-popup-box">
        <div className="office-video-popup-head">
          <h2>{TITLE}</h2>
          <button ref={closeRef} type="button" onClick={close} className="office-video-close"><X size={22} aria-hidden="true" />Close</button>
        </div>
        <div className="office-video-player">
          {VIDEO_ID ? <iframe src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0`} title={TITLE}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /> : <p className="p-6 text-center text-lg">Add the clinic's YouTube video ID in OfficeVideo.jsx to show the welcome video here.</p>}
        </div>
      </div>
    </div>, document.body)}
  </div>
}
