import { Link } from 'react-router-dom'
import { CLINIC } from '../constants/clinic'
import { viewHref } from '../constants/navigation'
import PhoneNumber from './PhoneNumber'

export default function Footer({ footerRef }) {
  return <footer ref={footerRef} className="site-footer"><div className="container-page">
    <div className="footer-main">
      <Link to="/" className="footer-brand"><img src="/logo.png" alt="" width="38" height="38" /><span>{CLINIC.footerName}</span></Link>
      <address className="footer-contact">
        <span className="footer-address"><strong>Address</strong> <a href={'https://www.google.com/maps?q=' + encodeURIComponent(CLINIC.street + ', ' + CLINIC.city)} target="_blank" rel="noopener noreferrer" aria-label={`${CLINIC.street}, ${CLINIC.city}, open in Google Maps`}>{CLINIC.street}, {CLINIC.city}</a></span>
        <span className="footer-contact-number"><strong>Cell</strong> <PhoneNumber /></span>
        <span className="footer-contact-number"><strong>Fax</strong> {CLINIC.fax}</span>
      </address>
    </div>
    <hr className="footer-rule" />
    <div className="footer-bottom">
      <span>© {new Date().getFullYear()} {CLINIC.footerName}. All rights reserved.</span>
      <div><Link to={viewHref('privacy')}>Privacy Information</Link><Link to={viewHref('accessibility')}>Accessibility</Link></div>
    </div>
  </div></footer>
}
