import { useEffect, useRef, useState } from 'react';
import { FileText, Eye, Printer, Download, X, ChevronLeft, ChevronRight, Check, PenLine, Minus, Plus } from 'lucide-react';
import { CONTACT_METHODS, isContactTicked, nameInitials } from '../../constants/consentForm';
import { CONSENT_FORMS, todayLong, formSheets, printForm, downloadFormPdf } from '../../utils/consentText';
import { BTN_GHOST, BTN_NAVY, BTN_RED, H1, LEAD, INPUT, ERROR_TEXT, inputClass } from './ui';

/* SIGN-UP STEP 4: all consent forms in one step.
   1. Each form has an "Open form" button. The form opens page by page like a PDF, with Print and Download.
   2. On the last page, "I have read it" marks the form as read.
   3. When all forms are read, ONE signature covers them all: the pop-up asks for "I agree", the typed name,
      shows the authorization date (today), and holds the HIPAA choices (already ticked) and "Valid until". */

const SMALL_BTN = '!h-[clamp(44px,6.2dvh,54px)] !px-4 !text-[clamp(15px,2.2dvh,18px)]';
const ICON_BTN = 'flex h-[clamp(44px,6.2dvh,54px)] w-[clamp(44px,6.2dvh,54px)] shrink-0 items-center justify-center rounded-xl bg-white text-navy-800 shadow-[inset_0_0_0_2px_#DDE3EC] hover:bg-surface disabled:opacity-40';
const ZOOMS = [100, 115, 130, 150];

/* A pop-up box over the page. Escape closes it. */
const Popup = ({ label, onClose, className = '', children }) => {
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,39,71,0.55)] p-[clamp(8px,2.5dvh,24px)]">
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
        className={`flex max-h-full w-full flex-col overflow-hidden rounded-3xl bg-white text-navy-800 shadow-[0_24px_60px_rgba(15,39,71,0.35)] outline-none ${className}`}>
        {children}
      </section>
    </div>
  );
};

/* One form, page by page like a PDF. "I have read it" lights up on the last page. */
export const FormViewer = ({ item, patientName, alreadyRead, onClose, onRead }) => {
  const sheets = formSheets(item.form, patientName);
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [reachedEnd, setReachedEnd] = useState(alreadyRead || sheets.length === 1);
  const last = sheets.length - 1;
  const goTo = (next) => { setPage(next); if (next === last) setReachedEnd(true); };

  return (
    <Popup label={item.short} onClose={onClose} className="h-full max-w-[1240px]">
      <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b-2 border-[#DDE3EC] px-[clamp(12px,2vw,24px)] py-[1.2dvh]">
        <FileText size={24} className="text-brand" aria-hidden />
        <h2 className="min-w-0 flex-1 text-[clamp(18px,2.8dvh,24px)] font-bold leading-tight">{item.short}</h2>
        <button type="button" onClick={() => printForm(item.form, patientName)} className={`${BTN_GHOST} ${SMALL_BTN}`}><Printer size={20} aria-hidden />Print</button>
        <button type="button" onClick={() => downloadFormPdf(item.form, patientName)} className={`${BTN_GHOST} ${SMALL_BTN}`}><Download size={20} aria-hidden /><span className="hidden sm:inline">Download</span></button>
        <button type="button" onClick={onClose} aria-label="Close the form" className={ICON_BTN}><X size={22} strokeWidth={2.5} aria-hidden /></button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-[clamp(8px,1.6vw,22px)] bg-[#5B6576] p-[clamp(8px,1.6dvh,16px)]">
        <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)} aria-label="Previous page"
          className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-navy-800 disabled:opacity-40 md:flex">
          <ChevronLeft size={28} strokeWidth={2.6} aria-hidden />
        </button>
        {/* The "paper". Zooming makes the words bigger; then the paper scrolls. */}
        <article aria-live="polite" aria-label={`Page ${page + 1} of ${sheets.length}`}
          className="flex h-full w-full max-w-[min(100%,calc((100dvh_-_180px)_*_0.85))] flex-col gap-[1.1em] overflow-y-auto bg-white px-[clamp(16px,3vw,40px)] py-[clamp(14px,3dvh,34px)] font-serif leading-[1.5] text-[#111111] shadow-[0_6px_18px_rgba(0,0,0,0.3)]"
          style={{ fontSize: `calc(${ZOOMS[zoom] / 100} * clamp(15px, 2.25dvh, 18px))` }}>
          {page === 0 && <p className="text-center font-bold">Demo Chiropractic Clinic · {item.form.title}</p>}
          {sheets[page].map((line, i) => {
            if (line.kind === 'h') return <h3 key={i} className="font-bold">{line.text}</h3>;
            if (line.kind === 'li') return <p key={i} className="-mt-[0.6em] pl-[1.2em] -indent-[1.2em]">• {line.text}</p>;
            if (line.kind === 'box') return <p key={i} className="-mt-[0.6em]">☐ {line.text}</p>;
            return <p key={i}>{line.text}</p>;
          })}
          {page === last && <p className="mt-auto pt-[1em]">Patient signature: ____________________ &nbsp; Date: __________</p>}
        </article>
        <button type="button" disabled={page === last} onClick={() => goTo(page + 1)} aria-label="Next page"
          className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-navy-800 disabled:opacity-40 md:flex">
          <ChevronRight size={28} strokeWidth={2.6} aria-hidden />
        </button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t-2 border-[#DDE3EC] px-[clamp(12px,2vw,24px)] py-[1.2dvh]">
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label="Smaller words" className={ICON_BTN}><Minus size={22} strokeWidth={2.6} aria-hidden /></button>
          <span className="w-14 text-center text-[clamp(15px,2.2dvh,18px)] font-bold">{ZOOMS[zoom]}%</span>
          <button type="button" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label="Bigger words" className={ICON_BTN}><Plus size={22} strokeWidth={2.6} aria-hidden /></button>
        </div>
        <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)} aria-label="Previous page" className={`${ICON_BTN} md:hidden`}><ChevronLeft size={24} aria-hidden /></button>
        <span className="flex-1 text-center text-[clamp(16px,2.5dvh,20px)] font-bold">
          Page {page + 1} of {sheets.length}
          {page === last && <span className="hidden font-semibold text-[#1E7A46] lg:inline"> · You reached the last page</span>}
        </span>
        <button type="button" disabled={page === last} onClick={() => goTo(page + 1)} aria-label="Next page" className={`${ICON_BTN} md:hidden`}><ChevronRight size={24} aria-hidden /></button>
        {page < last && !reachedEnd
          ? <button type="button" onClick={() => goTo(page + 1)} className={`${BTN_NAVY} ${SMALL_BTN}`}>Next page<ChevronRight size={20} aria-hidden /></button>
          : <button type="button" onClick={onRead} className={`${BTN_RED} ${SMALL_BTN}`}><Check size={20} strokeWidth={3} aria-hidden />I have read it</button>}
      </div>
    </Popup>
  );
};

