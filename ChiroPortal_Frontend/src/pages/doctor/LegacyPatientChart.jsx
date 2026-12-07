import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Eye, FileText, Plus, ClipboardCheck, Activity, Heart, UserRound, Printer } from 'lucide-react'
import { useDoctorResource } from '../../utils/useDoctorResource'
import { portalApi, portalRequest, saveBlob } from '../../utils/portalApi'
import { viewHref } from '../../constants/navigation'
import ReportViewer from '../../components/portal/ReportViewer'
import DoctorReports from './DoctorReportList'
import VisitFormWorkspace from './VisitFormWorkspace'
import { inventoryKinds } from '../../constants/patientReportGroups'
import PersonalSummary from '../../components/portal/PersonalSummary'
import QuestionnaireHistory from '../../components/portal/QuestionnaireHistory'
import { LoadState, Notice, Tabs } from '../../components/portal/PortalUI'
import './doctor-workflow.css'

const TABS = [
  { id: 'personal', label: 'Personal details', icon: <UserRound size={20} /> },
  { id: 'intake', label: 'Health & Fitness', icon: <ClipboardCheck size={20} /> },
  { id: 'exam', label: 'Examination', icon: <Activity size={20} /> },
  { id: 'lifestyle', label: 'Lifestyle', icon: <Heart size={20} /> },
  { id: 'reports', label: 'Reports', icon: <Printer size={20} /> },
]
const EXAM_TABS = [
  { id: 'questionnaires', label: 'Visit questionnaires' },
  { id: 'tests', label: 'Rehab / fitness tests' },
  { id: 'reports', label: 'Clinical reports' },
]
function ChartSections({ items }) { return <div className="doctor-chart-sections">{items}</div> }
// The doctor's earlier chart screen. The numbered Patient details menu (pages/doctor/chart) is the current chart;
// this one stays so nothing recorded with the earlier forms is out of reach.
export default function LegacyPatientChart({ patientId }) {
  const [params, setParams] = useSearchParams()
  const { data: patient, error, refresh } = useDoctorResource('doctor/patients/' + patientId)
  const [tab, setTab] = useState(() => TABS.some(item => item.id === params.get('tab')) ? params.get('tab') : 'personal'), [subtab, setSubtab] = useState('questionnaires'), [reportId, setReportId] = useState(null), [problem, setProblem] = useState(''), [image, setImage] = useState(null)
  const [returnForm, setReturnForm] = useState(null)
  useEffect(() => () => { if (image?.url) URL.revokeObjectURL(image.url) }, [image])
  if (!patient) return <LoadState error={error} retry={refresh} />
  const appointmentId = Number(params.get('appointment') || 0)
  const requestedEncounter = Number(params.get('encounter') || 0)
  const encounter = patient.encounters.find(e => e.id === requestedEncounter && (!appointmentId || e.appointmentId === appointmentId))
    ?? (appointmentId ? patient.encounters.find(e => e.appointmentId === appointmentId) : patient.encounters.find(e => !e.completedAtUtc) ?? patient.encounters[0])
  const encounterId = encounter?.id || 0, closed = Boolean(encounter?.completedAtUtc)
  const appointment = patient.appointments.find(a => a.id === appointmentId)
  function updateEncounter(id) { setParams(current => { const next = new URLSearchParams(current); next.set('encounter', id); return next }) }
  function returnToPatients() { setParams({ view: 'doctor-patients' }) }
  async function newEncounter() {
    try { setProblem(''); const next = await portalRequest('doctor/patients/' + patientId + '/encounters', { method: 'POST', body: appointmentId ? { appointmentId } : {} }); await refresh(); updateEncounter(next.id) }
    catch (e) { setProblem(e.message) }
  }
  if (reportId) return <ReportViewer key={reportId} reportId={reportId} doctor onClose={() => setReportId(null)} onReleased={refresh} />
  if (image) return <section className="portal-image-view"><button className="btn-outline" onClick={() => setImage(null)}><ArrowLeft size={20} />Back</button><h1>{image.title}</h1><img src={image.url} alt={image.title} /></section>
  async function pdf(loader, name) { try { setProblem(''); saveBlob(await loader(), name) } catch (e) { setProblem(e.message) } }
  const reportProps = { patient, encounterId, onOpen: setReportId, onChanged: refresh }
  const intakeHistory = [
    ...(patient.questionnaireResponses ?? []),
    ...patient.forms.filter(form => form.isSubmitted && ['health', 'fitness'].includes(form.kind)).map(form => ({ id: form.id, kind: form.kind, format: 'catalog', answersJson: JSON.stringify(form.answers), submittedAtUtc: form.submittedAtUtc || form.updatedAtUtc })),
  ].sort((a, b) => new Date(b.submittedAtUtc) - new Date(a.submittedAtUtc))
  const examTab = EXAM_TABS.some(item => item.id === subtab) ? subtab : 'questionnaires'
  const dateCounts = new Map()
  const encounterOptions = patient.encounters.filter(visit => !appointmentId || visit.appointmentId === appointmentId).map(visit => {
    const start = new Date(visit.startedAtUtc)
    const day = start.toLocaleDateString()
    dateCounts.set(day, (dateCounts.get(day) ?? 0) + 1)
    return { visit, start, day }
  })
  function formWorkspace(group) {
    const key = [patientId, encounterId, group, closed].join('-')
    return <VisitFormWorkspace key={key} group={group} initialKind={returnForm?.key === key ? returnForm.kind : undefined}
      records={patient.forms} patientId={patientId} encounterId={encounterId} closed={closed} onChanged={refresh}
      onOpen={(id, kind) => { setReturnForm(group === 'questionnaires' ? null : { key, kind }); setReportId(id) }} />
  }
  return <section className="portal-screen patient-chart doctor-patient-workflow"><div className="patient-chart-heading">
    <button type="button" className="btn-outline" onClick={returnToPatients}><ArrowLeft size={20} /><span>Patient</span></button>
    <div><p className="eyebrow">Patient #{patientId}</p><h1>{patient.user.firstName} {patient.user.lastName}</h1></div>
    <label>Encounter<select value={encounterId || ''} onChange={e => updateEncounter(e.target.value)}>
      <option value="">Select encounter</option>
      {encounterOptions.map(({ visit, start, day }) => <option key={visit.id} value={visit.id}>
        {day}{dateCounts.get(day) > 1 && ' · ' + start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} {visit.completedAtUtc ? '(Signed)' : '(Open)'}
      </option>)}
    </select></label>
    <button type="button" className="btn-outline new-encounter" disabled={Boolean(appointmentId && appointment?.status !== 'CheckedIn')} onClick={newEncounter}><Plus size={20} /><span>New encounter</span></button></div>
    <Tabs label="Patient chart tab" items={TABS} value={tab} onChange={next => { setProblem(''); setTab(next) }} />
    <Notice>Earlier forms, reports and personal details. <Link to={viewHref('doctor-details', { patient: patientId, ...(encounterId ? { encounter: encounterId } : {}) })}>Back to the Patient details menu</Link></Notice>
    {problem && <Notice error>{problem}</Notice>}
    {appointmentId > 0 && !encounterId && <Notice>Check in this appointment from Patient after both questionnaires are submitted to start its clinical encounter.</Notice>}
    {closed && tab !== 'personal' && <Notice>This encounter is signed. Its findings and notes are read-only.</Notice>}
    <div className="portal-tab-content">{tab === 'personal' && <ChartSections items={[
      <div className="document-row" key="export"><FileText size={24} /><strong>Patient personal details</strong><button className="btn-outline" onClick={() => pdf(() => portalApi.personalPdf(patientId), 'Patient-personal-details.pdf')}><Printer size={20} />PDF / Print</button></div>,
      <PersonalSummary key="summary" profile={{ ...patient.profile, firstName: patient.user.firstName, lastName: patient.user.lastName, email: patient.user.email }} policies={patient.policies} />,
      ...patient.documents.map(doc => <div className="document-row" key={doc.id}><FileText size={24} /><strong>{doc.documentType === 'PhotoId' ? 'Photo ID' : 'Insurance card'}</strong><button className="btn-outline" onClick={async () => { try { const blob = await portalApi.file(doc.id); setImage({ title: doc.documentType === 'PhotoId' ? 'Photo ID' : 'Insurance card', url: URL.createObjectURL(blob) }) } catch (e) { setProblem(e.message) } }}><Eye size={20} />View</button></div>),
      ...patient.consents.map(c => <div className="consent-row" key={c.id}><strong>{c.formName}</strong><p>Signed by {c.signedName} · {new Date(c.signedAtUtc).toLocaleDateString()}</p><button className="btn-outline" onClick={() => pdf(() => portalApi.consent(c.id), 'Signed-consent.pdf')}><Printer size={20} />Consent PDF / Print</button></div>),
      ...(!patient.consents.length ? [<Notice key="unsigned">No signed consent on file.</Notice>] : []),
    ]} />}
    {tab === 'intake' && <><Tabs label="Health and fitness section" value={subtab === 'reports' ? 'reports' : 'questionnaires'} onChange={setSubtab} items={[{ id: 'questionnaires', label: 'Submitted answers' }, { id: 'reports', label: 'Reports' }]} />{subtab === 'reports' ? <DoctorReports {...reportProps} kinds={['health', 'fitness']} /> : <QuestionnaireHistory records={intakeHistory} />}</>}
    {tab === 'exam' && <>
      <Tabs label="Examination section" value={examTab} onChange={setSubtab} items={EXAM_TABS} />
      {!encounterId && <Notice>Create or select an encounter to record findings.</Notice>}
      {examTab === 'questionnaires' && formWorkspace('questionnaires')}
      {examTab === 'tests' && formWorkspace('rehab')}
      {examTab === 'reports' && <DoctorReports {...reportProps} kinds={['rehab', 'fitness-report', 'aggregate-rehab', 'aggregate-fitness', 'wellness-plan']} />}
    </>}
    {tab === 'lifestyle' && <><Tabs label="Lifestyle section" value={subtab === 'reports' ? 'reports' : 'forms'} onChange={setSubtab} items={[{ id: 'forms', label: 'Inventories' }, { id: 'reports', label: 'Reports' }]} />
      {!encounterId && subtab !== 'reports' && <Notice>Create or select an encounter to record findings.</Notice>}
      {subtab === 'reports' ? <DoctorReports {...reportProps} kinds={inventoryKinds} /> : formWorkspace('lifestyle')}
    </>}
    {tab === 'reports' && <DoctorReports {...reportProps} />}
    </div>
  </section>
}
