// src/utils/signupApi.js
// Calls for the 3-step patient sign-up. The backend lives in Controllers/PatientSignupController.cs
// Vite forwards /api to http://127.0.0.1:5223 (see vite.config.js).

import { API_ROOT } from './api';

const BASE = `${API_ROOT}/patient-signup`;

// Reads the API's { message } (or validation { title }) so the page can show a useful error
const readApiError = async (response) => {
  const text = (await response.text())?.trim() ?? '';
  try {
    const data = JSON.parse(text);
    if (typeof data?.message === 'string' && data.message) return data.message;
    if (typeof data?.title === 'string' && data.title) return data.title;
  } catch { /* not JSON */ }
  return `Request failed (${response.status})`;
};

const fail = async (response) => {
  const error = new Error(await readApiError(response));
  error.status = response.status;
  throw error;
};

export const signupApi = {
  // GET /api/patient-signup/email-available?email=...   ->  { available: true | false }
  emailAvailable: async (email) => {
    const response = await fetch(`${BASE}/email-available?email=${encodeURIComponent(email)}`);
    if (!response.ok) await fail(response);
    return (await response.json()).available === true;
  },

  // POST /api/patient-signup   (multipart form: text fields + the two photos)
  // Do NOT set a Content-Type header here; the browser adds the right one for file uploads.
  submit: async (formData) => {
    const response = await fetch(BASE, { method: 'POST', body: formData });
    if (!response.ok) await fail(response);
    return response.json();
  },
};