// Short names for the contact tick boxes in the pop-up (the form's own wording is what gets saved)
const SHORT_CONTACT = {
  homeEmail: 'Home email', workEmail: 'Work email', workPhone: 'Work phone', workVoicemail: 'Work answering machine',
  homePhone: 'Home phone', homeVoicemail: 'Home answering machine', cellPhone: 'Cell phone', cellVoicemail: 'Cell answering machine', cellSms: 'Cell text (SMS)',
};

const Tick = ({ checked, onChange, children }) => (
  <label className="flex cursor-pointer flex-row items-center gap-2 text-[clamp(15px,2.2dvh,17px)] font-semibold">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-[22px] w-[22px] shrink-0 accent-[#0F2747]" />
    {children}
  </label>
);

const GROUP_TITLE = 'text-[clamp(13px,1.9dvh,15px)] font-bold text-text-2';
const SMALL_INPUT = '!h-[clamp(40px,5.2dvh,46px)] !px-3 !text-[clamp(15px,2.2dvh,17px)]';

/* The one signature for all forms */
const SignDialog = ({ consent, contactValues, patientName, errors, onChange, onClose, onSign }) => {
  const values = { ...contactValues, workEmail: consent.workEmail };
  // Only the phones and emails the patient gave are offered
  const contacts = CONTACT_METHODS.filter((m) => values[m.source]?.trim());
  const set = (key) => (value) => onChange(key, value);
  const initials = consent.initials ?? nameInitials(patientName);

  return (
    <Popup label="Sign the consent forms" onClose={onClose} className="max-w-[1120px]">
      <div className="flex min-h-0 flex-col gap-[1.6dvh] overflow-y-auto px-[clamp(16px,2.4vw,30px)] py-[1.8dvh]">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <p className="text-[clamp(14px,2dvh,16px)] font-bold text-brand">One signature for all {CONSENT_FORMS.length} forms</p>
            <h2 className="text-[clamp(22px,3.6dvh,30px)] font-bold leading-tight">Sign your consent forms</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={ICON_BTN}><X size={22} strokeWidth={2.5} aria-hidden /></button>
        </div>

        <div className="grid gap-x-6 gap-y-[2dvh] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* HIPAA choices, already ticked */}
          <fieldset className="flex min-w-0 flex-col gap-[1dvh] rounded-2xl bg-[#F6F8FB] px-4 py-[1.4dvh]">
            <legend className="sr-only">Your choices on the HIPAA form</legend>
            <p className="text-[clamp(16px,2.4dvh,19px)] font-bold">Your HIPAA choices <span className="text-[clamp(13px,1.9dvh,15px)] font-semibold text-text-2">(already filled in — change any)</span></p>
            <div className="flex flex-col gap-1.5">
              <p className={GROUP_TITLE}>Contact me about appointments by</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {contacts.map((m) => (
                  <Tick key={m.key} checked={isContactTicked(consent.contacts, m, values)}
                    onChange={(ticked) => onChange('contacts', { ...consent.contacts, [m.key]: ticked })}>{SHORT_CONTACT[m.key]}</Tick>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <p className={GROUP_TITLE}>You may share</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <Tick checked={consent.shareExamResults} onChange={set('shareExamResults')}>Examination results</Tick>
                <Tick checked={consent.shareReports} onChange={set('shareReports')}>Health and/or fitness reports</Tick>
                <input aria-label="Other information that may be shared" placeholder="Other (optional)" value={consent.shareOther}
                  onChange={(e) => onChange('shareOther', e.target.value)} className={`${INPUT} ${SMALL_INPUT} min-w-0 flex-1 basis-40`} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <p className={GROUP_TITLE}>For these purposes</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <Tick checked={consent.purposeRequest} onChange={set('purposeRequest')}>At my request</Tick>
                <Tick checked={consent.purposeMedical} onChange={set('purposeMedical')}>Additional medical care</Tick>
                <input aria-label="Other purpose" placeholder="Other (optional)" value={consent.purposeOther}
                  onChange={(e) => onChange('purposeOther', e.target.value)} className={`${INPUT} ${SMALL_INPUT} min-w-0 flex-1 basis-40`} />
              </div>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className={GROUP_TITLE}>Others who may receive my messages (spouse, family…)</span>
              <input placeholder="Leave empty if no one else" value={consent.authorizedPeople}
                onChange={(e) => onChange('authorizedPeople', e.target.value)} className={`${INPUT} ${SMALL_INPUT}`} />
            </label>
          </fieldset>

          {/* Agree, name, authorization date, valid until */}
          <div className="flex min-w-0 flex-col gap-[1.6dvh]">
            <label className={`flex cursor-pointer flex-row items-start gap-3 rounded-2xl border-2 bg-[#F6F8FB] p-[clamp(10px,1.6dvh,16px)] text-[clamp(16px,2.4dvh,19px)] font-bold leading-snug ${errors.agreed ? 'border-brand' : 'border-navy-800'}`}>
              <input type="checkbox" checked={consent.agreed} onChange={(e) => onChange('agreed', e.target.checked)} className="mt-0.5 h-7 w-7 shrink-0 accent-[#0F2747]" />
              I have read the {CONSENT_FORMS.map((f) => f.short).join(', the ').replace(/, the ([^,]*)$/, ' and the $1')}, and I agree to all of them.
            </label>
            {errors.agreed && <p role="alert" className={ERROR_TEXT}>{errors.agreed}</p>}

            <label className="flex flex-col gap-1.5 text-[clamp(16px,2.4dvh,19px)] font-bold">
              Type your full name to sign
              <input autoComplete="name" value={consent.signedName} onChange={(e) => onChange('signedName', e.target.value)}
                className={inputClass(errors.signedName)} />
              {errors.signedName && <span role="alert" className={ERROR_TEXT}>{errors.signedName}</span>}
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 text-[clamp(16px,2.4dvh,19px)] font-bold">
                <span>Authorization date</span>
                <div className={`${INPUT} flex items-center whitespace-nowrap bg-[#F6F8FB] !px-3 !text-[clamp(15px,2.3dvh,19px)]`}>{todayLong()}</div>
                <span className="text-[clamp(13px,1.9dvh,15px)] font-semibold text-text-2">Today, filled in for you</span>
              </div>
              <div className="flex flex-col gap-1.5 text-[clamp(16px,2.4dvh,19px)] font-bold">
                <label htmlFor="valid-until" className="text-[clamp(16px,2.4dvh,19px)] font-bold">Valid until</label>
                <select id="valid-until" value={consent.expiry} onChange={(e) => onChange('expiry', e.target.value)} className={`${INPUT} px-3`}>
                  <option value="none">No end date</option>
                  <option value="date">An end date</option>
                </select>
                {consent.expiry === 'date' ? (
                  <input aria-label="End date" type="date" min={new Date().toLocaleDateString('en-CA')} value={consent.endDate}
                    onChange={(e) => onChange('endDate', e.target.value)} className={inputClass(errors.endDate, SMALL_INPUT)} />
                ) : (
                  <label className="flex flex-row items-center gap-2 text-[clamp(14px,2dvh,16px)] font-semibold">
                    Your initials
                    <input maxLength={5} value={initials} onChange={(e) => onChange('initials', e.target.value.toUpperCase())}
                      className={`${inputClass(errors.initials, SMALL_INPUT)} !w-24 uppercase`} />
                  </label>
                )}
                {(errors.endDate || errors.initials) && <span role="alert" className={ERROR_TEXT}>{errors.endDate || errors.initials}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-3 border-t-2 border-[#DDE3EC] px-[clamp(16px,2.4vw,30px)] py-[1.6dvh]">
        <button type="button" onClick={onClose} className={BTN_GHOST}><ChevronLeft size={22} aria-hidden />Back</button>
        <span className="flex-1" />
        <button type="button" onClick={onSign} className={BTN_RED}><PenLine size={22} aria-hidden />Sign all {CONSENT_FORMS.length} forms</button>
      </div>
    </Popup>
  );
};

/* The step itself.
   Props:
     consent       - { read: { hipaa, informed, telehealth }, signed, agreed, signedName, HIPAA choices… }
     contactValues - { email, phone, homePhone, workPhone } from step 1
     patientName   - the name from step 1
     errors        - { agreed?, signedName?, initials?, endDate? }
     signOpen      - true while the signature pop-up is open
     onChange(key, value), onOpenSign(), onCloseSign(), onSign() */
const StepConsentForms = ({ consent, contactValues, patientName, errors, signOpen, onChange, onOpenSign, onCloseSign, onSign }) => {
  const [viewing, setViewing] = useState(null);   // key of the open form
  const open = CONSENT_FORMS.find((f) => f.key === viewing);
  const readCount = CONSENT_FORMS.filter((f) => consent.read[f.key]).length;

  const markRead = () => {
    const read = { ...consent.read, [viewing]: true };
    onChange('read', read);
    setViewing(null);
    // The last form read: go straight on to the signature
    if (!consent.signed && CONSENT_FORMS.every((f) => read[f.key])) onOpenSign();
  };

  return (
    <>
      <div>
        <h1 className={H1}>Consent forms</h1>
        <p className={LEAD}>
          Open each form and read it to the last page. You can print it or save it.
          {' '}{consent.signed ? 'All forms are signed.' : `Then sign once for all ${CONSENT_FORMS.length} forms.`}
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-[1.4dvh]">
        {CONSENT_FORMS.map((item) => {
          const read = consent.read[item.key];
          const status = consent.signed ? `Signed · ${consent.signedName.trim()} · ${todayLong()}` : read ? 'Read ✓' : 'Not read yet';
          return (
            <div key={item.key}
              className={`flex min-h-[clamp(64px,10dvh,104px)] flex-1 flex-wrap items-center gap-x-[clamp(10px,1.6vw,18px)] gap-y-2 rounded-[18px] border-2 px-[clamp(12px,1.8vw,22px)] py-2 ${consent.signed ? 'border-navy-800 bg-[#F6F8FB]' : 'border-[#DDE3EC]'}`}>
              <span className={`flex h-[clamp(44px,6.8dvh,56px)] w-[clamp(44px,6.8dvh,56px)] shrink-0 items-center justify-center rounded-[14px] ${consent.signed ? 'bg-navy-800 text-white' : 'bg-[#E3EAF7] text-navy-800'}`}>
                {consent.signed ? <Check size={28} strokeWidth={3} aria-hidden /> : <FileText size={28} aria-hidden />}
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="text-[clamp(18px,2.9dvh,23px)] font-bold leading-tight text-navy-800">{item.short}</h2>
                <p className="text-[clamp(14px,2.1dvh,17px)] text-text-2">{item.about} · {formSheets(item.form, patientName).length} pages</p>
              </div>
              <span className={`rounded-full px-3.5 py-1.5 text-[clamp(14px,2dvh,16px)] font-bold ${consent.signed ? 'bg-navy-800 text-white' : read ? 'bg-[#E3EAF7] text-navy-800' : 'bg-[#F1F3F7] text-text-2'}`}>{status}</span>
              <button type="button" onClick={() => setViewing(item.key)} className={`${read || consent.signed ? BTN_GHOST : BTN_NAVY} ${SMALL_BTN}`}>
                {read || consent.signed ? <><Eye size={20} aria-hidden />View or print</> : <><Eye size={20} aria-hidden />Open form</>}
              </button>
            </div>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite">{readCount} of {CONSENT_FORMS.length} forms read.</p>

      {open && <FormViewer key={open.key} item={open} patientName={patientName} alreadyRead={consent.read[open.key]} onClose={() => setViewing(null)} onRead={markRead} />}
      {signOpen && (
        <SignDialog consent={consent} contactValues={contactValues} patientName={patientName} errors={errors}
          onChange={onChange} onClose={onCloseSign} onSign={onSign} />
      )}
    </>
  );
};

export default StepConsentForms;
