import { Check } from 'lucide-react';
import { LABEL, ERROR_TEXT, inputClass, digitsOnly } from './ui';

// Small building blocks shared by the sign-up steps.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// One label with its box and its error message underneath
export const Field = ({ label, hint, error, className = '', children }) => (
  <label className={`${LABEL} ${className}`}>
    <span>{label}{hint && <span className="font-medium text-muted"> {hint}</span>}</span>
    {children}
    {error && <span role="alert" className={ERROR_TEXT}>{error}</span>}
  </label>
);

// A drop-down list. "placeholder" is the first, empty choice.
export const SelectField = ({ label, hint, value, onChange, options, error, placeholder = 'Choose…', disabled, className }) => (
  <Field label={label} hint={hint} error={error} className={className}>
    <select className={inputClass(error, 'px-3 disabled:bg-surface disabled:text-muted')} value={value} disabled={disabled}
      onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  </Field>
);

/* Month list + day + year (easier for seniors than a pop-up calendar).
   value = { month, day, year }; onChange(part, newValue) where part is 'month' | 'day' | 'year' */
export const DateField = ({ label, value, onChange, error, autoCompletePrefix }) => (
  <fieldset className={LABEL}>
    <legend className="mb-[0.8dvh]">{label}</legend>
    <div className="grid grid-cols-[1.5fr_0.8fr_1fr] gap-2">
      <select aria-label={`${label}: month`} className={inputClass(error, 'px-2')} value={value.month}
        autoComplete={autoCompletePrefix ? `${autoCompletePrefix}-month` : 'off'} onChange={(e) => onChange('month', e.target.value)}>
        <option value="">Month</option>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <input aria-label={`${label}: day`} placeholder="Day" inputMode="numeric" className={inputClass(error, 'px-3')}
        autoComplete={autoCompletePrefix ? `${autoCompletePrefix}-day` : 'off'}
        value={value.day} onChange={(e) => onChange('day', digitsOnly(e.target.value, 2))} />
      <input aria-label={`${label}: year`} placeholder="Year" inputMode="numeric" className={inputClass(error, 'px-3')}
        autoComplete={autoCompletePrefix ? `${autoCompletePrefix}-year` : 'off'}
        value={value.year} onChange={(e) => onChange('year', digitsOnly(e.target.value, 4))} />
    </div>
    {error && <span role="alert" className={ERROR_TEXT}>{error}</span>}
  </fieldset>
);

// A large tick box with its text beside it
export const CheckBox = ({ checked, onChange, children, disabled, className = '' }) => (
  <label className={`flex flex-row items-center gap-3 text-[clamp(15px,2.3dvh,19px)] font-semibold leading-snug
    ${disabled ? 'cursor-not-allowed text-muted' : 'cursor-pointer text-navy-800'} ${className}`}>
    <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 peer-focus-visible:ring-4 peer-focus-visible:ring-navy-800/30
      ${checked ? 'border-navy-800 bg-navy-800 text-white' : 'border-[#7C8696] bg-white text-transparent'}`}>
      <Check size={20} strokeWidth={3} />
    </span>
    <span className="min-w-0">{children}</span>
  </label>
);

// Two big Yes / No buttons. value is 'yes', 'no' or ''.
export const YesNo = ({ label, value, onChange, error }) => (
  <fieldset className={LABEL}>
    <legend className="mb-[0.8dvh]">{label}</legend>
    <div className="flex gap-3">
      {['yes', 'no'].map((option) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}
          className={`h-[clamp(50px,7.8dvh,62px)] min-w-[120px] flex-1 rounded-[14px] border-2 text-[clamp(18px,2.7dvh,23px)] font-bold
            ${value === option ? 'border-navy-800 bg-navy-800 text-white' : error ? 'border-brand bg-white text-navy-800' : 'border-[#7C8696] bg-white text-navy-800'}`}>
          {option === 'yes' ? 'Yes' : 'No'}
        </button>
      ))}
    </div>
    {error && <span role="alert" className={ERROR_TEXT}>{error}</span>}
  </fieldset>
);