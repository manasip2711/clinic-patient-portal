import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { UserRound, MapPin, ClipboardList, ArrowUpRight } from 'lucide-react'
import { CLINIC } from '../../constants/clinic'
import { viewHref } from '../../constants/navigation'
import ClinicMap from '../../components/ClinicMap'
import NewPatientSteps from '../../components/NewPatientSteps'
import OfficeVideo from '../../components/OfficeVideo'
import PhoneNumber from '../../components/PhoneNumber'

const PANELS = [
  { id: 'doctor', label: 'Doctor', icon: UserRound },
  { id: 'clinic', label: 'Clinic', icon: MapPin },
  { id: 'visit', label: 'First visit', icon: ClipboardList },
]

export default function Home() {
  // ?panel=clinic (or visit) opens that section first, e.g. from the "Location" menu item or Contact Us > Location & directions
  const [params] = useSearchParams()
  const urlPanel = PANELS.some((p) => p.id === params.get('panel')) ? params.get('panel') : null
  const [panel, setPanel] = useState(urlPanel ?? 'doctor')
  // Clicking "Location" while already on the home page changes only the address: follow it
  const [seenPanel, setSeenPanel] = useState(urlPanel)
  if (urlPanel !== seenPanel) { setSeenPanel(urlPanel); if (urlPanel) setPanel(urlPanel) }
  return <div className="home-view" data-panel={panel}>
    <div className="home-switch" role="group" aria-label="Home sections">
      {PANELS.map(({ id, label, icon }) => {
        const Icon = icon
        return <button key={id} type="button"
        aria-pressed={panel === id} aria-controls={'home-' + id} onClick={() => setPanel(id)}>
        <Icon size={18} aria-hidden="true" /><span>{label}</span>
      </button>
      })}
    </div>
    <div className="home-contents">
      <section id="home-doctor" className="doctor-overview" aria-labelledby="doctor-heading">
        <div className="doctor-photo"><img src="/doctor.jpg" alt="Dr. Jane Demo (sample photo placeholder)" width="340" height="480" fetchPriority="high" /></div>
        <div className="doctor-introduction">
          <div className="doctor-title">
            <h2>Meet your Doctor</h2>
            <h1 id="doctor-heading">Jane Demo, <span className="doctor-degrees">D.C.</span></h1>
            <p className="doctor-credentials">Doctor of Chiropractic</p>
          </div>
          <div className="doctor-details">
            <dl className="doctor-contact">
              <div><dt>Phone</dt><dd><PhoneNumber /></dd></div>
              <div><dt>Email</dt><dd><a href={'mailto:' + CLINIC.email}>{CLINIC.email}</a></dd></div>
              <div className="doctor-fax"><dt>Fax</dt><dd>{CLINIC.fax}</dd></div>
            </dl>
            <Link to={viewHref('about')} className="doctor-bio btn-outline"><span className="bio-full">Read full bio</span><span className="bio-short">Bio</span><ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <OfficeVideo />
        </div>
      </section>
      <section id="home-clinic" className="home-clinic" aria-label="Our clinic and directions"><ClinicMap preview /></section>
      <div id="home-visit" className="home-first-visit"><NewPatientSteps /></div>
    </div>
  </div>
}
