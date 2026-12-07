import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Phone, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { CLINIC } from '../../constants/clinic';
import { CONSENT_FORM, CONTACT_METHODS, isContactTicked, nameInitials } from '../../constants/consentForm';
import { INFORMED_CONSENT_FORM, TELEHEALTH_CONSENT_FORM } from '../../constants/informedConsentForm';
import { useAuth } from '../../context/AuthContext';
import { signupApi } from '../../utils/signupApi';
import {
  EMPTY_FORM, EMPTY_PLAN, isEmail, checkAbout, checkContact, checkPlan, checkGuarantor,
  hasPlan, insurancePages, isoDate, planForServer,
} from '../../utils/patientForm';
import Stepper from '../../components/signup/Stepper';
import StepPersonal from '../../components/signup/StepPersonal';
import StepInsurance from '../../components/signup/StepInsurance';
import StepDocuments from '../../components/signup/StepDocuments';
import StepConsentForms from '../../components/signup/StepConsentForms';
import { CONSENT_FORMS } from '../../utils/consentText';
import { BTN_RED, BTN_GHOST, H1, LEAD, ERROR_TEXT } from '../../components/signup/ui';
import PhoneNumber from '../../components/PhoneNumber';

/* EASY THINGS TO CHANGE */
const STEPS = ['Personal info', 'Insurance', 'ID & cards', 'Consent forms'];   // names under the circles
const ID_PHOTOS_REQUIRED = false;        // true = patients cannot continue without both card photos
const SIGN_IN_PATH = '/?view=sign-in';         // your sign-in page address

// Step 4: all consent forms (HIPAA, informed, telehealth) with ONE signature
const EMPTY_CONSENT = {
  read: {},            // { hipaa: true, ... } once the patient reached the last page of that form
  signed: false,       // true after "Sign all forms" in the signature pop-up
  agreed: false, signedName: '',
  contacts: {}, workEmail: '', authorizedPeople: '',
  // Every tick box on the HIPAA form starts ticked (the doctor's request). Contact boxes are ticked in isContactTicked().
  shareExamResults: true, shareReports: true, shareOther: '',
  purposeRequest: true, purposeMedical: true, purposeOther: '',
  // Expiration page: 'none' = no end date (initials start filled in from the name; null = not changed yet), 'date' = end date
  expiry: 'none', initials: null, endDate: '',
};

// The signature needs the "I agree" tick and a typed name
const checkSignature = (signature) => {
  const e = {};
  if (!signature.agreed) e.agreed = 'Please tick the box to agree.';
  if (signature.signedName.trim().length < 2) e.signedName = 'Please type your full name.';
  return e;
};


