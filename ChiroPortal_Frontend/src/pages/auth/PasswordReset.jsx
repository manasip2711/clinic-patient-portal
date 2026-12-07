import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi } from '../../utils/api'
import { CLINIC } from '../../constants/clinic'
import { viewHref } from '../../constants/navigation'
import PhoneNumber from '../../components/PhoneNumber'

/* "Forgot your password?" (view=forgot-password) and the page the e-mailed link opens (view=reset-password).
   Same look as the Sign in card. */

const Help = () => <div className="sign-in-help"><p className="signup-help-text">Need help? Please call the office at <PhoneNumber className="font-bold underline" plainClassName="font-bold" />.</p><Link to={viewHref('sign-in')} className="text-link">Back to Sign in</Link></div>

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSending(true)
    try {
      await authApi.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err.status === 429 ? err.message : `We could not send the e-mail right now. Please try again, or call ${CLINIC.phone}.`)
    } finally { setSending(false) }
  }

  return <section className="sign-in-view"><form onSubmit={submit} className="card sign-in-card">
    <div><p className="eyebrow">Forgot your password?</p><h1>Reset your password</h1>
      {error ? <p role="alert" className="form-error">{error}</p>
        : sent ? <p role="status" className="form-success">If <b>{email.trim()}</b> has an account, we sent it a link to choose a new password. The link works for 30 minutes. Please also check your junk or spam folder.</p>
          : <p>Type the e-mail you signed up with. We will e-mail you a link to choose a new password.</p>}</div>
    {!sent && <label>Email<input className="input" type="email" required autoComplete="username" name="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
    <Help />
    {sent
      ? <button type="button" className="btn-outline" onClick={() => { setSent(false); setError('') }}>Send the link again</button>
      : <button type="submit" disabled={sending} className="btn-navy">{sending ? 'Sending…' : 'Send reset link'}</button>}
  </form></section>
}

// A password box with a Show / Hide button (same as Sign in)
function PasswordBox({ label, name, value, onChange, show, onToggle, autoComplete }) {
  return <label>{label}
    <span style={{ position: 'relative', display: 'block' }}>
      <input className="input" type={show ? 'text' : 'password'} required minLength={8} maxLength={100} autoComplete={autoComplete} name={name} value={value} onChange={(event) => onChange(event.target.value)} style={{ paddingRight: 104 }} />
      <button type="button" onClick={onToggle} aria-pressed={show} aria-label={show ? 'Hide passwords' : 'Show passwords'}
        style={{ position: 'absolute', top: '50%', right: 6, transform: 'translateY(-50%)', minHeight: 40, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 6, border: 0, borderRadius: 8, background: 'transparent', color: 'var(--navy-800)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
        {show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}{show ? 'Hide' : 'Show'}
      </button>
    </span>
  </label>
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8) { setError('Your password needs 8 or more characters.'); return }
    if (password !== confirm) { setError('The two passwords are not the same. Please type them again.'); return }
    setSending(true)
    try {
      await authApi.resetPassword(token, password)
      setDone(true)
    } catch (err) {
      setError(err.status === 400 ? err.message : `We could not change your password right now. Please try again, or call ${CLINIC.phone}.`)
    } finally { setSending(false) }
  }

  if (!token) {
    return <section className="sign-in-view"><div className="card sign-in-card">
      <div><p className="eyebrow">Reset your password</p><h1>This link is not complete</h1>
        <p>Please open the link from the e-mail again, or ask for a new one.</p></div>
      <Help />
      <Link to={viewHref('forgot-password')} className="btn-navy">Ask for a new link</Link>
    </div></section>
  }

  if (done) {
    return <section className="sign-in-view"><div className="card sign-in-card">
      <div><p className="eyebrow">Reset your password</p><h1>Password changed</h1>
        <p role="status" className="form-success">Your password is changed. You can sign in with your new password now.</p></div>
      <Link to={viewHref('sign-in')} className="btn-navy">Sign in</Link>
    </div></section>
  }

  return <section className="sign-in-view"><form onSubmit={submit} className="card sign-in-card">
    <div><p className="eyebrow">Reset your password</p><h1>Choose a new password</h1>
      {error ? <p role="alert" className="form-error">{error}{/expired|not valid/i.test(error) && <> <Link to={viewHref('forgot-password')}>Ask for a new link</Link>.</>}</p>
        : <p>Use 8 or more characters.</p>}</div>
    <PasswordBox label="New password" name="new-password" autoComplete="new-password" value={password} onChange={setPassword} show={show} onToggle={() => setShow(!show)} />
    <PasswordBox label="Type it again" name="confirm-password" autoComplete="new-password" value={confirm} onChange={setConfirm} show={show} onToggle={() => setShow(!show)} />
    <button type="submit" disabled={sending} className="btn-navy">{sending ? 'Saving…' : 'Save new password'}</button>
  </form></section>
}
