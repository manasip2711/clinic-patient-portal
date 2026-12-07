import { Children } from 'react'
import { viewHref } from '../../constants/navigation'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock, CreditCard, Mail, MapPin, Phone } from 'lucide-react'
import { CLINIC } from '../../constants/clinic'
import { useClinic } from '../../context/ClinicContext'
import { to12h } from '../../utils/formatTime'
import ClinicMap from '../../components/ClinicMap'
import ViewportPages from '../../components/ViewportPages'
import PhoneNumber from '../../components/PhoneNumber'
import { EQUIPMENT } from '../../constants/equipment'

const DIRECTIONS_URL = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(CLINIC.street + ', ' + CLINIC.city)

function Page({ label, title, children }) {
  const blocks = Children.toArray(children)
  return <section className="information-page"><div className="page-heading"><p className="eyebrow">{label}</p><h1>{title}</h1></div><ViewportPages label={label} items={blocks} /></section>
}

// The clinic's mission statement (sample text in the portfolio version)
export function Mission() {
  return <section className="information-page" aria-labelledby="mission-heading">
    <div className="page-heading"><h1 id="mission-heading">Our Mission</h1></div>
    <p className="mission-statement">Demo Chiropractic Clinic is a sample practice that helps older adults stay active and independent through gentle chiropractic care, exercise, good nutrition and education. (Portfolio version: replace with the clinic's own mission statement.)</p>
  </section>
}

// Home-care equipment (list in constants/equipment.js), 3 per row; each row is one piece, so the rows page without scrolling
const EQUIPMENT_PER_ROW = 3
const equipmentRows = []
for (let i = 0; i < EQUIPMENT.length; i += EQUIPMENT_PER_ROW) equipmentRows.push(EQUIPMENT.slice(i, i + EQUIPMENT_PER_ROW))

export function Equipment() {
  return <Page label="Equipment" title="Equipment for home care">
    <p className="lead-text">Dr. Demo recommends these products for home care. Prices change often, so the link shows the current price on Amazon. Ask us which one is right for you.</p>
    {equipmentRows.map((row) => <ul key={row[0].url} className="equipment-row" aria-label="Recommended equipment">
      {row.map((item) => <li key={item.url} className="equipment-item">
        <span className="equipment-name">{item.name}</span>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-link equipment-link">Purchase Now<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> {item.name} on Amazon (opens in a new tab)</span></a>
      </li>)}
    </ul>)}
    <p>Questions about using any of these at home? Call <PhoneNumber className="text-link" plainClassName="phone-text" />. <Link to={viewHref('services')} className="text-link">View clinic services →</Link></p>
  </Page>
}

/* "Payment" in the left menu: pay a bill online, like the old site's Payment page (choose the office, then Square).
   The links live in constants/clinic.js (CLINIC.paymentLinks). The Insurance page keeps its own Payment tab (methods accepted). */
export function Payment() {
  return <Page label="Payment" title="Make a payment">
    <p className="lead-text">Choose your office. A secure Square payment page opens in a new tab, where you enter the amount and pay.</p>
    <ul className="payment-offices">{CLINIC.paymentLinks.map((link) => <li key={link.id} className="information-card">
      <h2>{link.office}</h2><p>{link.place}</p>
      <a href={link.url} className="btn-navy self-start" target="_blank" rel="noopener noreferrer"><CreditCard size={20} aria-hidden="true" />Pay now<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> to the {link.office} (opens in a new tab)</span></a>
    </li>)}</ul>
    <p><Link to={viewHref('insurance', { panel: 'payment' })} className="text-link">See the payment methods we accept</Link></p>
    <p>Questions about your bill? Call <PhoneNumber className="text-link" plainClassName="phone-text" />.</p>
  </Page>
}

export function Hours() {
  const { hours, apiOnline, todayName } = useClinic()
  return <Page label="Visit" title="Clinic hours">
    <p className="lead-text">Call the office to confirm your visit time.</p>
    {apiOnline === true ? <dl className="hours-list">{hours.map((row) => <div key={row.day} className={row.day === todayName ? 'is-today' : ''}><dt>{row.day}{row.day === todayName && <span>Today</span>}</dt><dd>{row.open && row.close ? to12h(row.open) + ' – ' + to12h(row.close) : 'Closed'}</dd></div>)}</dl>
      : <div className="information-card"><Clock size={26} aria-hidden="true" /><h2>{apiOnline === null ? 'Checking clinic hours…' : 'Confirm hours with the office'}</h2><p>For current hours and appointment availability, please call {CLINIC.phone}.</p></div>}
    <PhoneNumber className="btn-navy self-start" plainClassName="phone-text self-start">Call {CLINIC.phone}</PhoneNumber>
  </Page>
}

export function Location() {
  return <Page label="Visit" title="Location & directions">
    <p className="lead-text">Find us on Center Parkway in Springfield, Texas.</p>
    <div className="location-map-panel"><ClinicMap /></div>
    <div className="information-card"><h2>Visit Demo Chiropractic Clinic</h2><address className="not-italic">{CLINIC.street}<br />{CLINIC.city}</address></div>
    <a href={DIRECTIONS_URL} className="btn-navy self-start" target="_blank" rel="noreferrer"><MapPin size={18} aria-hidden="true" />Open directions<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
  </Page>
}

export function Contact() {
  return <Page label="Contact Us" title="How can we help?">
    <p className="lead-text">Contact the office about appointments, insurance, or questions about your visit.</p>
    {/* One block, so it always stays together on one page:
        Call the clinic | Location & directions
        Email the office| (small fixed map, like the home page)
        Address & fax   |                                       */}
    <div className="contact-cards contact-cards-2x2 contact-cards-map">
      <PhoneNumber className="information-card"><Phone size={26} aria-hidden="true" /><h2>Call the clinic</h2><span>{CLINIC.phone}</span></PhoneNumber>
      <a href={'mailto:' + CLINIC.email} className="information-card"><Mail size={26} aria-hidden="true" /><h2>Email the office</h2><span>{CLINIC.email}</span></a>
      <div className="information-card"><MapPin size={26} aria-hidden="true" /><h2>Address &amp; fax</h2><span>{CLINIC.street}<br />{CLINIC.city}<br />Fax: {CLINIC.fax}</span></div>
      <div className="information-card contact-map-card"><h2>Location &amp; directions</h2><ClinicMap preview showAddress={false} zoom={13} /></div>
    </div>
  </Page>
}

export function PrivacyInformation() {
  return <Page label="Clinic information" title="Privacy information"><p>Contact Demo Chiropractic Clinic to request the clinic’s Notice of Privacy Practices and information about handling patient records.</p><a href={'mailto:' + CLINIC.email} className="text-link">{CLINIC.email}</a></Page>
}

export function AccessibilityInformation() {
  return <Page label="Website information" title="Accessibility"><p>You can navigate the website with a keyboard, use the “Skip to content” link, and zoom your browser to enlarge text. On smaller screens, open the navigation using the menu button. Press Escape to close it.</p><p>If you have trouble using the website or need help arranging a visit, please contact the clinic.</p><PhoneNumber className="btn-navy self-start" plainClassName="phone-text self-start">Call {CLINIC.phone}</PhoneNumber></Page>
}
