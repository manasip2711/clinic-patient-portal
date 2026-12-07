import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { PortalHeading } from '../../components/portal/PortalUI'
import ViewportPages from '../../components/ViewportPages'

export default function DoctorSettings() {
  const { user } = useAuth()
  return <section className="portal-screen"><PortalHeading eyebrow="Doctor portal" title="Settings" /><ViewportPages label="Settings" items={[
    <dl className="profile-value" key="name"><dt>Signed in as</dt><dd>{user.firstName} {user.lastName}</dd></dl>,
    <dl className="profile-value" key="role"><dt>Access</dt><dd>Doctor / Clinic owner</dd></dl>,
    <dl className="profile-value" key="zone"><dt>Clinic time zone</dt><dd>America/Chicago (Central)</dd></dl>,
    <dl className="profile-value" key="report"><dt>Report paper size</dt><dd>US Letter · 8.5 × 11 inches</dd></dl>,
    <p key="account">Account-change controls will be added in a later milestone.</p>,
  ]} /></section>
}
export function ComingSoon() {
  const [params] = useSearchParams()
  const name = params.get('view') === 'doctor-expenditure' ? 'Expenditure' : 'Insurance'
  return <section className="portal-screen"><PortalHeading eyebrow="Doctor portal" title={name} /><div className="portal-empty"><h2>Coming soon</h2><p>We’ll add {name.toLowerCase()} management in the next milestone.</p></div></section>
}
