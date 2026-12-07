import { TOKEN_KEY, USER_KEY, API_ROOT, readApiErrorMessage } from './api'

export async function portalRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const headers = { ...(token ? { Authorization: 'Bearer ' + token } : {}) }
  const body = options.body
  if (body && !(body instanceof FormData) && !(body instanceof Blob)) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${API_ROOT}/` + path, { ...options, body: body && !(body instanceof FormData) && !(body instanceof Blob) ? JSON.stringify(body) : body, headers: { ...headers, ...options.headers }, cache: 'no-store' })
  if (response.status === 401) {
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY)
    window.dispatchEvent(new Event('space-chiro:unauthorized'))
  }
  if (!response.ok) {
    const error = new Error(await readApiErrorMessage(response))
    error.status = response.status
    throw error
  }
  return options.blob ? response.blob() : response.status === 204 ? null : response.json()
}
export const portalApi = {
  me: () => portalRequest('portal/me'),
  bills: () => portalRequest('portal/bills'),
  signBill: (id, body) => portalRequest('portal/bills/' + id + '/acknowledgment', { method: 'POST', body }),
  checkout: id => portalRequest('portal/bills/' + id + '/checkout', { method: 'POST' }),
  billStatus: id => portalRequest('portal/bills/' + id + '/status', { method: 'POST' }),
  billPdf: id => portalRequest('portal/bills/' + id + '/pdf', { blob: true }),
  profile: body => portalRequest('portal/profile', { method: 'PUT', body }),
  form: (kind, body, patientId) => portalRequest(patientId ? 'doctor/patients/' + patientId + '/forms/' + kind : 'portal/forms/' + kind, { method: 'PUT', body }),
  generateReport: (patientId, kind, encounterId) => portalRequest('doctor/patients/' + patientId + '/reports', {
    method: 'POST', body: { kind, encounterId },
  }),
  report: (id, part) => portalRequest('records/reports/' + id + (part ? '?part=' + encodeURIComponent(part) : '')),
  pdf: (id, part) => portalRequest('records/reports/' + id + '/pdf' + (part ? '?part=' + encodeURIComponent(part) : ''), { blob: true }),
  file: (id) => portalRequest('records/documents/' + id, { blob: true }),
  requestConsentRenewal: id => portalRequest('consents/' + id + '/renewal-request', { method: 'POST' }),
  signTelehealth: body => portalRequest('consents/telehealth/sign', { method: 'POST', body }),
  renewConsent: (id, body) => portalRequest('consents/' + id + '/renew', { method: 'POST', body }),
  signedConsent: (id, sharedSignup = false) => portalRequest('records/consents/' + id + (sharedSignup ? '?signupTelehealth=true' : '')),
  consent: id => portalRequest('records/consents/' + id + '/pdf', { blob: true }),
  personalPdf: userId => portalRequest('records/patients/' + userId + '/pdf', { blob: true }),
}
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
