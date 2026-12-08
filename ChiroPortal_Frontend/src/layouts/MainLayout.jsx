import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import SidebarNavigation from '../components/SidebarNavigation'
import Home from '../pages/landing/Home'
import About from '../pages/landing/About'
import Services from '../pages/landing/Services'
import Insurance from '../pages/landing/Insurance'
import Book from '../pages/landing/Book'
import SignIn from '../pages/auth/SignIn'
import { ForgotPassword, ResetPassword } from '../pages/auth/PasswordReset'
import NotFound from '../pages/landing/NotFound'
const DoctorDashboard = lazy(() => import('../pages/doctor/DoctorDashboard'))
const DoctorPatientList = lazy(() => import('../pages/doctor/DoctorPatientList'))
const DoctorPatientDetails = lazy(() => import('../pages/doctor/DoctorPatientDetails'))
const DoctorSettings = lazy(() => import('../pages/doctor/DoctorSettings'))
const ComingSoon = lazy(() => import('../pages/doctor/DoctorSettings').then(module => ({ default: module.ComingSoon })))
import { usePatientPortal } from '../context/PatientPortalContext'
import AdminAppointments from '../pages/admin/AdminAppointments'
import { Mission, Equipment, Payment, Hours, Location, Contact, PrivacyInformation, AccessibilityInformation } from '../pages/landing/ClinicInformation'
import { useAuth } from '../context/AuthContext'
import { CLINIC } from '../constants/clinic'
import { viewHref } from '../constants/navigation'

