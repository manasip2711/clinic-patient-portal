/* Shared by the sign-up page and the "My details" page on the patient dashboard:
   the empty form, the checks for each part, and the insurance rules. */
import { NO_INSURANCE, MEDICARE } from '../constants/signupOptions';

export const EMPTY_FORM = {
  firstName: '', middleInitial: '', lastName: '', dobMonth: '', dobDay: '', dobYear: '', gender: '', maritalStatus: '', race: '',
  address: '', city: '', state: '', zip: '', phone: '', homePhone: '', workPhone: '', email: '', password: '',
  smsReminders: true,      // "Text me appointment reminders": ticked to start with; the patient can untick it
};

export const EMPTY_PLAN = {
  company: '', relationship: '', insuranceType: '', subscriberId: '', groupNumber: '',
  guarantorFirstName: '', guarantorLastName: '', guarantorDobMonth: '', guarantorDobDay: '', guarantorDobYear: '',
  guarantorAddress: '', guarantorCity: '', guarantorState: '', guarantorZip: '', guarantorPhone: '', sameAddress: false,
};

// false for original Medicare ("Medicare - Texas", "Medicare Railroad"…): its card has no group number, so the box is hidden and nothing is saved there
export const hasGroupNumber = (company) => !(company ?? '').trim().toLowerCase().startsWith(MEDICARE.toLowerCase());

export const digitCount = (text) => text.replace(/\D/g, '').length;
export const isEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

// true when month/day/year make a real date in the past, after 1900
export const isRealPastDate = (m, d, y) => {
  const month = Number(m), day = Number(d), year = Number(y);
  const date = new Date(year, month - 1, day);
  const real = month && day && year && date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return Boolean(real) && year >= 1900 && date <= new Date();
};

const DATE_MESSAGE = 'Choose the month, then type the day and year.';

export const checkAbout = (f) => {
  const e = {};
  if (!f.firstName.trim()) e.firstName = 'Please type your first name.';
  if (!f.lastName.trim()) e.lastName = 'Please type your last name.';
  if (!isRealPastDate(f.dobMonth, f.dobDay, f.dobYear)) e.dob = DATE_MESSAGE;
  if (!f.gender) e.gender = 'Please choose one.';
  return e;
};

// withLogin = false on "My details", where email and password are not changed
export const checkContact = (f, withLogin = true) => {
  const e = {};
  if (!f.address.trim()) e.address = 'Please type your street address.';
  if (!f.city.trim()) e.city = 'Please type your city.';
  if (!f.state) e.state = 'Choose your state.';
  if (f.zip.length !== 5) e.zip = 'Type 5 digits.';
  if (digitCount(f.phone) < 10) e.phone = 'Please type your 10-digit cell phone number.';
  if (f.homePhone.trim() && digitCount(f.homePhone) < 10) e.homePhone = 'Please type all 10 digits, or leave it empty.';
  if (f.workPhone.trim() && digitCount(f.workPhone) < 10) e.workPhone = 'Please type all 10 digits, or leave it empty.';
  if (withLogin && !isEmail(f.email)) e.email = 'Please type a valid email, like name@email.com.';
  if (withLogin && f.password.length < 8) e.password = 'Your password needs 8 or more characters.';
  return e;
};

export const checkPlan = (which, plan, hasSecondary) => {
  const e = {};
  const k = (field) => `${which}.${field}`;
  if (!plan.company.trim()) e[k('company')] = which === 'secondary'
    ? 'Please type the name of your secondary insurance company.'
    : 'Please choose one. Choose “None” if you have no insurance.';
  if (!plan.company.trim() || plan.company === NO_INSURANCE) return e;
  if (!plan.relationship) e[k('relationship')] = 'Please choose one.';
  if (!plan.insuranceType) e[k('insuranceType')] = 'Please choose one.';
  if (!plan.subscriberId.trim()) e[k('subscriberId')] = 'Please type the ID from your card.';
  if (which === 'primary' && !hasSecondary) e.hasSecondary = 'Please choose Yes or No.';
  return e;
};