const PatientSignUp = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);                  // 1 to 4, or 'done'
  const [page, setPage] = useState(0);                  // which part of the step (0 = first)
  const [form, setForm] = useState(EMPTY_FORM);
  const [insurance, setInsurance] = useState({ primary: EMPTY_PLAN, secondary: EMPTY_PLAN, hasSecondary: '' });
  const [docs, setDocs] = useState({ photoId: null, insuranceCard: null, insuranceCardBack: null, secondaryInsuranceCard: null, secondaryInsuranceCardBack: null });
  const [consent, setConsent] = useState(EMPTY_CONSENT);
  // The initials on the HIPAA expiration page: typed by the patient, or filled in from their name
  const hipaaInitials = () => consent.initials ?? nameInitials([form.firstName, form.middleInitial, form.lastName].join(' '));
  const [signOpen, setSignOpen] = useState(false);      // the signature pop-up in step 4
  const [errors, setErrors] = useState({});
  const [pageError, setPageError] = useState('');       // one message shown above the buttons
  const [busy, setBusy] = useState(false);

  // The parts of each step. Step 2 depends on the insurance answers.
  const withSecondary = hasPlan(insurance.primary) && insurance.hasSecondary === 'yes';   // a secondary insurance is being added
  const pagesOf = (s) => ({ 1: ['about', 'contact'], 2: insurancePages(insurance), 3: withSecondary ? ['documents', 'secondaryDocuments'] : ['documents'], 4: ['consents'] }[s] ?? []);
  const pages = pagesOf(step);
  const pageKey = pages[Math.min(page, pages.length - 1)];
  const part = pages.length > 1 ? `Part ${page + 1} of ${pages.length}. ` : '';   // e.g. "Part 2 of 3. "

  const clearError = (key) => { if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined })); };

  const changeForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field.startsWith('dob') ? 'dob' : field);
  };

  const changeInsurance = (which, field, value) => {
    setInsurance((prev) => ({ ...prev, [which]: { ...prev[which], [field]: value } }));
    clearError(`${which}.${field.startsWith('guarantorDob') ? 'guarantorDob' : field}`);
  };

  // "Same address as mine": copy the patient's address into the policy holder's address
  const sameAddress = (which, ticked) => {
    setInsurance((prev) => ({
      ...prev,
      [which]: ticked
        ? { ...prev[which], sameAddress: true, guarantorAddress: form.address, guarantorCity: form.city, guarantorState: form.state, guarantorZip: form.zip }
        : { ...prev[which], sameAddress: false },
    }));
    if (ticked) setErrors((prev) => ({ ...prev, [`${which}.guarantorAddress`]: undefined, [`${which}.guarantorCity`]: undefined, [`${which}.guarantorState`]: undefined, [`${which}.guarantorZip`]: undefined }));
  };

  const answerSecondary = (answer) => {
    setInsurance((prev) => ({ ...prev, hasSecondary: answer }));
    clearError('hasSecondary');
  };

  // Moves forward one part, or to the next step after the last part
  const goForward = () => {
    setPageError('');
    if (page < pages.length - 1) setPage(page + 1);
    else { setStep(step + 1); setPage(0); }
  };

  const goBack = () => {
    setPageError(''); setErrors({});
    if (page > 0) setPage(page - 1);
    else { setStep(step - 1); setPage(pagesOf(step - 1).length - 1); }
  };

  // Shows the errors; returns true when there are none
  const passes = (found) => {
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  /* The red button on each part */
  const continueFromPart = async () => {
    setPageError('');
    if (pageKey === 'about') { if (passes(checkAbout(form))) goForward(); return; }

    if (pageKey === 'contact') {
      if (!passes(checkContact(form))) return;
      setBusy(true);
      try {
        const available = await signupApi.emailAvailable(form.email.trim());
        if (!available) { setErrors({ email: 'This email already has an account. Please sign in instead.' }); return; }
        goForward();
      } catch {
        setPageError(`We could not check your details right now. Please try again, or call ${CLINIC.phone}.`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (pageKey === 'primary') { if (passes(checkPlan('primary', insurance.primary, insurance.hasSecondary))) goForward(); return; }
    if (pageKey === 'secondary') {
      const found = checkPlan('secondary', insurance.secondary, 'n/a');
      if (!hasPlan(insurance.secondary) && !found['secondary.company']) found['secondary.company'] = 'Please type the company name, or go back and answer No.';
      if (passes(found)) goForward();
      return;
    }
    if (pageKey === 'primaryGuarantor' || pageKey === 'secondaryGuarantor') {
      const which = pageKey.startsWith('primary') ? 'primary' : 'secondary';
      if (passes(checkGuarantor(which, insurance[which]))) goForward();
      return;
    }

    if (pageKey === 'documents') {
      if (ID_PHOTOS_REQUIRED && (!docs.photoId || !docs.insuranceCard || !docs.insuranceCardBack)) { setPageError('Please add your ID and both sides of your insurance card to continue.'); return; }
      goForward();
      return;
    }
    if (pageKey === 'secondaryDocuments') {
      if (ID_PHOTOS_REQUIRED && (!docs.secondaryInsuranceCard || !docs.secondaryInsuranceCardBack)) { setPageError('Please add both sides of your secondary insurance card to continue.'); return; }
      goForward();
      return;
    }

    if (pageKey === 'consents') {
      const unread = CONSENT_FORMS.filter((f) => !consent.read[f.key]);
      if (unread.length) { setPageError(`Please open and read ${unread.length === 1 ? `the ${unread[0].short}` : `all ${CONSENT_FORMS.length} forms`} first.`); return; }
      if (!consent.signed) { setErrors({}); setSignOpen(true); return; }
      await finish();
    }
  };

  /* "Sign all forms" in the signature pop-up */
  const signForms = () => {
    const found = checkSignature(consent);
    const workEmailMethod = CONTACT_METHODS.find((m) => m.key === 'workEmail');
    if (isContactTicked(consent.contacts, workEmailMethod, { workEmail: consent.workEmail }) && !isEmail(consent.workEmail)) found.workEmail = 'Please type the work email, or untick it.';
    if (consent.expiry === 'date') {
      if (!consent.endDate) found.endDate = 'Please choose the end date, or choose No end date.';
      else if (consent.endDate < new Date().toLocaleDateString('en-CA')) found.endDate = 'The end date cannot be in the past.';
    } else if (!hipaaInitials().trim()) found.initials = 'Please type your initials.';
    if (!passes(found)) return;
    setConsent((prev) => ({ ...prev, signed: true }));
    setSignOpen(false);
    setPageError('');
  };

  // Adds one insurance plan to the form data as "primary.company", "primary.subscriberId", ...
  const appendPlan = (data, which, plan) => {
    Object.entries(planForServer(plan, form)).forEach(([name, value]) => data.append(`${which}.${name}`, value));
  };

  /* LAST STEP -> finished */
  const finish = async () => {
    if (!consent.signed || !passes(checkSignature(consent))) { setSignOpen(true); return; }

    const data = new FormData();
    data.append('firstName', form.firstName.trim());
    data.append('middleInitial', form.middleInitial);
    data.append('lastName', form.lastName.trim());
    data.append('dateOfBirth', isoDate(form.dobYear, form.dobMonth, form.dobDay));
    data.append('gender', form.gender);
    data.append('maritalStatus', form.maritalStatus);
    data.append('race', form.race);
    data.append('address', form.address.trim());
    data.append('city', form.city.trim());
    data.append('state', form.state);
    data.append('zip', form.zip);
    data.append('phone', form.phone.trim());
    data.append('homePhone', form.homePhone.trim());
    data.append('workPhone', form.workPhone.trim());
    data.append('smsReminders', form.smsReminders ? 'true' : 'false');   // text message reminders allowed?
    data.append('email', form.email.trim());
    data.append('password', form.password);

    appendPlan(data, 'primary', insurance.primary);
    if (hasPlan(insurance.primary) && insurance.hasSecondary === 'yes') appendPlan(data, 'secondary', insurance.secondary);

    // The patient's HIPAA choices, saved together with the consent record
    const values = { email: form.email.trim(), phone: form.phone.trim(), homePhone: form.homePhone.trim(), workPhone: form.workPhone.trim(), workEmail: consent.workEmail.trim() };
    const authorization = {
      contactMethods: CONTACT_METHODS.filter((m) => isContactTicked(consent.contacts, m, values)).map((m) => ({ method: m.label, value: values[m.source] })),
      authorizedPeople: consent.authorizedPeople.trim(),
      sensitiveInformation: { examinationResults: consent.shareExamResults, healthOrFitnessReports: consent.shareReports, other: consent.shareOther.trim() },
      purposes: { atRequestOfIndividual: consent.purposeRequest, additionalMedicalCare: consent.purposeMedical, other: consent.purposeOther.trim() },
      expiration: consent.expiry === 'date'
        ? { noEndDate: false, endDate: consent.endDate }
        : { noEndDate: true, initials: hipaaInitials().trim() },
      authorizationDate: new Date().toLocaleDateString('en-CA'),   // the date shown in the signature pop-up (today)
    };
    data.append('authorizationJson', JSON.stringify(authorization));
    data.append('consentFormName', CONSENT_FORM.name);
    data.append('consentFormVersion', CONSENT_FORM.version);
    data.append('signedName', consent.signedName.trim());
    data.append('informedConsentFormName', INFORMED_CONSENT_FORM.name);
    data.append('informedConsentFormVersion', INFORMED_CONSENT_FORM.version);
    data.append('informedConsentSignedName', consent.signedName.trim());   // one signature covers all forms
    data.append('telehealthConsentFormName', TELEHEALTH_CONSENT_FORM.name);
    data.append('telehealthConsentFormVersion', TELEHEALTH_CONSENT_FORM.version);
    if (docs.photoId) data.append('photoId', docs.photoId);
    if (docs.insuranceCard) data.append('insuranceCard', docs.insuranceCard);            // front
    if (docs.insuranceCardBack) data.append('insuranceCardBack', docs.insuranceCardBack);  // back
    if (withSecondary && docs.secondaryInsuranceCard) data.append('secondaryInsuranceCard', docs.secondaryInsuranceCard);
    if (withSecondary && docs.secondaryInsuranceCardBack) data.append('secondaryInsuranceCardBack', docs.secondaryInsuranceCardBack);

    setBusy(true);
    try {
      await signupApi.submit(data);
      // Sign the new patient in and take them to their dashboard.
      // If signing in fails, show the "all signed up" screen so they can sign in by hand.
      const signedIn = await login(form.email.trim(), form.password).then(() => true).catch(() => false);
      if (signedIn) navigate('/patient?welcome=1', { replace: true });
      else setStep('done');
    } catch (err) {
      if (err.status === 409) {
        setErrors({ email: 'This email already has an account. Please sign in instead.' });
        setStep(1); setPage(1);
      } else if (err.status === 400) {
        // Our own checks send a clear sentence; the automatic ones only say "validation errors occurred"
        setPageError(/validation/i.test(err.message) ? 'Please go back and check each box, then try again.' : err.message);
      } else {
        setPageError(`We could not finish your sign up right now. Please try again, or call ${CLINIC.phone}.`);
      }
    } finally {
      setBusy(false);
    }
  };

  // The small text beside the red button: what comes next
  const DESCRIBE = {
    contact: 'your address and phone', primary: 'your insurance', primaryGuarantor: 'the policy holder',
    secondary: 'your secondary insurance', secondaryGuarantor: 'the secondary policy holder',
    documents: 'a photo of your ID', secondaryDocuments: 'your secondary insurance card', consents: 'the consent forms',
  };
  const nextKey = page < pages.length - 1 ? pages[page + 1] : pagesOf(step + 1)[0];
  const note = pageKey === 'consents' ? (consent.signed ? 'This is the last step.' : 'Read all forms, then sign once.')
    : (pageKey === 'documents' || pageKey === 'secondaryDocuments') && !ID_PHOTOS_REQUIRED ? 'No card with you? You can bring it to your visit.'
      : `Next: ${DESCRIBE[nextKey]}`;
  const isLast = pageKey === 'consents';
  const patientName = [form.firstName.trim(), form.middleInitial, form.lastName.trim()].filter(Boolean).join(' ');

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#EEF1F6] text-ink">

      {/* TOP BAR */}
      <header className="flex h-[clamp(56px,9dvh,76px)] shrink-0 items-center gap-3.5 px-4 md:px-8">
        <Link to="/" className="flex items-center gap-3.5" aria-label={`${CLINIC.name}, home page`}>
          <img src="/logo.png" alt="" className="h-[66%] max-h-[52px] min-h-[38px] rounded-full object-cover" style={{ aspectRatio: '1' }} />
          <span className="hidden whitespace-nowrap text-[clamp(18px,2.9dvh,26px)] font-bold text-navy-800 lg:block">{CLINIC.name}</span>
        </Link>
        <span className="flex-1" />
        <PhoneNumber className="flex items-center gap-2.5 whitespace-nowrap text-[clamp(17px,2.5dvh,22px)] font-semibold text-navy-800">
          <Phone size={22} aria-hidden /><span className="hidden lg:inline">Need help? Call</span> <b>{CLINIC.phone}</b>
        </PhoneNumber>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-[1.6dvh] px-4 pb-[2dvh] md:px-8">

        {step !== 'done' && <Stepper steps={STEPS} current={step} />}

        {/* THE WHITE CARD: one part at a time */}
        <main id="main" className="flex min-h-0 flex-1 flex-col gap-[1.5dvh] overflow-y-auto rounded-3xl bg-white px-5 py-[2.2dvh] shadow-[0_4px_24px_rgba(15,39,71,0.06)] md:px-8 lg:overflow-hidden">
          {step === 1 && <StepPersonal page={pageKey} form={form} errors={errors} onChange={changeForm} />}
          {step === 2 && (
            <StepInsurance page={pageKey} part={part} insurance={insurance} errors={errors}
              onChange={changeInsurance} onSameAddress={sameAddress} onSecondaryAnswer={answerSecondary} />
          )}
          {step === 3 && <StepDocuments page={pageKey} part={part} docs={docs} onChange={(key, file) => { setPageError(''); setDocs((prev) => ({ ...prev, [key]: file })); }} />}
          {step === 4 && (
            <StepConsentForms consent={consent} errors={errors} patientName={patientName} signOpen={signOpen}
              contactValues={{ email: form.email.trim(), phone: form.phone.trim(), homePhone: form.homePhone.trim(), workPhone: form.workPhone.trim() }}
              onChange={(key, value) => { setConsent((prev) => ({ ...prev, [key]: value })); clearError(key); setPageError(''); }}
              onOpenSign={() => { setErrors({}); setSignOpen(true); }} onCloseSign={() => setSignOpen(false)} onSign={signForms} />
          )}

          {step === 'done' && (
            <div role="status" className="flex flex-1 flex-col items-center justify-center gap-[2dvh] text-center">
              <span className="flex h-[clamp(64px,11dvh,96px)] w-[clamp(64px,11dvh,96px)] items-center justify-center rounded-full bg-[#E3F3E9] text-[#1E7A46]">
                <Check size={52} strokeWidth={3} aria-hidden />
              </span>
              <h1 className={H1}>You’re all signed up, {form.firstName.trim()}!</h1>
              <p className={LEAD}>Your account is ready. Please sign in to see your dashboard.</p>
              <div className="mt-[1dvh] flex flex-wrap justify-center gap-3">
                <Link to="/" className={BTN_GHOST}>Back to home</Link>
                <Link to={SIGN_IN_PATH} className={BTN_RED}>Sign in</Link>
              </div>
            </div>
          )}
        </main>

        {/* BOTTOM BUTTONS */}
        {step !== 'done' && (
          <footer className="flex shrink-0 flex-wrap items-center gap-3">
            {step === 1 && page === 0
              ? <Link to="/" className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to home</Link>
              : <button type="button" onClick={goBack} disabled={busy} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back</button>}

            <span className="flex-1" />

            {pageError
              ? <p role="alert" className={`${ERROR_TEXT} max-w-[46ch] text-right`}>{pageError}</p>
              : <span className="hidden text-[clamp(14px,2.1dvh,18px)] font-semibold text-text-2 md:block">{note}</span>}

            {pageKey === 'contact' && errors.email?.includes('already') && <Link to={SIGN_IN_PATH} className={BTN_GHOST}>Sign in</Link>}

            <button type="button" onClick={continueFromPart} disabled={busy} className={BTN_RED}>
              {busy ? 'Please wait…' : isLast ? (consent.signed ? 'Finish sign up' : 'Sign the forms') : 'Continue'}
              {!busy && (isLast ? <Check size={22} strokeWidth={3} aria-hidden /> : <ArrowRight size={22} aria-hidden />)}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};

export default PatientSignUp;