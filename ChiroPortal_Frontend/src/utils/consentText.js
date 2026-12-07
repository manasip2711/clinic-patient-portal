import { CONSENT_FORM, CONTACT_METHODS } from '../constants/consentForm';
import { INFORMED_CONSENT_FORM, TELEHEALTH_CONSENT_FORM } from '../constants/informedConsentForm';
import { makePdf } from './simplePdf';

/* Turns a consent form (constants/consentForm.js, informedConsentForm.js) into plain "paper" lines,
   the same way for the on-screen form viewer, Print and Download.
   formSheets(form, name) -> one list per page of { kind: 'h' | 'p' | 'li' | 'box', text }
   The tick-box pages of the HIPAA form are shown as an empty paper form: the patient's own choices
   are made in the signature pop-up, not on these pages. */

// The forms in the sign-up "Consent forms" step, in order. "short" is the name on the row and in the signature pop-up.
export const CONSENT_FORMS = [
  { key: 'hipaa', form: CONSENT_FORM, short: 'HIPAA Consent & Disclosure', about: 'Who we may share your health information with, and how we may contact you' },
  { key: 'informed', form: INFORMED_CONSENT_FORM, short: 'Informed Consent', about: 'About chiropractic care, exams and treatment' },
  { key: 'telehealth', form: TELEHEALTH_CONSENT_FORM, short: 'Telehealth Consent', about: 'About visits by phone or video' },
];

// Today as "November 17, 2026" (the authorization date)
export const todayLong = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const BLANK = '____________';

const blockLines = (block, name) => {
  if (block.h) return [{ kind: 'h', text: block.h }];
  if (block.p) return [{ kind: 'p', text: block.p.replaceAll('{name}', name || BLANK) }];
  if (block.info) return [{ kind: 'p', text: `Patient name: ${name || BLANK}     Dated: ${new Date().toLocaleDateString('en-US')}` }];
  if (block.list) return block.list.map((item) => ({ kind: 'li', text: item }));
  return [];
};

// The empty boxes of the HIPAA tick-box pages, worded as on the doctor's paper form
const choiceLines = (page) => {
  switch (page.kind) {
    case 'contact':
      return CONTACT_METHODS.filter((m) => page.methods?.includes(m.key)).map((m) => ({ kind: 'box', text: m.label }));
    case 'people':
      return [{ kind: 'p', text: `List spouse and/or other family members or individuals at work authorized to receive email, telephone calls and messages: ${BLANK}` }];
    case 'sensitive':
      return [
        { kind: 'box', text: 'Examination Results,' },
        { kind: 'box', text: 'Health and/or Fitness Reports, or' },
        { kind: 'box', text: BLANK },
        { kind: 'p', text: 'be released to the above referenced recipients.' },
      ];
    case 'purpose':
      return [
        { kind: 'box', text: 'At the request of the individual (no purpose need be specified)' },
        { kind: 'box', text: 'Additional Medical Care' },
        { kind: 'box', text: `Other (Specify): ${BLANK}` },
      ];
    case 'expiration':
      return [{ kind: 'p', text: `1) No end date: (Patient Initials) ${BLANK}     or 2) End date: ${BLANK}` }];
    default:
      return [];
  }
};

export const formSheets = (form, name) => form.pages.map((page) => [
  ...page.blocks.flatMap((block) => blockLines(block, name)),
  ...choiceLines(page),
  ...(page.after ?? []).flatMap((block) => blockLines(block, name)),
]);

// The form's own wording as one text, as saved in the backend's Config/consentTexts.json
// ({name} and {signedDate} are filled in when a signed copy is shown)
export const formArchiveText = (form) => form.pages
  .flatMap((page) => [...page.blocks, ...(page.after ?? [])])
  .map((block) => {
    if (block.h) return block.h;
    if (block.p) return block.p;
    if (block.info) return 'Patient name: {name}    Signed on: {signedDate}';
    if (block.list) return block.list.map((item) => `• ${item}`).join('\n');
    return '';
  })
  .filter(Boolean)
  .join('\n\n');

const lineText = (line) => (line.kind === 'li' ? `• ${line.text}` : line.kind === 'box' ? `☐ ${line.text}` : line.text);

// Opens the whole form in a new window and prints it
export const printForm = (form, name) => {
  const win = window.open('', '_blank', 'width=800,height=900');
  if (!win) return false;
  const doc = win.document;
  doc.title = form.title;
  const add = (tag, text) => { const el = doc.createElement(tag); el.textContent = text; doc.body.appendChild(el); return el; };
  add('h1', form.title);
  formSheets(form, name).flat().forEach((line) => add(line.kind === 'h' ? 'h2' : 'p', lineText(line)));
  doc.body.style.cssText = 'font-family: "Times New Roman", serif; font-size: 14pt; line-height: 1.5; margin: 40px;';
  win.focus();
  win.print();
  return true;
};

// Saves the whole form as a PDF file
export const downloadFormPdf = (form, name) => {
  const lines = formSheets(form, name).flat().map((line) => ({ text: lineText(line), bold: line.kind === 'h', gap: line.kind === 'li' || line.kind === 'box' ? 3 : 7 }));
  const url = URL.createObjectURL(makePdf({ title: form.title, lines }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${form.title.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