const VIEWS = {
  'doctor-dashboard': DoctorDashboard, 'doctor-patients': DoctorPatientList, 'doctor-details': DoctorPatientDetails, 'doctor-settings': DoctorSettings,
  home: Home, about: About, services: Services, insurance: Insurance, book: Book,
  'sign-in': SignIn, 'forgot-password': ForgotPassword, 'reset-password': ResetPassword, mission: Mission, equipment: Equipment, payment: Payment, hours: Hours,
  location: Location, 'contact-us': Contact, privacy: PrivacyInformation,
  accessibility: AccessibilityInformation, appointments: AdminAppointments,
}
function restoreMenuFocus(toggle, main) {
  if (toggle?.getClientRects().length) toggle.focus()
  else main?.focus()
}
function GatedView({ view, params }) {
  const { isAuthenticated, checking, user } = useAuth()
  const { data, error, refresh } = usePatientPortal()
  const patientView = view.startsWith('patient-')
  const doctorView = view.startsWith('doctor-')
  if (view === 'book' || view === 'appointments' || patientView || doctorView) {
    if (checking) return <p role="status" className="session-status">Checking your sign-in…</p>
    if (!isAuthenticated) {
      const extra = Object.fromEntries(params)
      delete extra.view
      return <Navigate to={viewHref('sign-in', { ...extra, next: view })} replace />
    }
    if (view === 'appointments' && !['ADMIN', 'STAFF'].includes(user?.role?.toUpperCase())) return <Navigate to="/" replace />
    if (patientView && user?.role?.toUpperCase() !== 'PATIENT') return <Navigate to={viewHref('doctor-dashboard')} replace />
    if (view === 'patient-dashboard') {
      const form = params.get('form')
      const section = ['health', 'fitness'].includes(form) ? form : 'reports'
      return <Navigate to={'/patient?section=' + section} replace />
    }
    if (view === 'patient-profile') return <Navigate to="/patient?section=details" replace />
    if (doctorView && user?.role?.toUpperCase() !== 'ADMIN') return <Navigate to="/" replace />
    if (view === 'book' && user?.role?.toUpperCase() === 'PATIENT') {
      if (CLINIC.acuityBookingUrl) return <Navigate to="/patient?section=appointments" replace />
      if (error) return <div className="portal-empty"><p role="alert">{error}</p><button className="btn-outline" onClick={refresh}>Try again</button></div>
      if (!data) return <p role="status">Checking your questionnaires…</p>
      const allowed = params.get('type') === 'FollowUp' ? data.eligibility.canBookFollowUp : data.eligibility.canBookNew
      if (!allowed) return <Navigate to="/patient" replace />
    }
  }
  const View = Object.hasOwn(VIEWS, view) ? VIEWS[view] : NotFound
  return <Suspense fallback={<p role="status" className="session-status">Loading portal…</p>}><View /></Suspense>
}
export default function MainLayout() {
  const [params] = useSearchParams()
  const view = params.get('view') || 'home'
  const hideFooter = view.startsWith('doctor-')
  const [menuOpen, setMenuOpen] = useState(false)
  const shellRef = useRef(null)
  const headerRef = useRef(null)
  const footerRef = useRef(null)
  const toggleRef = useRef(null)
  const menuRef = useRef(null)
  const mainRef = useRef(null)
  const previousView = useRef(view)
  const pendingMenuFocus = useRef(null)
  const { isAuthenticated, user } = useAuth()


// Reserve space for the header and visible footer.
useLayoutEffect(() => {
  const measure = () => {
    shellRef.current?.style.setProperty(
      '--header-height',
      Math.ceil(headerRef.current?.getBoundingClientRect().height ?? 0) + 'px'
    )

    shellRef.current?.style.setProperty(
      '--footer-height',
      hideFooter
        ? '0px'
        : Math.ceil(footerRef.current?.getBoundingClientRect().height ?? 0) + 'px'
    )
  }

  const observer = new ResizeObserver(measure)

  if (headerRef.current) observer.observe(headerRef.current)
  if (footerRef.current) observer.observe(footerRef.current)

  measure()

  return () => observer.disconnect()
}, [hideFooter])

  // Restore focus after React removes inert from the background. A resize
  // can hide the trigger, so it sends focus to the main region instead.
  useEffect(() => {
    if (menuOpen || !pendingMenuFocus.current) return
    const target = pendingMenuFocus.current
    pendingMenuFocus.current = null
    const frame = requestAnimationFrame(() => {
      if (target === 'main') mainRef.current?.focus()
      else restoreMenuFocus(toggleRef.current, mainRef.current)
    })
    return () => cancelAnimationFrame(frame)
  }, [menuOpen])

  useEffect(() => {
    if (previousView.current !== view) {
      previousView.current = view
      mainRef.current?.focus()
      if (mainRef.current) mainRef.current.scrollTop = 0
    }
    document.title = (view === 'home' ? 'Dr. Jane Demo' : view.replaceAll('-', ' ')) + ' | Demo Chiropractic Clinic'
  }, [view])
  useEffect(() => {
    if (!menuOpen) return
    const frame = requestAnimationFrame(() => menuRef.current?.querySelector('a')?.focus())
    const close = () => { pendingMenuFocus.current = 'toggle'; setMenuOpen(false) }
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close() }
      if (event.key === 'Tab') {
        const links = [...menuRef.current.querySelectorAll('a, button')]
        const first = links[0], last = links.at(-1)
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    const onResize = () => {
      if (window.innerWidth >= 1100 && window.innerHeight >= 720) {
        pendingMenuFocus.current = 'main'
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize) }
  }, [menuOpen])

  const closeMenu = (target) => {
    pendingMenuFocus.current = target === 'main' || target === 'toggle' ? target : null
    setMenuOpen(false)
  }
  const role = user?.role?.toUpperCase()
  const portalMode = isAuthenticated && (role === 'PATIENT' || role === 'ADMIN')
  return <div ref={shellRef} className={'site-layout' + (view === 'home' ? ' home-layout' : '') + (portalMode ? ' portal-mode' : '')}>
    <a href="#main" className="skip-link" onClick={(event) => { event.preventDefault(); mainRef.current?.focus() }}>Skip to content</a>
    <Header headerRef={headerRef} inert={menuOpen ? true : undefined} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen(!menuOpen)} onCloseMenu={closeMenu} toggleRef={toggleRef} />
    <div className="container-page site-main" inert={menuOpen ? true : undefined}>
      <aside className="navigation-column"><SidebarNavigation currentView={view} />
        {isAuthenticated && ['STAFF'].includes(user?.role?.toUpperCase()) && <Link className="staff-link" to={viewHref('appointments')}>Staff appointments</Link>}
      </aside>
      <main ref={mainRef} id="main" className={'page-content view-' + view} tabIndex={-1}><GatedView key={view} view={view} params={params} /></main>
    </div>
    {!hideFooter && (
     <div inert={menuOpen ? true : undefined}>
     <Footer footerRef={footerRef} />
     </div>
     )}
    {menuOpen && <div className="navigation-overlay" onClick={() => closeMenu('toggle')}>
      <div ref={menuRef} role="dialog" aria-modal="true" aria-label="Navigation" className="navigation-dialog" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="dialog-close" aria-label="Close navigation" onClick={() => closeMenu('toggle')}>Close ×</button>
        <SidebarNavigation currentView={view} mobile onSelect={() => closeMenu('main')} />
        {isAuthenticated && ['STAFF'].includes(user?.role?.toUpperCase()) && <Link to={viewHref('appointments')} className="staff-link" onClick={closeMenu}>Staff appointments</Link>}
      </div>
    </div>}
  </div>
}
