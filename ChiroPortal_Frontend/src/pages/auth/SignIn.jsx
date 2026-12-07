import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { CLINIC } from '../../constants/clinic'
import { viewHref } from '../../constants/navigation'
import ViewportPages from '../../components/ViewportPages'
import PhoneNumber from '../../components/PhoneNumber'

export default function SignIn() {
  const { login, isAuthenticated, checking, user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)   // the eye button shows / hides the password
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const next = ['appointments', 'book', 'patient-dashboard', 'patient-profile'].includes(params.get('next')) ? params.get('next') : 'patient-dashboard'
  const extra = {}
  for (const key of ['type', 'service']) if (params.get(key)) extra[key] = params.get(key)
  const destination = viewHref(next, extra)
  const placeFor = account => {
    const role = account?.role?.toUpperCase()
    if (role === 'ADMIN') return viewHref('doctor-dashboard')
    if (role === 'STAFF') return viewHref('appointments')
    return next === 'book' ? destination : next === 'patient-profile' ? '/patient?section=details' : '/patient'
  }
  if (checking) return <p role="status" className="session-status">Checking your sign-in…</p>
  if (isAuthenticated) return <Navigate to={placeFor(user)} replace />

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSending(true)
    try {
      const signedIn = await login(email.trim(), password)
      navigate(placeFor(signedIn), { replace: true })
    } catch (err) {
      setError(err.status === 401 ? 'Invalid email or password.' : 'Sign-in is unavailable. Please call ' + CLINIC.phone + '.')
    } finally { setSending(false) }
  }
  return <section className="sign-in-view"><form onSubmit={submit} className="card sign-in-card">
    <div><p className="eyebrow">{next === 'appointments' ? 'Clinic staff' : 'Welcome back'}</p><h1>Sign in</h1>
      {/* The error takes the place of this line, so it is always on the same page as the email and password */}
      {error ? <p role="alert" className="form-error">{error}</p> : <p>Sign in to access your portal and appointments.</p>}</div>
    <ViewportPages label="Sign in" items={[
      <label key="email">Email<input className="input" type="email" required autoComplete="username" name="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>,
      <label key="password">
        {/* "Forgot your password?" sits on the same line as the label, so it adds no height (everything stays on one page) */}
        <span className="password-label-row">Password<Link to={viewHref('forgot-password')} className="forgot-password-link">Forgot your password?</Link></span>
        <span style={{ position: 'relative', display: 'block' }}>
          <input className="input" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} style={{ paddingRight: 104 }} />
          <button type="button" onClick={(event) => { event.preventDefault(); setShowPassword(!showPassword) }} aria-pressed={showPassword}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', top: '50%', right: 6, transform: 'translateY(-50%)', minHeight: 40, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 6, border: 0, borderRadius: 8, background: 'transparent', color: 'var(--navy-800)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
            {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}{showPassword ? 'Hide' : 'Show'}
          </button>
        </span>
      </label>,
      <div key="help" className="sign-in-help"><p className="signup-help-text">If you need help signing up please call the office at <PhoneNumber className="font-bold underline" plainClassName="font-bold" />.</p><Link to="/" className="text-link">Back to Home</Link></div>,
    ]} />
    <button type="submit" disabled={sending} className="btn-navy">{sending ? 'Signing in…' : 'Sign in'}</button>
  </form></section>
}
