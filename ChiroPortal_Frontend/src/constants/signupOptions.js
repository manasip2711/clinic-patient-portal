/* Choices for the drop-down lists in the patient sign-up.
   To add, remove or rename a choice, edit the list here. The page updates by itself. */

export const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS',
  'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC',
  'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

export const GENDERS = ['Male', 'Female'];   // Dr. Demo: only Male and Female

export const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated', 'Other'];

export const RACES = [
  'American Indian or Alaska Native',
  'Asian',
  'Black or African American',
  'Caucasian',
  'Hispanic or Latino',
  'Native Hawaiian or Pacific Islander',
  'Two or more races',
  'Other',
  'Prefer not to say',
];

// "Relationship to insured": who the insurance policy belongs to
export const RELATIONSHIPS = ['Self', 'Spouse', 'Child', 'Other'];

// The first choice means "I have no insurance". Keep it first.
export const NO_INSURANCE = 'None';
// The last choice: a company that is not on the list. Keep it last.
export const OTHER_INSURANCE = 'Other';
// Original Medicare cards have no group number, so that box is hidden for any company whose name STARTS with
// "Medicare" (for example Medicare and Medicare Railroad). Medicare Advantage plans (e.g. "Aetna Medicare
// Advantage Plan") DO have one. The companies themselves are in the InsurancePlans table, not in the code.
export const MEDICARE = 'Medicare';

// CHECK WITH THE DOCTOR: the requirement document did not list these, so this is a starting list.
export const INSURANCE_TYPES = ['PPO', 'HMO', 'EPO', 'POS', 'Medicare', 'Medicare Supplement', 'Medicaid', 'Workers’ Compensation', 'Auto / Personal Injury', 'Other'];
// Secondary insurance also offers "Supplemental" (e.g. a Medigap plan), placed just before "Other".
export const SECONDARY_INSURANCE_TYPES = [...INSURANCE_TYPES.slice(0, -1), 'Supplemental', 'Other'];