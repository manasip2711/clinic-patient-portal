import { useState } from 'react'
import { FileText, Plus, Eye } from 'lucide-react'
import ViewportPages from '../ViewportPages'
import { portalRequest } from '../../utils/portalApi'
import { Notice } from './PortalUI'

const TITLES = { health: 'Health Questionnaire', fitness: 'Fitness Questionnaire', rehab: 'Rehab Report', 'fitness-report': 'Fitness Report', 'aggregate-rehab': 'Aggregate Rehab', 'aggregate-fitness': 'Aggregate Fitness', 'wellness-plan': 'Personal Wellness Plan', digestion: 'Digestion', nutrition: 'Nutrition', exercise: 'Exercise', sleep: 'Sleep', stress: 'Stress' }
export default function DoctorReports({ patient, encounterId, kinds, onOpen, onChanged }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState('')
  async function generate(kind) {
    setBusy(kind); setError('')
    try { const report = await portalRequest('doctor/patients/' + patient.user.id + '/reports', { method: 'POST', body: { kind, encounterId: encounterId ? Number(encounterId) : null } }); await onChanged(); onOpen(report.id) }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }
  return <div className="doctor-reports"><ViewportPages label="Reports" items={[
    ...kinds.map(kind => {
      const report = patient.reports.find(r => r.kind === kind && (['health', 'fitness', 'aggregate-rehab', 'aggregate-fitness'].includes(kind) || r.encounterId === Number(encounterId)))
      return <div className="doctor-report-row" key={kind}><FileText size={24} /><div><strong>{TITLES[kind]}</strong><small>{report ? report.releasedAtUtc ? 'Shared with patient' : 'Draft · Not yet shared' : 'No report generated'}</small></div>{report && <button className="btn-outline" disabled={Boolean(busy)} onClick={() => onOpen(report.id)}><Eye size={20} />View</button>}<button className="btn-outline" disabled={Boolean(busy)} onClick={() => generate(kind)}><Plus size={20} />{busy === kind ? 'Preparing…' : 'Generate'}</button></div>
    }),
    ...(error ? [<Notice key="error" error>{error}</Notice>] : []),
  ]} /></div>
}
