// Calls for the patient dashboard. Backend: Controllers/PatientPortalController.cs
// Every call sends the sign-in token, so the server knows which patient is asking.
import { TOKEN_KEY, USER_KEY, API_ROOT } from './api';

const BASE = `${API_ROOT}/patient`;

const authHeader = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const readError = async (response) => {
  const text = (await response.text())?.trim() ?? '';
  try {
    const data = JSON.parse(text);
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.title === 'string' && data.title) return data.title;
  } catch { /* not JSON */ }
  return `Request failed (${response.status})`;
};

const call = async (path, options = {}) => {
  const response = await fetch(`${BASE}${path}`, { cache: 'no-store', ...options, headers: { ...authHeader(), ...options.headers } });
  if (response.status === 401) {
    // The sign-in has expired: forget it, so the page sends the patient to sign in again
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event('space-chiro:unauthorized'));
  }
  if (!response.ok) {
    const error = new Error(await readError(response));
    error.status = response.status;
    throw error;
  }
  return response;
};

const json = async (path, options) => {
  const response = await call(path, options);
  return response.status === 204 ? null : response.json();
};

const send = (method, path, body) =>
  json(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const patientApi = {
  summary: () => json('/summary'),
  visitStatement: () => json('/visit-statement'),
  saveVisitStatement: (input) => send('PUT', '/visit-statement', input),

  details: () => json('/details'),
  saveDetails: (details) => send('PUT', '/details', details),

  documents: () => json('/documents'),
  // The picture itself, as a File (so the same card component as the sign-up can show it)
  documentFile: async (doc) => {
    const blob = await (await call(`/documents/${doc.id}/file`)).blob();
    return new File([blob], `${doc.documentType}.${blob.type.split('/')[1] || 'jpg'}`, { type: blob.type });
  },
  uploadDocument: (documentType, file) => {
    const data = new FormData();
    data.append('documentType', documentType);
    data.append('file', file);
    return json('/documents', { method: 'POST', body: data });   // no Content-Type: the browser adds it
  },
  deleteDocument: (id) => json(`/documents/${id}`, { method: 'DELETE' }),

  consents: () => json('/consents'),

  
  // The patient's visits, oldest first. Each one has isUpcoming true or false.
  appointments: () => json('/appointments'),

  // kind = 'health' or 'fitness'. Every saved copy, newest first.
  questionnaires: (kind) => json(`/questionnaires/${kind}`),
  saveQuestionnaire: (kind, answers) => send('POST', `/questionnaires/${kind}`, { answersJson: JSON.stringify(answers) }),
};
