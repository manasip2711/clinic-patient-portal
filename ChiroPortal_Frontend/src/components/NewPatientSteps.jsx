import { Link } from 'react-router-dom'
import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { CLINIC } from '../constants/clinic'
import { viewHref } from '../constants/navigation'

const STEPS = [
  ['Sign in & choose a time', 'Use your clinic account to request a visit, or call ' + CLINIC.phone + '.'],
  ['Prepare for your visit', 'Bring a photo ID, your insurance card, and recent X-rays or MRIs. Ask about intake forms.'],
  ['Consult, exam & plan', 'Discuss your history and concerns with Dr. Demo, then review your treatment plan.'],
]
export default function NewPatientSteps() {
  const [step, setStep] = useState(0)
  return <section className="first-visit" data-step={step} aria-labelledby="first-visit-heading">
    <div className="first-visit-heading">
      <h2 id="first-visit-heading">Your first visit in 3 steps</h2>
      <Link to={viewHref('sign-in', { next: 'book' })} className="first-visit-link">Plan your visit<ArrowRight size={18} aria-hidden="true" /></Link>
    </div>
    <ol className="visit-steps">{STEPS.map(([title, description], index) => <li key={title}>
      <span className="step-number" aria-hidden="true">{index + 1}</span><div><h3>{title}</h3><p>{description}</p></div>
    </li>)}</ol>
    <div className="visit-switch" role="group" aria-label="First-visit steps">
      <button type="button" aria-label="Previous visit step" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
      <span aria-live="polite">{step + 1} of {STEPS.length}</span>
      <button type="button" aria-label="Next visit step" disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
    </div>
  </section>
}
