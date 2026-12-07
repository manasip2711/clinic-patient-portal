import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { usePatientPortal } from '../../context/PatientPortalContext';
import { CLINIC } from '../../constants/clinic';
import PersonalSummary from '../portal/PersonalSummary';
import StepPersonal from '../signup/StepPersonal';
import StepInsurance from '../signup/StepInsurance';
import { BTN_RED, BTN_GHOST, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, NOTE, SUCCESS, STATUS } from './portalUi';
import {
  EMPTY_FORM, EMPTY_PLAN, checkAbout, checkContact, checkPlan, checkGuarantor,
  hasPlan, insurancePages, isoDate, splitDate, planForServer, planFromServer,
} from '../../utils/patientForm';

// The server's details -> the same form shape the sign-up uses
const toForm = (d) => {
  const dob = splitDate(d.dateOfBirth);
  return {
    ...EMPTY_FORM,
    firstName: d.firstName ?? '', middleInitial: d.middleInitial ?? '', lastName: d.lastName ?? '',
    dobMonth: dob.month, dobDay: dob.day, dobYear: dob.year,
    gender: d.gender ?? '', maritalStatus: d.maritalStatus ?? '', race: d.race ?? '',
    address: d.address ?? '', city: d.city ?? '', state: d.state ?? '', zip: d.zip ?? '',
    phone: d.phone ?? '', homePhone: d.homePhone ?? '', workPhone: d.workPhone ?? '', email: d.email ?? '',
    smsReminders: d.smsReminders === true,
  };
};

/* "My details": the same boxes as sign-up steps 1 and 2, filled in with what is saved.
   The patient moves through the parts and presses "Save changes" on the last part. */
