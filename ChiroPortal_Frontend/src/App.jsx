import { BrowserRouter, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ClinicProvider } from './context/ClinicContext'
import MainLayout from './layouts/MainLayout'
import { LEGACY_VIEWS } from './constants/navigation'
import './index.css'
import './home-layout.css'
import { PatientPortalProvider } from './context/PatientPortalContext'
import './portal.css'
import './doctor-polish.css'   // doctor portal look (colours/shadows only). Remove this line to go back.
import PatientSignUp from './pages/auth/PatientSignUp'
import PatientPortal from './pages/patient/PatientPortal'

// Old bookmarks still work, but every view now lives inside the same page.
function SinglePage() {
  const { pathname, search, hash } = useLocation()
  if (pathname === '/patient') return <PatientPortal />
  if (pathname !== '/') {
    const params = new URLSearchParams(search)
    params.set('view', LEGACY_VIEWS[pathname] ?? 'not-found')
    if (pathname === '/admin/login') params.set('next', 'appointments')
    if (pathname === '/insurance' && hash === '#payment') params.set('panel', 'payment')
    if (pathname === '/sign-up') return <PatientSignUp />
    return <Navigate to={'/?' + params.toString()} replace />
  }
  return <MainLayout />
}
export default function App() {
  return <BrowserRouter><AuthProvider><ClinicProvider><PatientPortalProvider><SinglePage /></PatientPortalProvider></ClinicProvider></AuthProvider></BrowserRouter>
}
