import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { CLINIC } from '../constants/clinic'
import { viewHref } from '../constants/navigation'
import { useAuth } from '../context/AuthContext'

export default function Header({ headerRef, inert, menuOpen, onToggleMenu, onCloseMenu, toggleRef }) {
  const { isAuthenticated, logout, user } = useAuth()
  return <header ref={headerRef} inert={inert} className="site-header">
    <div className="container-page header-inner">
      <Link to="/" className="site-brand" aria-label={CLINIC.shortName + ', home'} onClick={onCloseMenu}>
        <img src="/logo.png" alt="" width="52" height="52" /><span>{CLINIC.shortName}</span>
      </Link>
      <div className="header-actions">
        {isAuthenticated ? <>
          {user?.role?.toUpperCase() === 'PATIENT' && <Link className="header-sign-in" to="/patient" onClick={onCloseMenu}>My dashboard</Link>}
          {user?.role?.toUpperCase() === 'ADMIN' && <Link className="header-sign-in" to={viewHref('doctor-settings')} onClick={onCloseMenu}>Settings</Link>}
          <button type="button" className="btn-primary header-logout" onClick={() => { logout(); onCloseMenu?.() }}>Log out</button>
        </> : <>
          <Link className="header-sign-in" to={viewHref('sign-in')} onClick={onCloseMenu}>Sign in</Link>
        </>}
      </div>
      <button ref={toggleRef} type="button" className="menu-toggle"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-controls="mobile-navigation" aria-expanded={menuOpen} onClick={onToggleMenu}>
        {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
      </button>
    </div>
  </header>
}
