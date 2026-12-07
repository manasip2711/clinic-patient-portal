import { portalRequest } from './portalApi'

// Calls used by the doctor portal chart (Patient list check-in and Patient details menu items 1 to 9).
// Every route is doctor-only on the server.
const visit = id => 'doctor/visits/' + id

export const chartApi = {
  patientList: (date, q) => portalRequest('doctor/patient-list?' + new URLSearchParams({ ...(date ? { date } : {}), ...(q ? { q } : {}) })),
  checkIn: userId => portalRequest('doctor/patients/' + userId + '/check-in', { method: 'POST', body: {} }),
  chart: encounterId => portalRequest(visit(encounterId) + '/chart'),
  saveSection: (encounterId, code, data, version, autosave = false) => portalRequest(visit(encounterId) + '/sections/' + code, {
    method: 'PUT', body: { data, version: version ?? null, ...(autosave && code === '5' ? { autosave: true } : {}) },
  }),
  // 3 · Examination: extremity exam tables (aft, knee, hip, shoulder, elbow, wrist, hand)
  saveJointExam: (encounterId, body) => portalRequest(visit(encounterId) + '/joint-examination', { method: 'PUT', body }),
  saveRegionExam: (encounterId, key, data, version) => portalRequest(visit(encounterId) + '/region-exams/' + key, { method: 'PUT', body: { data, version: version ?? null } }),
  completeIntake: encounterId => portalRequest(visit(encounterId) + '/complete-intake', { method: 'POST', body: {} }),
  generateReport: (encounterId, body) => portalRequest(visit(encounterId) + '/report-of-findings', { method: 'POST', body }),
  findingsAppointments: (id, refresh = false) => portalRequest(visit(id) + '/report-of-findings/appointments?refresh=' + refresh),
  visitBill: id => portalRequest(visit(id) + '/bill'),
  publishBill: (id, body) => portalRequest(visit(id) + '/bill', { method: 'PUT', body }),
  billStatus: id => portalRequest(visit(id) + '/bill/status', { method: 'POST' }),
  buildFindings: (id, body) => portalRequest(visit(id) + '/report-of-findings/packet', { method: 'POST', body }),
  recordFindingsDelivery: (id, body) => portalRequest(visit(id) + '/report-of-findings/deliveries', { method: 'POST', body }),
  releaseReport: (reportId, version) => portalRequest('doctor/reports/' + reportId + '/release', { method: 'POST', body: { reviewed: true, version } }),

  soap: encounterId => portalRequest(visit(encounterId) + '/soap'),
  saveSoap: (encounterId, body) => portalRequest(visit(encounterId) + '/soap', { method: 'PUT', body }),
  soapReport: (id, version) => portalRequest(visit(id) + '/soap/report', { method: 'POST', body: { version } }),
  reopenSoap: (id, version) => portalRequest(visit(id) + '/soap/reopen', { method: 'POST', body: { version } }),
  cancelSoapEdit: (id, version) => portalRequest(visit(id) + '/soap/cancel-edit', { method: 'POST', body: { version } }),

  recordings: userId => portalRequest('doctor/patients/' + userId + '/recordings'),
  saveRecording: (encounterId, body) => portalRequest(visit(encounterId) + '/recordings', { method: 'POST', body, signal: AbortSignal.timeout(120000) }),
  recordingAudio: id => portalRequest('doctor/recordings/' + id + '/audio', { blob: true }),

  diagnosisCodes: () => portalRequest('doctor/reference/diagnosis-codes'),
  searchDiagnosisCodes: q => portalRequest('doctor/reference/diagnosis-codes/search?' + new URLSearchParams({ q })),
  imagingCenters: () => portalRequest('doctor/reference/imaging-centers'),
  treatmentPlan: () => portalRequest('doctor/reference/treatment-plan'),
  saveEquipment: body => portalRequest('doctor/reference/treatment-plan/equipment', { method: 'POST', body }),
  saveTreatmentCombination: body => portalRequest('doctor/reference/treatment-plan/combinations', { method: 'POST', body }),
  treatmentSuggestions: id => portalRequest(visit(id) + '/treatment-suggestions', { method: 'POST' }),
  deleteTreatmentDraft: (id, version) => portalRequest(visit(id) + '/treatment-plan/draft', { method: 'DELETE', body: { version } }),
  signTreatmentPlan: (id, version) => portalRequest(visit(id) + '/treatment-plan/sign', { method: 'POST', body: { version } }),
  saveImagingCenter: body => portalRequest('doctor/reference/imaging-centers', { method: 'POST', body }),
  attachImagingResult: (encounterId, key, file, version) => {
    const body = new FormData()
    body.append('file', file)
    body.append('version', version)
    return portalRequest(visit(encounterId) + '/imaging/' + encodeURIComponent(key) + '/files', { method: 'POST', body })
  },
  imagingResult: (encounterId, key, id) =>
    portalRequest(visit(encounterId) + '/imaging/' + encodeURIComponent(key) + '/files/' + encodeURIComponent(id), { blob: true }),
  referralDoctors: () => portalRequest('doctor/reference/referral-doctors'),
  saveReferralDoctor: body => portalRequest('doctor/reference/referral-doctors', { method: 'POST', body }),
  examProcedures: () => portalRequest('doctor/reference/exam-procedures'),
  saveProcedureVideo: (id, body) => portalRequest('doctor/reference/exam-procedures/' + id + '/video', { method: 'PUT', body }),
  bodyFatNorms: () => portalRequest('doctor/reference/body-fat-norms'),
}

// Pick lists change rarely, so each one is loaded once per page load and shared by every section that needs it.
const cache = {}
export function loadReference(name) {
  if (name === 'diagnosisCodes') return chartApi.diagnosisCodes()
  if (!cache[name]) cache[name] = chartApi[name]().catch(error => { delete cache[name]; throw error })
  return cache[name]
}
export function forgetReference(name) { delete cache[name] }
