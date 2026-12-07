import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useInsurancePlans } from '../../utils/useApiData'
import SectionPanels from '../../components/SectionPanels'
import InsurancePlanTile from '../../components/InsurancePlanTile'
import InsuranceTrain from '../../components/InsuranceTrain'
import { IN_NETWORK_PLANS } from '../../constants/inNetworkPlans'
import { PAYMENT_INTRO, PAYMENT_METHODS } from '../../constants/paymentMethods'
import PaymentMethodTile from '../../components/PaymentMethodTile'
import { CLINIC } from '../../constants/clinic'
import PhoneNumber from '../../components/PhoneNumber'

const FAQS = [
  ['Is chiropractic care covered by insurance?', 'Benefits vary by plan. Contact the clinic to verify your coverage before treatment.'],
  ['Do I need a referral?', 'Please contact the office to confirm any referral requirements for your insurance plan.'],
  ['What if my claim is denied?', 'Contact the office with your billing question so staff can review the information with you.'],
  ['When is payment due?', 'Please contact the office to confirm your fees, payment timing, and payment options.'],
]

export default function Insurance() {
  // The companies come from the InsurancePlans table (GET api/insurance-plans), the same list patients pick from when signing up
  const { data: receivedPlans, loading } = useInsurancePlans()
  const plans = receivedPlans.filter((plan) => plan.name && !plan.name.startsWith('['))
  const [params] = useSearchParams()
  const [question, setQuestion] = useState(0)
  return <section className="compact-page sectioned-page">
    <div className="page-heading"><p className="eyebrow">Before your visit</p><h1>Insurance &amp; payment</h1></div>
    <SectionPanels initial={params.get('panel') === 'payment' ? 'payment' : 'coverage'} label="Insurance information" items={[
      { id: 'coverage', label: 'Insurance we accept', blocks: [
        <p key="intro" className="insurance-intro">This is the current list of insurance we accept. Contact the office if yours is not listed.</p>,
        plans.length
          ? <InsuranceTrain key="train" plans={plans} />
          : <p key="none" role="status">{loading ? 'Loading the list…' : 'The list could not be loaded right now. Please call the office.'}</p>,
        <div key="in-network" className="in-network">
          <h2>We are In-Network providers for the following commercial and government insurance plans:</h2>
          <ul className="in-network-logos">{IN_NETWORK_PLANS.map((plan) => <InsurancePlanTile key={plan.name} name={plan.name} logo={plan.logo} className="in-network-logo" />)}</ul>
        </div>,
        <p key="call">Don’t see your plan? Call <PhoneNumber className="text-link" plainClassName="phone-text" /> and we will check your coverage.</p>,
      ] },
      { id: 'payment', label: 'Payment', blocks: [
        <div key="intro" className="payment-intro">{PAYMENT_INTRO.map((line) => <p key={line}>{line}</p>)}</div>,
        <div key="methods" className="payment-methods">
          <h2>Payment methods accepted</h2>
          <ul>{PAYMENT_METHODS.map((method) => <PaymentMethodTile key={method.name} method={method} />)}</ul>
        </div>,
        <p key="call">Questions about paying? Call <PhoneNumber className="text-link" plainClassName="phone-text" />.</p>,
      ] },
      { id: 'questions', label: 'Billing questions', blocks: [
        <label key="question">Choose a question<select className="input" value={question} onChange={(event) => setQuestion(Number(event.target.value))}>{FAQS.map(([title], index) => <option key={title} value={index}>{title}</option>)}</select></label>,
        <h2 key="question-heading">{FAQS[question][0]}</h2>,
        <div key="answer" className="information-card" aria-live="polite"><p>{FAQS[question][1]}</p></div>,
        <a key="email" href={'mailto:' + CLINIC.email} className="text-link">{CLINIC.email}</a>,
      ] },
    ]} />
  </section>
}
