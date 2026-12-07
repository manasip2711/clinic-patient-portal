import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useServices } from '../../utils/useApiData'
import ServiceIcon from '../../components/ServiceIcon'
import SectionPanels from '../../components/SectionPanels'
import { CLINIC } from '../../constants/clinic'
import { viewHref } from '../../constants/navigation'
import PhoneNumber from '../../components/PhoneNumber'

const CATEGORIES = [['all', 'All services'], ['pain', 'Pain relief'], ['sports', 'Sports & rehab'], ['wellness', 'Posture & wellness']]
const CONDITIONS = ['Low back pain', 'Neck pain & stiffness', 'Sciatica', 'Tension headaches', 'Sports strains & sprains', 'Shoulder pain', 'Posture strain', 'Joint stiffness', 'Overuse injuries']
const PROCESS = [['Consultation', 'We talk through your history, symptoms and goals.'], ['Exam', 'A physical and movement exam assesses your concerns.'], ['Treatment', 'Adjustments and therapy, explained before every step.'], ['Home plan', 'Exercises and habits that keep progress going.']]

export default function Services() {
  const { data: services, loading } = useServices()
  const [category, setCategory] = useState('all')
  const [selectedId, setSelectedId] = useState('')
  const shown = category === 'all' ? services : services.filter((service) => service.category === category)
  const detail = shown.find((service) => String(service.id) === selectedId) ?? shown[0]
  return <section className="compact-page sectioned-page" aria-busy={loading}>
    <div className="page-heading"><p className="eyebrow">How can we help?</p><h1>Chiropractic services</h1></div>
    <SectionPanels label="Service information" items={[
      { id: 'care', label: 'Our services', blocks: [
        <p key="intro">Every plan starts with an exam and your goals.</p>,
        <div key="choices" className="compact-form-grid">
          <label>Care category<select className="input" value={category} onChange={(event) => { setCategory(event.target.value); setSelectedId('') }}>{CATEGORIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Service<select className="input" value={detail ? String(detail.id) : ''} onChange={(event) => setSelectedId(event.target.value)}>{shown.map((service) => <option key={service.id} value={service.id}>{service.title}</option>)}</select></label>
        </div>,
        detail ? <div key="detail" className="information-card"><ServiceIcon category={detail.category} size={24} /><h2>{detail.title}</h2><p>{detail.description}</p></div> : <p key="empty">No services are listed. Please call the clinic.</p>,
        detail && <div key="actions" className="inline-actions"><Link to={viewHref('sign-in', { next: 'book', service: String(detail.id) })} className="btn-primary">Book a visit</Link><Link to={viewHref('insurance')} className="text-link">Check your plan</Link></div>,
      ].filter(Boolean) },
      // One block, so all the conditions always stay together on one page (on every screen size)
      { id: 'conditions', label: 'Common concerns', blocks: [
        <div key="conditions" className="condition-panel">
          <h2>Common conditions</h2>
          <ul className="condition-list condition-grid">{CONDITIONS.map((condition) => <li key={condition}>{condition}</li>)}</ul>
          <PhoneNumber className="text-link" plainClassName="phone-text">Not listed? Call {CLINIC.phone}</PhoneNumber>
        </div>,
      ] },
      // One block, so the 4 steps always stay together on one page (on every screen size)
      { id: 'plan', label: 'Your care plan', blocks: [
        <div key="plan" className="condition-panel">
          <h2>How a treatment plan works</h2>
          <ol className="process-list plan-grid">{PROCESS.map(([title, text], index) => <li key={title}><span className="step-number">{index + 1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
        </div>,
      ] },
    ]} />
  </section>
}
