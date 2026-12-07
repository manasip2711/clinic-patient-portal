import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { House, Target, UserRound, Stethoscope, Wrench, ShieldCheck, Clock, MapPin, Mail, LayoutDashboard, CalendarDays, UsersRound, ClipboardList, Wallet, Settings, UserPlus, CreditCard } from 'lucide-react'
import { PUBLIC_NAV, viewHref } from '../constants/navigation'
import { useAuth } from '../context/AuthContext'
import DoctorChartMenu from '../pages/doctor/chart/DoctorChartMenu'
const ICONS = { home: House, 'new-patients': UserPlus, schedule: CalendarDays, payment: CreditCard, mission: Target, about: UserRound, services: Stethoscope, equipment: Wrench, insurance: ShieldCheck, hours: Clock, location: MapPin, 'contact-us': Mail, 'patient-dashboard': LayoutDashboard, 'patient-profile': UserRound, book: CalendarDays, 'doctor-dashboard': LayoutDashboard, 'doctor-patients': UsersRound, 'doctor-details': ClipboardList, 'doctor-expenditure': Wallet, 'doctor-insurance': ShieldCheck, 'doctor-settings': Settings }
const PATIENT = [['patient-dashboard', 'Dashboard', '/patient'], ['patient-profile', 'Profile', '/patient?section=details'], ['book', 'Book an appointment', '/patient?section=appointments']].map(([view, label, to]) => ({ view, label, to }))
const DOCTOR = [['doctor-dashboard', 'Dashboard'], ['doctor-patients', 'Patient list'], ['doctor-details', 'Patient details']].map(([view, label]) => ({ view, label, to: viewHref(view) }))
export default function SidebarNavigation({ currentView, mobile = false, onSelect }) {
  const { user, isAuthenticated } = useAuth()
  const [params] = useSearchParams()
  // The home page's Clinic section is what the "Location" menu item opens, so show Location as selected there
  const activeView = currentView === 'home' && params.get('panel') === 'clinic' ? 'location' : currentView
  const selectedPatient = currentView === 'doctor-details' ? Number(params.get('patient')) : 0
  const doctorLinks = DOCTOR.filter(item => item.view !== 'doctor-details' || selectedPatient > 0).map(item => item.view === 'doctor-details'
    ? { ...item, to: '/?' + params.toString() }
    : item)
  const doctor = isAuthenticated && user?.role?.toUpperCase() === 'ADMIN', patient = isAuthenticated && user?.role?.toUpperCase() === 'PATIENT'
  const [group, setGroup] = useState(currentView.startsWith('patient-') || currentView === 'book' ? 'patient' : 'clinic')
  const root = useRef(null)
  const [capacity, setCapacity] = useState(8), [page, setPage] = useState(0)
  useLayoutEffect(() => {
    const measure = () => { const available = mobile ? window.innerHeight - (patient ? 180 : 118) : (root.current?.parentElement.clientHeight ?? 700) - (patient ? 130 : 70); setCapacity(Math.max(1, Math.min(8, Math.floor(available / 54)))) }
    measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure)
  }, [mobile, patient])
  function links(items) {
    const paging = mobile
    const current = Math.min(page, Math.max(0, Math.ceil(items.length / capacity) - 1))
    const shown = paging ? items.slice(current * capacity, (current + 1) * capacity) : items
    return <>{shown.map(item => { const Icon = ICONS[item.view]; if (item.external) return <a key={item.view} href={item.to} target="_blank" rel="noopener noreferrer" className="navigation-link" onClick={onSelect}><Icon size={24} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span><span className="sr-only"> (opens the booking website in a new tab)</span></a>; return <Link key={item.view} to={item.to} aria-current={activeView === item.view ? 'page' : undefined} className={'navigation-link' + (activeView === item.view ? ' is-active' : '')} onClick={onSelect}><Icon size={24} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span></Link> })}{paging && items.length > capacity && <div className="nav-page-controls"><button type="button" disabled={!current} onClick={() => setPage(current - 1)}>Back</button><span>{current + 1} / {Math.ceil(items.length / capacity)}</span><button type="button" disabled={current >= Math.ceil(items.length / capacity) - 1} onClick={() => setPage(current + 1)}>Next</button></div>}</>
  }
  return <nav ref={root} id={mobile ? 'mobile-navigation' : undefined} aria-label={doctor ? 'Doctor navigation' : 'Main navigation'} className={(mobile ? 'mobile-navigation' : 'sidebar-navigation') + (patient ? ' has-patient-menu' : '')} data-menu-group={group}>
    {doctor ? <><p className="navigation-caption">Doctor portal</p>{links(doctorLinks)}{currentView === 'doctor-details' && selectedPatient > 0 && <DoctorChartMenu onSelect={onSelect} />}</> : <>
      {patient && <div className="nav-group-toggle"><button type="button" aria-pressed={group === 'clinic'} onClick={() => { setGroup('clinic'); setPage(0) }}>Clinic</button><button type="button" aria-pressed={group === 'patient'} onClick={() => { setGroup('patient'); setPage(0) }}>My care</button></div>}
      <div className="public-nav-group">{links(isAuthenticated ? PUBLIC_NAV.filter(item => item.view !== 'new-patients') : PUBLIC_NAV)}</div>
      {patient && <div className="patient-nav-group"><p className="navigation-caption">My care</p>{links(PATIENT)}</div>}
    </>}
  </nav>
}
