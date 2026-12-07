/* The HIPAA consent shown in sign-up step 4. The wording is copied exactly from the doctor's form.
   Each item in "pages" is ONE screen. Keep each page short so it fits without scrolling.
   A page has "blocks", shown top to bottom:
     { h: '...' }     a heading
     { p: '...' }     a paragraph ({name} is replaced by the patient's name)
     { list: [...] }  a bullet list
   and a "kind" that adds boxes to fill in:
     'text'      - nothing to fill in
     'contact'   - tick boxes: how we may contact you ("methods" says which ones, see CONTACT_METHODS below)
     'people'    - who else may receive messages
     'sensitive' - what sensitive information may be shared
     'purpose'   - what the shared information may be used for
     'expiration' - how long the authorization lasts (no end date + initials, or an end date)
   Change "version" whenever the wording changes, so we know which version each patient signed. */
export const CONSENT_FORM = {
  name: 'HIPAA consent',
  title: 'HIPAA Consent & Disclosure',
  version: '2026-11-v3',
  // true = the patient must open every page before the "I agree" box can be ticked
  requireAllPages: true,
  pages: [
    {
      kind: 'text',
      blocks: [
        { h: 'FEDERAL GOVERNMENT MANDATE TO COMPLETE THE FOLLOWING DOCUMENTS FOR ALL INDIVIDUALS: READ BELOW FOR DETAILS' },
        { p: 'The following screens have information related to the Health Information Portability Accountability Act (HIPAA). The HIPAA was created to protect the privacy rights of individuals personal health information. It affects all those who are in contact with medical records or personal health information.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { p: 'Under this law, healthcare providers are restricted from sharing information with others regarding health and fitness information or conditions unless a release is signed. The following documents are required by federal legislation by all health care providers to be signed by all patients. Please read the documents attached and indicate how you desire for your information to be shared as a patient. Thank you!' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'Demo Chiropractic Clinic' },
        { h: 'AUTHORIZATION FOR DISCLOSURE OF HEALTH INFORMATION' },
        { p: 'I, {name} authorize Demo Chiropractic Clinic to release my Protected Health Information, as described below, to:' },
      ],
    },
    {
      kind: 'contact',
      blocks: [{ p: 'I request that my appointments be called and/or emailed to me at the following: (CHECK ALL THAT APPLY):' }],
      methods: ['workEmail', 'homeEmail', 'workPhone', 'workVoicemail', 'homePhone'],
    },
    {
      kind: 'contact',
      blocks: [{ p: 'I request that my appointments be called and/or emailed to me at the following: (CHECK ALL THAT APPLY):' }],
      methods: ['homeVoicemail', 'cellPhone', 'cellVoicemail', 'cellSms'],
    },
    {
      kind: 'people',
      blocks: [],
    },
    {
      kind: 'sensitive',
      blocks: [{ p: 'I also specifically authorize that any sensitive information regarding (CHECK ALL THAT APPLY)' }],
    },
    {
      kind: 'purpose',
      blocks: [{ p: 'It is my understanding that the information to be released will be used for the following purposes (CHECK ALL THAT APPLY):' }],
    },
    {
      kind: 'text',
      blocks: [
        { p: 'I understand that if the authorized recipient is not a provider, health plan, or clearinghouse required to comply with federal privacy standards, the information disclosed pursuant to this authorization may no longer be protected by the federal privacy standards and the recipient may redisclose my health information without obtaining any further authorization.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { h: 'INDIVIDUAL’S RIGHTS RELATING TO THIS AUTHORIZATON:' },
        { p: 'I understand that I must be provided with a copy of this form if I choose to sign it.  I understand that I am under no obligation to sign this form and that the practice may not condition my treatment, payment, or enrollment/eligibility for benefits on my decision to sign this form.  I understand that I may revoke this Authorization by notifying the practice in writing of my revocation.' },
      ],
    },
    {
      kind: 'text',
      blocks: [
        { p: 'To obtain information on how to revoke my Authorization or to receive a copy of my revocation, I am to contact: Dr. Jane Demo at 555-010-0100.  I am aware that my revocation will not be effective as to uses and/or disclosures of my health information that the person(s) and or organization(s) listed above have already made in reliance on this Authorization.' },
      ],
    },
    {
      kind: 'expiration',
      blocks: [
        { h: 'EXPIRATION DATE:' },
        { p: 'This Authorization is valid until:' },
      ],
      after: [
        { p: 'I have had an opportunity to review and understand the content of this Authorization form.  By signing this Authorization, I am confirming that it accurately reflects my wishes.' },
      ],
    },
  ],
};

// The ways a patient can be contacted, in the same order and words as the doctor's form.
// "source" is the sign-up box that holds the number or email. 'workEmail' is typed on the consent page itself.
export const CONTACT_METHODS = [
  { key: 'workEmail', label: 'Work Email Address', source: 'workEmail' },
  { key: 'homeEmail', label: 'Home Email Address', source: 'email' },
  { key: 'workPhone', label: 'Work Telephone', source: 'workPhone' },
  { key: 'workVoicemail', label: 'Work Telephone Answering Machine', source: 'workPhone' },
  { key: 'homePhone', label: 'Home Telephone', source: 'homePhone' },
  { key: 'homeVoicemail', label: 'Home Telephone Answering Machine', source: 'homePhone' },
  { key: 'cellPhone', label: 'Cell Telephone', source: 'phone' },
  { key: 'cellVoicemail', label: 'Cell Telephone Answering Machine', source: 'phone' },
  { key: 'cellSms', label: 'Cell Telephone SMS messages', source: 'phone' },
];

// Is this way of contacting ticked? Every way that has a number or email is ticked by default;
// once the patient ticks or unticks a box, their choice (saved in "contacts") wins.
// "values" = { email, phone, homePhone, workPhone, workEmail }
// "Rose K Miller" -> "RKM". Used to fill in the initials on the expiration page for the patient.
export const nameInitials = (name) => (name ?? '').trim().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('');

export const isContactTicked = (contacts, method, values) =>
  contacts[method.key] ?? Boolean(values[method.source]?.trim());