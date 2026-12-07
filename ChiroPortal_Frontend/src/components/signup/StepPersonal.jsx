import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, MessageSquareOff } from 'lucide-react';
import { H1, LEAD, BTN_NAVY, BTN_GHOST, inputClass, digitsOnly, phoneOnly } from './ui';
import { Field, SelectField, DateField } from './fields';
import { US_STATES, GENDERS, MARITAL_STATUSES, RACES } from '../../constants/signupOptions';

/* SMS APPOINTMENT REMINDERS: the wording the patient agrees to. Change it here only (Dr. Demo to confirm). */
const SMS_WORDING = {
  label: 'Send me appointment reminders by text message (SMS) to my cell phone.',
  small: 'Message and data rates may apply. Reply STOP to stop.',
  popupTitle: 'No text message reminders',
  popupText: 'You will NOT receive text message (SMS) reminders for your appointments. You can turn them back on at any time in My details.',
};

// Shown when the patient unticks the box. "OK" keeps reminders off; the other button ticks the box again.
const SmsOffDialog = ({ onKeepOff, onTurnBackOn }) => {
  const okRef = useRef(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onKeepOff(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onKeepOff]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-800/60 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="sms-off-title" aria-describedby="sms-off-text"
        className="flex w-full max-w-[560px] flex-col gap-4 rounded-[24px] bg-white p-[clamp(20px,3.5dvh,32px)] shadow-xl">
        <h2 id="sms-off-title" className="flex items-center gap-3 text-[clamp(21px,3.3dvh,28px)] font-bold text-navy-800">
          <MessageSquareOff size={30} aria-hidden />{SMS_WORDING.popupTitle}
        </h2>
        <p id="sms-off-text" className="text-[clamp(17px,2.6dvh,21px)] leading-snug text-text-2">{SMS_WORDING.popupText}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onTurnBackOn} className={BTN_GHOST}>Turn reminders back on</button>
          <button ref={okRef} type="button" onClick={onKeepOff} className={BTN_NAVY}>OK</button>
        </div>
      </div>
    </div>
  );
};

// The tick box under the phone numbers
const SmsReminderBox = ({ checked, onChange }) => {
  const [showPopup, setShowPopup] = useState(false);
  return (
    <div className="md:col-span-2 lg:col-span-3">
      <label className="flex cursor-pointer flex-row items-start gap-3">
        <input type="checkbox" checked={checked}
          onChange={(e) => { onChange(e.target.checked); if (!e.target.checked) setShowPopup(true); }}
          className="h-[clamp(24px,3.4dvh,30px)] w-[clamp(24px,3.4dvh,30px)] shrink-0 cursor-pointer accent-[#0F2747]" />
        <span className="leading-snug">
          <span className="text-[clamp(16px,2.4dvh,20px)] font-bold text-navy-800">{SMS_WORDING.label}</span>{' '}
          <span className="text-[clamp(14px,2dvh,17px)] font-medium text-text-2">{SMS_WORDING.small}</span>
        </span>
      </label>
      {showPopup && (
        <SmsOffDialog onKeepOff={() => setShowPopup(false)} onTurnBackOn={() => { onChange(true); setShowPopup(false); }} />
      )}
    </div>
  );
};

/* STEP 1: personal info, in two parts so each part fits on one screen.
   Props:
     page     - 'about' (part 1: name, birth date, gender...) or 'contact' (part 2: address, phones, email, password)
     form     - all the values typed so far
     errors   - { fieldName: 'message' }
     onChange - onChange(fieldName, newValue)
     part     - optional "Part 1 of 4. " text (the dashboard's "My details" page has more parts)
     editing  - true on the dashboard: the email is shown but cannot be changed, and there is no password box */
