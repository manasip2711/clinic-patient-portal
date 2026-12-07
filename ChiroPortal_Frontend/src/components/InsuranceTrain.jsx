import { useState } from 'react'
import { Pause, Play } from 'lucide-react'
import InsurancePlanTile from './InsurancePlanTile'

/* "Running train": every insurance company from the InsurancePlans table slides slowly from right to left in one row.
   The row is shown twice, end to end, so the loop has no gap (the copy is hidden from screen readers).
   It stops while the mouse is on it or a key is on it, has a Pause button, and stands still for visitors whose
   device asks for less motion (then the names wrap into rows instead). */
export default function InsuranceTrain({ plans }) {
  const [paused, setPaused] = useState(false)
  const seconds = Math.max(40, plans.length * 2.5)   // about 2.5 seconds per company
  const row = (copy) => <ul className="insurance-train-row" aria-hidden={copy || undefined} aria-label={copy ? undefined : 'Insurance companies we accept'}>
    {plans.map((plan) => <InsurancePlanTile key={plan.id} name={plan.name} withName loading="eager" className="insurance-train-item" />)}
  </ul>
  return <div className={paused ? 'insurance-train is-paused' : 'insurance-train'}>
    <div className="insurance-train-window" tabIndex={0} aria-label="Insurance companies we accept (moving list)">
      <div className="insurance-train-track" style={{ animationDuration: seconds + 's' }}>{row(false)}{row(true)}</div>
    </div>
    <button type="button" className="insurance-train-pause" onClick={() => setPaused(!paused)} aria-pressed={paused}>
      {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}{paused ? 'Play' : 'Pause'}
    </button>
  </div>
}
