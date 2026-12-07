import { useState } from 'react'
import { Eye, FileText, Plus, Send, Check } from 'lucide-react'
import { portalApi } from '../../utils/portalApi'
import { Notice } from '../../components/portal/PortalUI'

const TITLES = { health: 'Health Questionnaire', fitness: 'Fitness Questionnaire', rehab: 'Rehab Report', 'fitness-report': 'Fitness Report', 'aggregate-rehab': 'Aggregate Rehab', 'aggregate-fitness': 'Aggregate Fitness', 'wellness-plan': 'Personal Wellness Plan', digestion: 'Digestion', nutrition: 'Nutrition', exercise: 'Exercise', sleep: 'Sleep', stress: 'Stress' }
const ACCOUNT_REPORTS = ['health', 'fitness', 'aggregate-rehab', 'aggregate-fitness']

export default function DoctorReportList({ patient, encounterId, kinds = Object.keys(TITLES), onOpen, onChanged }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState('')
  async function generate(kind) {
    setBusy(kind); setError('')
    try {
      const report = await portalApi.generateReport(patient.user.id, kind, encounterId ? Number(encounterId) : null)
      await onChanged(); onOpen(report.id)
    } catch (e) { setError(e.message) }
    finally { setBusy('') }
  }
  return <section className="doctor-report-list" aria-label="Patient reports">
    <p className="doctor-report-help">View a report to read or print it. Send report opens the report for review and confirmation before sharing with the patient.</p>
    {error && <Notice error>{error}</Notice>}
    {kinds.map(kind => {
      const report = patient.reports.find(r => r.kind === kind && (ACCOUNT_REPORTS.includes(kind) || r.encounterId === Number(encounterId)))
      return <div className="doctor-report-row" key={kind}>
        <FileText size={24} aria-hidden="true" /><div><strong>{TITLES[kind]}</strong>
          <small>{report ? report.releasedAtUtc ? 'Shared with patient' : 'Draft · Not yet shared' : 'No report generated'}</small>
        </div><div className="doctor-report-actions">
          {report && <button type="button" className="btn-outline" disabled={Boolean(busy)} onClick={() => onOpen(report.id)}><Eye size={18} />View report</button>}
          {report && !report.releasedAtUtc && <button type="button" className="btn-navy" disabled={Boolean(busy)} onClick={() => onOpen(report.id)}><Send size={18} />Send report</button>}
          {report?.releasedAtUtc && <span className="doctor-status is-complete"><Check size={16} />Sent</span>}
          <button type="button" className="btn-outline" disabled={Boolean(busy) || (!encounterId && !ACCOUNT_REPORTS.includes(kind))} onClick={() => generate(kind)}><Plus size={18} />{busy === kind ? 'Preparing…' : 'Generate'}</button>
        </div>
      </div>
    })}
  </section>
}