const StepPersonal = ({ page, form, errors, onChange, part, editing = false }) => {
  const [showPassword, setShowPassword] = useState(false);
  const set = (field) => (e) => onChange(field, e.target.value);

  if (page === 'about') {
    return (
      <>
        <div>
          <h1 className={H1}>Tell us about you</h1>
          <p className={LEAD}>{part ?? 'Part 1 of 2. '}Fill in each box, then press Continue.</p>
        </div>

        <div className="-mx-1 grid min-h-0 flex-1 gap-x-6 gap-y-[2dvh] overflow-y-auto p-1 [align-content:safe_center] md:grid-cols-2 lg:grid-cols-3">
          <Field label="First name" error={errors.firstName}>
            <input className={inputClass(errors.firstName)} autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
          </Field>

          <Field label="Middle initial" hint="(if any)" error={errors.middleInitial}>
            <input className={inputClass(errors.middleInitial)} autoComplete="additional-name" maxLength={1}
              value={form.middleInitial} onChange={(e) => onChange('middleInitial', e.target.value.replace(/[^a-z]/gi, '').toUpperCase())} />
          </Field>

          <Field label="Last name" error={errors.lastName}>
            <input className={inputClass(errors.lastName)} autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
          </Field>

          <DateField label="Date of birth" autoCompletePrefix="bday" error={errors.dob}
            value={{ month: form.dobMonth, day: form.dobDay, year: form.dobYear }}
            onChange={(part, value) => onChange(`dob${part[0].toUpperCase()}${part.slice(1)}`, value)} />

          <SelectField label="Gender" options={GENDERS} value={form.gender} error={errors.gender} onChange={(v) => onChange('gender', v)} />

          <SelectField label="Marital status" hint="(optional)" options={MARITAL_STATUSES} value={form.maritalStatus}
            onChange={(v) => onChange('maritalStatus', v)} />

          <SelectField label="Race" hint="(optional)" options={RACES} value={form.race} onChange={(v) => onChange('race', v)} />
        </div>
      </>
    );
  }

  // page === 'contact'
  return (
    <>
      <div>
        <h1 className={H1}>How can we reach you?</h1>
        <p className={LEAD}>{part ?? 'Part 2 of 2. '}Fill in each box, then press Continue.</p>
      </div>

      <div className="-mx-1 grid min-h-0 flex-1 gap-x-6 gap-y-[2dvh] overflow-y-auto p-1 [align-content:safe_center] md:grid-cols-2 lg:grid-cols-3">
        <Field label="Street address" error={errors.address}>
          <input className={inputClass(errors.address)} autoComplete="street-address" value={form.address} onChange={set('address')} />
        </Field>

        <Field label="City" error={errors.city}>
          <input className={inputClass(errors.city)} autoComplete="address-level2" value={form.city} onChange={set('city')} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <SelectField label="State" options={US_STATES} placeholder="State" value={form.state} error={errors.state}
            onChange={(v) => onChange('state', v)} />
          <Field label="Zip" error={errors.zip}>
            <input className={inputClass(errors.zip, 'px-3')} inputMode="numeric" autoComplete="postal-code"
              value={form.zip} onChange={(e) => onChange('zip', digitsOnly(e.target.value, 5))} />
          </Field>
        </div>

        <Field label="Cell phone" error={errors.phone}>
          <input className={inputClass(errors.phone)} type="tel" autoComplete="tel" inputMode="tel" placeholder="281-555-0100" value={form.phone} onChange={(e) => onChange('phone', phoneOnly(e.target.value))} />
        </Field>

        <Field label="Home phone" hint="(optional)" error={errors.homePhone}>
          <input className={inputClass(errors.homePhone)} type="tel" inputMode="tel" value={form.homePhone} onChange={(e) => onChange('homePhone', phoneOnly(e.target.value))} />
        </Field>

        <Field label="Work phone" hint="(optional)" error={errors.workPhone}>
          <input className={inputClass(errors.workPhone)} type="tel" inputMode="tel" value={form.workPhone} onChange={(e) => onChange('workPhone', phoneOnly(e.target.value))} />
        </Field>

        <SmsReminderBox checked={form.smsReminders} onChange={(v) => onChange('smsReminders', v)} />

        <Field label="Email" hint={editing ? '(call us to change it)' : undefined} error={errors.email} className="lg:col-span-2">
          <input className={inputClass(errors.email, 'read-only:bg-surface read-only:text-text-2')} type="email" autoComplete="email"
            readOnly={editing} value={form.email} onChange={set('email')} />
        </Field>

        {!editing && <Field label="Password" hint="(8+ characters)" error={errors.password}>
          <div className="relative">
            <input className={inputClass(errors.password, 'pr-[110px]')} type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              value={form.password} onChange={set('password')} />
            <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-1.5 right-2 flex items-center gap-2 rounded-lg px-3 text-[clamp(15px,2.2dvh,18px)] font-bold text-navy-800 hover:bg-surface-2">
              {showPassword ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </Field>}
      </div>
    </>
  );
};

export default StepPersonal;