export const checkGuarantor = (which, plan) => {
  const e = {};
  const k = (field) => `${which}.${field}`;
  if (!plan.guarantorFirstName.trim()) e[k('guarantorFirstName')] = 'Please type a first name.';
  if (!plan.guarantorLastName.trim()) e[k('guarantorLastName')] = 'Please type a last name.';
  if (!isRealPastDate(plan.guarantorDobMonth, plan.guarantorDobDay, plan.guarantorDobYear)) e[k('guarantorDob')] = DATE_MESSAGE;
  if (!plan.guarantorAddress.trim()) e[k('guarantorAddress')] = 'Please type the street address.';
  if (!plan.guarantorCity.trim()) e[k('guarantorCity')] = 'Please type the city.';
  if (!plan.guarantorState) e[k('guarantorState')] = 'Choose a state.';
  if (plan.guarantorZip.length !== 5) e[k('guarantorZip')] = 'Type 5 digits.';
  if (plan.guarantorPhone.trim() && digitCount(plan.guarantorPhone) < 10) e[k('guarantorPhone')] = 'Please type all 10 digits, or leave it empty.';
  return e;
};

// A plan needs its own policy-holder page only when it is NOT in the patient's own name
export const hasPlan = (plan) => Boolean(plan.company?.trim()) && plan.company !== NO_INSURANCE;
export const needsGuarantor = (plan) => hasPlan(plan) && plan.relationship !== 'Self';

// Which insurance parts to show right now (it changes with the answers)
export const insurancePages = (insurance) => {
  const pages = ['primary'];
  if (needsGuarantor(insurance.primary)) pages.push('primaryGuarantor');
  if (hasPlan(insurance.primary) && insurance.hasSecondary === 'yes') {
    pages.push('secondary');
    if (needsGuarantor(insurance.secondary)) pages.push('secondaryGuarantor');
  }
  return pages;
};

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// "1941-03-14" -> { year: '1941', month: '3', day: '14' }
export const splitDate = (iso) => {
  if (!iso) return { year: '', month: '', day: '' };
  const [y, m, d] = iso.split('-');
  return { year: y, month: String(Number(m)), day: String(Number(d)) };
};

/* One insurance plan as the server wants it (company "None" = no plan).
   When the plan is in the patient's own name, the policy holder is the patient. */
export const planForServer = (plan, form) => {
  if (!hasPlan(plan)) return { company: plan.company || NO_INSURANCE };
  const self = plan.relationship === 'Self';
  return {
    company: plan.company.trim(),
    relationship: plan.relationship,
    insuranceType: plan.insuranceType,
    subscriberId: plan.subscriberId.trim(),
    groupNumber: hasGroupNumber(plan.company) ? plan.groupNumber.trim() : '',
    guarantorFirstName: self ? form.firstName.trim() : plan.guarantorFirstName.trim(),
    guarantorLastName: self ? form.lastName.trim() : plan.guarantorLastName.trim(),
    guarantorAddress: self ? form.address.trim() : plan.guarantorAddress.trim(),
    guarantorCity: self ? form.city.trim() : plan.guarantorCity.trim(),
    guarantorState: self ? form.state : plan.guarantorState,
    guarantorZip: self ? form.zip : plan.guarantorZip,
    guarantorPhone: self ? form.phone.trim() : plan.guarantorPhone.trim(),
    guarantorDateOfBirth: self
      ? isoDate(form.dobYear, form.dobMonth, form.dobDay)
      : isoDate(plan.guarantorDobYear, plan.guarantorDobMonth, plan.guarantorDobDay),
  };
};

// The server's insurance plan -> the form's plan
export const planFromServer = (p) => {
  if (!p) return { ...EMPTY_PLAN };
  const dob = splitDate(p.guarantorDateOfBirth);
  return {
    ...EMPTY_PLAN,
    company: p.company ?? '', relationship: p.relationship ?? '', insuranceType: p.insuranceType ?? '',
    subscriberId: p.subscriberId ?? '', groupNumber: p.groupNumber ?? '',
    guarantorFirstName: p.guarantorFirstName ?? '', guarantorLastName: p.guarantorLastName ?? '',
    guarantorDobMonth: dob.month, guarantorDobDay: dob.day, guarantorDobYear: dob.year,
    guarantorAddress: p.guarantorAddress ?? '', guarantorCity: p.guarantorCity ?? '',
    guarantorState: p.guarantorState ?? '', guarantorZip: p.guarantorZip ?? '', guarantorPhone: p.guarantorPhone ?? '',
  };
};