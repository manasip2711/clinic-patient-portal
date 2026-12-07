import { useState } from 'react';
import { FileText, ArrowLeft, ArrowRight, Check, Printer } from 'lucide-react';
import { CONTACT_METHODS, isContactTicked, nameInitials } from '../../constants/consentForm';
import { LABEL, INPUT, INPUT_ERROR, ERROR_TEXT, BTN_GHOST, BTN_NAVY, inputClass } from './ui';
import { CheckBox } from './fields';

// Puts the patient's name into the text where the form says {name}
const fillName = (text, name) => text.replaceAll('{name}', name || '__________');

// Opens the whole form in a new window and prints it
const printConsent = (form, name) => {
  const win = window.open('', '_blank', 'width=800,height=900');
  if (!win) return;
  const doc = win.document;
  doc.title = form.title;
  const add = (tag, text) => {
    const el = doc.createElement(tag);
    el.textContent = text;
    doc.body.appendChild(el);
    return el;
  };
  add('h1', form.title);
  form.pages.forEach((page) => {
    [...page.blocks, ...(page.after ?? [])].forEach((block) => {
      if (block.h) add('h2', block.h);
      if (block.p) add('p', fillName(block.p, name));
      if (block.info) add('p', `Patient name: ${name}    Dated: ${new Date().toLocaleString('en-US')}`);
      if (block.list) {
        const ul = add('ul', '');
        block.list.forEach((item) => { const li = doc.createElement('li'); li.textContent = item; ul.appendChild(li); });
      }
    });
  });
  doc.body.style.cssText = 'font-family: Arial, sans-serif; font-size: 14pt; line-height: 1.5; margin: 40px;';
  win.focus();
  win.print();
};