const MyDetails = ({ onBack }) => {
  const { refresh } = usePatientPortal();
  const [form, setForm] = useState(null);
  const [insurance, setInsurance] = useState({ primary: EMPTY_PLAN, secondary: EMPTY_PLAN, hasSecondary: '' });
  const [page, setPage] = useState(0);
  const [overview, setOverview] = useState(true);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');      // error shown above the buttons
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    patientApi.details()
      .then((d) => {
        if (!alive) return;
        const primary = planFromServer(d.primary);
        const secondary = planFromServer(d.secondary);
        setForm(toForm(d));
        setInsurance({ primary, secondary, hasSecondary: d.secondary ? 'yes' : hasPlan(primary) ? 'no' : '' });
      })
      .catch(() => { if (alive) setMessage(`We could not load your details. Please try again, or call ${CLINIC.phone}.`); });
    return () => { alive = false; };
  }, []);

  const pages = ['about', 'contact', ...insurancePages(insurance)];
  const pageKey = pages[Math.min(page, pages.length - 1)];
  const part = `Part ${page + 1} of ${pages.length}. `;
  const isLast = page >= pages.length - 1;

  const clearError = (key) => { if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined })); };
  const changeForm = (field, value) => {
    setSaved(false);
    setForm((prev) => ({ ...prev, [field]: value }));
    clearError(field.startsWith('dob') ? 'dob' : field);
  };
  const changeInsurance = (which, field, value) => {
    setSaved(false);
    setInsurance((prev) => ({ ...prev, [which]: { ...prev[which], [field]: value } }));
    clearError(`${which}.${field.startsWith('guarantorDob') ? 'guarantorDob' : field}`);
  };
  const sameAddress = (which, ticked) => {
    setInsurance((prev) => ({
      ...prev,
      [which]: ticked
        ? { ...prev[which], sameAddress: true, guarantorAddress: form.address, guarantorCity: form.city, guarantorState: form.state, guarantorZip: form.zip }
        : { ...prev[which], sameAddress: false },
    }));
  };
  const answerSecondary = (answer) => { setSaved(false); setInsurance((prev) => ({ ...prev, hasSecondary: answer })); clearError('hasSecondary'); };

  // The checks for the part on screen
  const check = () => {
    if (pageKey === 'about') return checkAbout(form);
    if (pageKey === 'contact') return checkContact(form, false);
    if (pageKey === 'primary') return checkPlan('primary', insurance.primary, insurance.hasSecondary);
    if (pageKey === 'secondary') {
      const found = checkPlan('secondary', insurance.secondary, 'n/a');
      if (!hasPlan(insurance.secondary) && !found['secondary.company']) found['secondary.company'] = 'Please type the company name, or go back and answer No.';
      return found;
    }
    return checkGuarantor(pageKey.startsWith('primary') ? 'primary' : 'secondary', insurance[pageKey.startsWith('primary') ? 'primary' : 'secondary']);
  };

  const next = async () => {
    setMessage('');
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!isLast) { setPage(page + 1); return; }

    setBusy(true);
    try {
      await patientApi.saveDetails({
        firstName: form.firstName.trim(), middleInitial: form.middleInitial, lastName: form.lastName.trim(),
        dateOfBirth: isoDate(form.dobYear, form.dobMonth, form.dobDay),
        gender: form.gender, maritalStatus: form.maritalStatus, race: form.race,
        address: form.address.trim(), city: form.city.trim(), state: form.state, zip: form.zip,
        phone: form.phone.trim(), homePhone: form.homePhone.trim(), workPhone: form.workPhone.trim(),
        smsReminders: form.smsReminders,
        primary: planForServer(insurance.primary, form),
        secondary: hasPlan(insurance.primary) && insurance.hasSecondary === 'yes' ? planForServer(insurance.secondary, form) : null,
      });
      await refresh();
      setSaved(true);
    } catch (err) {
      setMessage(err.status === 400 && !/validation/i.test(err.message)
        ? err.message
        : `We could not save your changes. Please try again, or call ${CLINIC.phone}.`);
    } finally {
      setBusy(false);
    }
  };

  const previous = () => { setMessage(''); setErrors({}); setPage(page - 1); };

  if (!form) {
    return (
      <>
        <main className={CARD}>{message ? <p role="alert" className={ERROR_TEXT}>{message}</p> : <p role="status" className={STATUS}>Loading your details…</p>}</main>
        <footer className={FOOTER}><button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button></footer>
      </>
    );
  }

  if (overview) {
    const policies = ['primary', 'secondary'].filter(k => hasPlan(insurance[k]) && (k === 'primary' || insurance.hasSecondary === 'yes'))
      .map(k => ({ ...planForServer(insurance[k], form), rank: k === 'primary' ? 'Primary' : 'Secondary' }));
    return <>
      <main className={CARD}><h1 className="text-3xl font-bold text-navy-800">My personal details</h1>
        <div className="profile-summary-scroll"><PersonalSummary profile={{ ...form, dateOfBirth: isoDate(form.dobYear, form.dobMonth, form.dobDay) }} policies={policies} /></div>
      </main>
      <footer className={FOOTER}><button type="button" className={BTN_GHOST} onClick={onBack}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
        <button type="button" className={BTN_RED} onClick={() => { setOverview(false); setPage(0); setSaved(false); }}>Edit details</button></footer>
    </>;
  }

  return (
    <>
      <main className={CARD}>
        {(pageKey === 'about' || pageKey === 'contact')
          ? <StepPersonal page={pageKey} part={part} editing form={form} errors={errors} onChange={changeForm} />
          : <StepInsurance page={pageKey} part={part} insurance={insurance} errors={errors}
              onChange={changeInsurance} onSameAddress={sameAddress} onSecondaryAnswer={answerSecondary} />}
      </main>

      <footer className={FOOTER}>
        {page === 0
          ? <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
          : <button type="button" onClick={previous} disabled={busy} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back</button>}
        <span className="flex-1" />
        {message ? <p role="alert" className={`${ERROR_TEXT} max-w-[46ch] text-right`}>{message}</p>
          : saved ? <p role="status" className={SUCCESS}>Your changes are saved.</p>
            : <span className={`hidden md:block ${NOTE}`}>{isLast ? 'Press Save to keep your changes.' : 'Nothing is changed until you press Save.'}</span>}
        {saved && <button type="button" onClick={() => setOverview(true)} className={BTN_GHOST}>Done</button>}
        <button type="button" onClick={next} disabled={busy} className={BTN_RED}>
          {busy ? 'Saving…' : isLast ? <><Save size={22} aria-hidden />Save changes</> : <>Continue<ArrowRight size={22} aria-hidden /></>}
        </button>
      </footer>
    </>
  );
};

export default MyDetails;
