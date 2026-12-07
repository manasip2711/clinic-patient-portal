import { CLINIC } from '../constants/clinic'

// True on phones and tablets (a finger is the pointer). Only those can place a call by tapping a number.
const CAN_CALL = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

/* A phone number that is a tap-to-call link ONLY on phones and tablets.
   On a computer it is plain text: clicking a "tel:" link there asks to open an app (e.g. Google Chrome) to make
   the call, which confuses patients.
   Props:
     children       - what to show (default: the clinic number)
     href           - the "tel:" link (default: the clinic number)
     className      - classes for the link (phones/tablets)
     plainClassName - classes for the plain text (computers); defaults to className */
export default function PhoneNumber({ children = CLINIC.phone, href = CLINIC.phoneHref, className = '', plainClassName }) {
  if (CAN_CALL) return <a href={href} className={className}>{children}</a>
  return <span className={plainClassName ?? className}>{children}</span>
}
