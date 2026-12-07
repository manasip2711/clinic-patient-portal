import { useState } from 'react'
import { Search, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDoctorResource } from '../../utils/useDoctorResource'
import { LoadState, Pager, PagedCards, PortalHeading } from '../../components/portal/PortalUI'
import { viewHref } from '../../constants/navigation'

export default function PatientSearch() {
  const [q, setQ] = useState(''), [submitted, setSubmitted] = useState(''), [page, setPage] = useState(0)
  const { data, error, refresh } = useDoctorResource('doctor/patients?q=' + encodeURIComponent(submitted) + '&page=' + (page + 1) + '&pageSize=6')
  return <section className="portal-screen"><PortalHeading eyebrow="Doctor portal" title="Patient details" /><form className="patient-search" onSubmit={e => { e.preventDefault(); setPage(0); setSubmitted(q) }}><label><span>Find a patient by name or patient ID</span><input value={q} onChange={e => setQ(e.target.value)} type="search" placeholder="Patient name or ID" /></label><button className="btn-primary" type="submit"><Search size={20} />Search</button></form>{!data ? <LoadState error={error} retry={refresh} /> : <><PagedCards label="Search results" rowHeight={90} items={data.items} render={p => <Link className="patient-search-row" to={viewHref('doctor-details', { patient: p.userId })} key={p.userId}><span className="patient-initials">{p.firstName[0]}{p.lastName[0]}</span><span><strong>{p.firstName} {p.lastName}</strong><small>Patient #{p.userId} · DOB {p.dateOfBirth || '—'}</small></span><ArrowRight size={22} /></Link>} />{!data.items.length && <p>No matching patient accounts.</p>}{data.total > 6 && <Pager page={page} count={Math.ceil(data.total / 6)} onChange={setPage} label="Search result sets" />}</>}</section>
}