/* One heading, paragraph, list or name/date line of a form page */
  export const Block = ({ block, name, dated }) => {
  if (block.h) return <h2 className="text-[clamp(17px,2.6dvh,22px)] font-bold leading-snug text-navy-800">{block.h}</h2>;
  if (block.p) return <p>{fillName(block.p, name)}</p>;
  if (block.info) {
    return (
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-[#F6F8FB] px-4 py-2">
        <dt className="font-bold text-navy-800">Patient name:</dt><dd>{name}</dd>
        <dt className="font-bold text-navy-800">Dated:</dt><dd>{dated ?? new Date().toLocaleString('en-US')}</dd>
      </dl>
    );
  }
  if (block.list) {
    return (
      <ul className={`list-disc space-y-[0.4dvh] pl-7 ${block.columns ? 'gap-x-8 md:columns-2 xl:columns-3' : ''}`}>
        {block.list.map((item) => <li key={item} className="break-inside-avoid">{item}</li>)}
      </ul>
    );
  }
  return null;
};

const SMALL_INPUT = '!h-[clamp(44px,6dvh,54px)]';
const HINT = 'text-[clamp(14px,2dvh,17px)] font-medium text-muted';

/* The ticks and boxes on the 'contact', 'people', 'sensitive', 'purpose' and 'expiration' pages */
const PageChoices = ({ kind, methods = [], consent, contactValues, patientName, errors, onChange }) => {
  const set = (key) => (value) => onChange(key, value);

  if (kind === 'contact') {
    return (
      <div className="grid gap-x-6 gap-y-[1.6dvh] md:grid-cols-2 xl:grid-cols-3">
        {CONTACT_METHODS.filter((m) => methods.includes(m.key)).map((method) => {
          const values = { ...contactValues, workEmail: consent.workEmail };
          const value = values[method.source]?.trim() ?? '';
          // Only the phones and emails the patient gave in step 1 are shown (ticked and filled in). Anything not given is left out.
          if (!value) return null;
          return (
            <div key={method.key} className="flex min-w-0 flex-col gap-1.5">
              <CheckBox checked={isContactTicked(consent.contacts, method, values)}
                onChange={(ticked) => onChange('contacts', { ...consent.contacts, [method.key]: ticked })}>
                {method.label}
              </CheckBox>
              {/* Filled in from step 1, so the patient does not type it again */}
              <div aria-label={`${method.label}: ${value}`}
                className={`${INPUT} !h-auto min-h-[clamp(44px,6dvh,54px)] !px-3 py-1 flex items-center break-all !text-[clamp(15px,2.2dvh,18px)] leading-tight bg-[#F6F8FB] text-navy-800`}>
                {value}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (kind === 'people') {
    return (
      <label className={LABEL}>
        <span>List spouse and/or other family members or individuals at work authorized to receive email, telephone calls and messages</span>
        <input className={INPUT} placeholder="For example: Jane Smith (wife)" value={consent.authorizedPeople}
          onChange={(e) => onChange('authorizedPeople', e.target.value)} />
        <span className={HINT}>Leave empty if no one else.</span>
      </label>
    );
  }

  if (kind === 'sensitive') {
    return (
      <div className="flex flex-col gap-[1.4dvh]">
        <CheckBox checked={consent.shareExamResults} onChange={set('shareExamResults')}>Examination Results,</CheckBox>
        <CheckBox checked={consent.shareReports} onChange={set('shareReports')}>Health and/or Fitness Reports, or</CheckBox>
        <input aria-label="Other sensitive information" className={`${INPUT} ${SMALL_INPUT}`} value={consent.shareOther}
          onChange={(e) => onChange('shareOther', e.target.value)} />
        <p className="text-text-2">be released to the above referenced recipients.</p>
      </div>
    );
  }

  if (kind === 'expiration') {
    // Starts on "No end date" with the initials already filled in from the patient's name
    const noEnd = consent.expiry !== 'date';
    const initials = consent.initials ?? nameInitials(patientName);
    const radio = 'h-7 w-7 shrink-0 accent-[#0F2747]';
    const row = 'flex flex-row flex-wrap items-center gap-3 text-[clamp(15px,2.3dvh,19px)] font-semibold text-navy-800';
    return (
      <div role="radiogroup" aria-label="This Authorization is valid until" className="flex flex-col gap-[1.4dvh]">
        <div className={row}>
          <label className="flex flex-row cursor-pointer items-center gap-3 whitespace-nowrap text-[clamp(15px,2.3dvh,19px)] font-semibold">
            <input type="radio" name="expiry" className={radio} checked={noEnd} onChange={() => onChange('expiry', 'none')} />
            1) No end date: (Patient Initials)
          </label>
          <input aria-label="Patient initials" maxLength={5} disabled={!noEnd} value={noEnd ? initials : ''}
            className={`${inputClass(errors.initials, SMALL_INPUT)} !w-28 uppercase disabled:bg-surface`}
            onChange={(e) => onChange('initials', e.target.value.toUpperCase())} />
        </div>
        {errors.initials && <span role="alert" className={ERROR_TEXT}>{errors.initials}</span>}
        <div className={row}>
          <label className="flex flex-row cursor-pointer items-center gap-3 whitespace-nowrap text-[clamp(15px,2.3dvh,19px)] font-semibold">
            <input type="radio" name="expiry" className={radio} checked={!noEnd} onChange={() => onChange('expiry', 'date')} />
            or 2) End date:
          </label>
          <input aria-label="End date" type="date" disabled={noEnd} value={noEnd ? '' : consent.endDate ?? ''}
            min={new Date().toLocaleDateString('en-CA')}
            className={`${inputClass(errors.endDate, SMALL_INPUT)} !w-auto disabled:bg-surface`}
            onChange={(e) => onChange('endDate', e.target.value)} />
        </div>
        {errors.endDate && <span role="alert" className={ERROR_TEXT}>{errors.endDate}</span>}
      </div>
    );
  }

  if (kind === 'purpose') {
    return (
      <div className="flex flex-col gap-[1.4dvh]">
        <CheckBox checked={consent.purposeRequest} onChange={set('purposeRequest')}>At the request of the individual (no purpose need be specified)</CheckBox>
        <CheckBox checked={consent.purposeMedical} onChange={set('purposeMedical')}>Additional Medical Care</CheckBox>
        <label className="flex flex-row items-center gap-3 text-[clamp(15px,2.3dvh,19px)] font-semibold text-navy-800">
          <span className="whitespace-nowrap">Other (Specify):</span>
          <input className={`${INPUT} ${SMALL_INPUT}`} value={consent.purposeOther} onChange={(e) => onChange('purposeOther', e.target.value)} />
        </label>
      </div>
    );
  }

  return null;
};

/* STEPS 4 and 5: one consent form (paged) and its signature.
   Props:
     form          - CONSENT_FORM (HIPAA) or INFORMED_CONSENT_FORM
     consent       - { agreed, signedName, seenAll, contacts, workEmail, authorizedPeople, share..., purpose... }
     contactValues - { email, phone, homePhone, workPhone } from step 1, shown next to each tick box
     patientName   - the name from step 1, put into the form text
     errors        - { agreed?, signedName?, workEmail? }
     onChange(key, value) */
const StepConsent = ({ form, consent, contactValues = {}, patientName, errors, onChange }) => {
  const [page, setPage] = useState(0);
  const total = form.pages.length;
  const current = form.pages[page];
  const mustReadAll = form.requireAllPages && !consent.seenAll;

  const goTo = (next) => {
    setPage(next);
    if (next === total - 1) onChange('seenAll', true); // reached the last page
  };

  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const smallBtn = '!h-[clamp(46px,6.2dvh,56px)] !px-5 !text-[clamp(16px,2.3dvh,19px)]';

  return (
    <>
      {/* The title is in the box below and under the step circle, so it is only read out by screen readers here */}
      <h1 className="sr-only">{form.name}</h1>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-[2dvh] lg:grid-cols-[1.5fr_1fr] lg:grid-rows-1 lg:gap-5">
        {/* The form, one page at a time */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-[20px] border-2 border-[#DDE3EC]">
          <div className="flex items-center gap-3 border-b-2 border-[#DDE3EC] bg-[#F6F8FB] px-4 py-[1.2dvh] text-[clamp(16px,2.4dvh,20px)] font-bold text-navy-800">
            <FileText size={22} aria-hidden />
            <span className="flex-1">{form.title}</span>
            <button type="button" onClick={() => printConsent(form, patientName)} className={`${BTN_GHOST} !h-[clamp(40px,5.2dvh,48px)] !px-4 !text-[clamp(14px,2dvh,17px)]`}>
              <Printer size={18} aria-hidden />Print
            </button>
          </div>

          {/* Keep pages short so this never scrolls. If a page IS too long for a small screen, it scrolls instead of being cut off. */}
          <div aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-[1.4dvh] overflow-y-auto px-5 py-[1.8dvh] text-[clamp(16px,2.4dvh,21px)] leading-normal text-ink">
            {current.blocks.map((block, i) => <Block key={i} block={block} name={patientName} />)}
            <PageChoices kind={current.kind} methods={current.methods} consent={consent} contactValues={contactValues} patientName={patientName} errors={errors} onChange={onChange} />
            {current.after?.map((block, i) => <Block key={`after-${i}`} block={block} name={patientName} />)}
          </div>

          <div className="flex items-center gap-3 border-t-2 border-[#DDE3EC] px-4 py-[1.2dvh]">
            <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)} className={`${BTN_GHOST} ${smallBtn}`}>
              <ArrowLeft size={20} aria-hidden />Previous page
            </button>
            <span className="flex-1 text-center text-[clamp(16px,2.3dvh,19px)] font-bold text-navy-800">Page {page + 1} of {total}</span>
            <button type="button" disabled={page === total - 1} onClick={() => goTo(page + 1)} className={`${BTN_NAVY} ${smallBtn}`}>
              Next page<ArrowRight size={20} aria-hidden />
            </button>
          </div>
        </div>

        {/* Agree + signature */}
        <div className="grid min-h-0 content-center gap-x-4 gap-y-[1.4dvh] sm:grid-cols-2 lg:grid-cols-1 lg:gap-y-[1.8dvh]">
          <label className={`flex flex-row items-start gap-3.5 rounded-2xl border-2 p-[clamp(10px,1.6dvh,16px)] sm:col-span-2 lg:col-span-1 text-[clamp(16px,2.4dvh,20px)] font-semibold leading-snug
            ${mustReadAll ? 'cursor-not-allowed border-[#C9D1DD] bg-[#F6F8FB] text-muted' : 'cursor-pointer border-navy-800 bg-[#F6F8FB] text-navy-800'}`}>
            <input type="checkbox" className="peer sr-only" disabled={mustReadAll}
              checked={consent.agreed} onChange={(e) => onChange('agreed', e.target.checked)} />
            <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 peer-focus-visible:ring-4 peer-focus-visible:ring-navy-800/30
              ${consent.agreed ? 'border-navy-800 bg-navy-800 text-white' : 'border-[#7C8696] bg-white text-transparent'}`}>
              <Check size={24} strokeWidth={3} />
            </span>
            <span>
              I have read all {total} pages and I agree.
              {mustReadAll && <span className="mt-1 block text-[0.85em] font-medium">Please read to the last page first.</span>}
            </span>
          </label>
          {errors.agreed && <p role="alert" className={`${ERROR_TEXT} sm:col-span-2 lg:col-span-1`}>{errors.agreed}</p>}

          <label className={LABEL}>
            Type your full name to sign
            <input className={`${INPUT} ${errors.signedName ? INPUT_ERROR : ''}`} autoComplete="name"
              value={consent.signedName} onChange={(e) => onChange('signedName', e.target.value)} />
            {errors.signedName && <span role="alert" className={ERROR_TEXT}>{errors.signedName}</span>}
          </label>

          <div className={LABEL}>
            <span>Today’s date <span className="hidden font-medium text-muted lg:inline">(filled in for you)</span></span>
            <div className={`${INPUT} flex items-center bg-[#F6F8FB]`}>{today}</div>
          </div>
        </div>
      </div>
    </>
  );
};

export default StepConsent;