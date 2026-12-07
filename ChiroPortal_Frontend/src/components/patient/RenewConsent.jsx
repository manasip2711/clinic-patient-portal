import { useState } from 'react'
import { FormViewer } from '../signup/StepConsentForms'
import { BTN_NAVY, BTN_GHOST, H1, INPUT } from '../signup/ui'
import { CARD } from './portalUi'
import { CONSENT_FORMS } from '../../utils/consentText'
import { clinicDate, consentExpiration } from '../../utils/consentExpiration'
import { portalApi } from '../../utils/portalApi'


export default function RenewConsent({ record, onSaved, onClose, children, telehealth = false }) {
  const item = CONSENT_FORMS.find(item => item.key === (telehealth ? 'telehealth' : 'hipaa'))
  const title = telehealth ? 'Sign telehealth consent' : 'Renew HIPAA authorization'
  const [viewing, setViewing] = useState(false)
  const [read, setRead] = useState(false)
  const [noEnd, setNoEnd] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (!read || busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const signature = { formVersion: item.form.version, signedName: data.get('name'), agreed: data.has('agree') }
      if (telehealth) await portalApi.signTelehealth(signature)
      else await portalApi.renewConsent(record.id, { ...signature, endDate: noEnd ? null : data.get('end'), initials: noEnd ? data.get('initials') : null })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }
  return <main className={CARD}>
    <form onSubmit={submit} className="flex min-h-0 flex-col gap-4 overflow-y-auto">
      <h1 className={H1}>{title}</h1>
      {!telehealth && <p>{consentExpiration(record.authorizationJson).label}. Review the form and the sharing choices you are renewing.</p>}
      <button type="button" className={BTN_GHOST} onClick={() => setViewing(true)}>{'Read ' + item.form.name + (read ? ' again' : '')}</button>
      {children}
      {!telehealth && <><label><input type="checkbox" checked={noEnd} onChange={e => setNoEnd(e.target.checked)} /> No end date</label>
      {noEnd ? <label>Your initials<input key="initials" className={INPUT} name="initials" required maxLength={5} /></label>
        : <label>New authorization end date<input key="end" className={INPUT} name="end" type="date" min={clinicDate()} required /></label>}</>}
      <label><input name="agree" type="checkbox" required disabled={!read} /> {telehealth ? 'I have read and agree to the telehealth consent.' : 'I agree to the HIPAA authorization with the choices shown above.'}</label>
      <label>Type your full name to sign<input className={INPUT} name="name" autoComplete="name" minLength={2} maxLength={160} required /></label>
      {error && <p role="alert">{error}</p>}
      <button className={BTN_NAVY} disabled={!read || busy}>{busy ? 'Saving…' : telehealth ? 'Sign telehealth consent' : 'Sign HIPAA authorization'}</button>
      <button type="button" className={BTN_GHOST} disabled={busy} onClick={onClose}>Back to my forms</button>
    </form>
    {viewing && <FormViewer item={item} patientName={record?.signedName ?? ''} alreadyRead={read} onClose={() => setViewing(false)} onRead={() => { setRead(true); setViewing(false) }} />}
  </main>
}
