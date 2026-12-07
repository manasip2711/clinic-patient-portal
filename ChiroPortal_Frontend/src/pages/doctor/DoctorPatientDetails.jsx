import { Navigate, useSearchParams } from 'react-router-dom'
import PatientSearch from './PatientSearch'
import PatientChart from './chart/PatientChart'
import LegacyPatientChart from './LegacyPatientChart'
import { SOAP, VOICE } from './chart/chartData'

// Patient details: the numbered chart (menu items 1 to 9) for the patient in the address.
// "legacy=1" opens the earlier forms and personal details instead; with no patient it shows the search.
export default function DoctorPatientDetails() {
  const [params] = useSearchParams()
  const id = Number(params.get('patient'))
  if (!(id > 0)) return <PatientSearch />
  const tab = params.get('tab')
  if (params.get('legacy') && (tab === 'notes' || tab === 'voice')) {
    const next = new URLSearchParams(params)
    next.delete('legacy')
    next.delete('tab')
    next.set('section', tab === 'notes' ? SOAP : VOICE)
    return <Navigate to={{ search: next.toString() }} replace />
  }
  return params.get('legacy') ? <LegacyPatientChart key={'legacy' + id} patientId={id} /> : <PatientChart key={id} patientId={id} />
}
