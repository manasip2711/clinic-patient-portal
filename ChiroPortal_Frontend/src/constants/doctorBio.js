/* The doctor's full bio, shown on the "About Doctor" page (the home page's "Read full bio" opens it).
   PORTFOLIO VERSION: every name and detail below is fictional sample text.

   To add or change the bio, edit only this list:
     - each section has a heading and its lines (one line = one row on the page);
     - an empty string '' leaves a small gap.
   Long sections are split over several pages automatically, so nothing scrolls. */
export const DOCTOR_BIO = {
  name: 'Jane Demo, D.C.',
  title: 'Doctor of Chiropractic',
  sections: [
    {
      heading: 'Clinic',
      lines: [
        'Demo Chiropractic Clinic (sample practice)',
        '123 Main Street, Springfield, TX  75000',
        'Telephone: 555-010-0100, Facsimile: 555-010-0101, E-mail: info@example.com',
      ],
    },
    {
      heading: 'Education',
      lines: [
        'Doctor of Chiropractic, Example College of Chiropractic',
        'B.S. in Exercise Science, Example State University',
      ],
    },
    {
      heading: 'Professional Interests',
      lines: [
        'Gentle, low-force care for older adults',
        'Rehabilitation after back and neck injuries',
        'Exercise and posture programs for healthy aging',
      ],
    },
    {
      heading: 'Background',
      lines: [
        'Dr. Demo is a fictional doctor used to show how this website presents a real practitioner\'s background.',
        'Replace this text with the clinic doctor\'s own biography, education and memberships.',
      ],
    },
  ],
};
