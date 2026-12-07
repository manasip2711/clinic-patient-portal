import { useState } from 'react'
import { Smartphone, Landmark, Send, ArrowLeftRight, CreditCard, Bitcoin, Banknote } from 'lucide-react'

const ICONS = { phone: Smartphone, bank: Landmark, send: Send, transfer: ArrowLeftRight, card: CreditCard, bitcoin: Bitcoin, cash: Banknote }

/* One payment method: its logo (public/payment-logos/) or a plain icon, then the name and the small note. */
// The site can live in a sub-folder (staging: /ClinicPortalWeb/), so the folder comes from Vite's base (BASE_URL ends with /).
const LOGO_FOLDER = import.meta.env.BASE_URL + 'payment-logos/'

export default function PaymentMethodTile({ method }) {
  const [noLogo, setNoLogo] = useState(false)
  const Icon = ICONS[method.icon] ?? CreditCard
  return <li className="payment-method">
    {method.logo && !noLogo
      ? <img src={LOGO_FOLDER + method.logo} alt="" className="payment-method-logo" onError={() => setNoLogo(true)} />
      : <Icon size={30} strokeWidth={1.8} aria-hidden="true" className="payment-method-icon" />}
    <span className="payment-method-text">
      <span className="payment-method-name">{method.name}</span>
      {method.note && <span className="payment-method-note">{method.note}</span>}
    </span>
  </li>
}
