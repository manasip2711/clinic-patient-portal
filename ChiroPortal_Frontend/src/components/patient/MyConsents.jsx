import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, FileText, FileCheck2 } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { CONSENT_FORM } from '../../constants/consentForm';
import { INFORMED_CONSENT_FORM, TELEHEALTH_CONSENT_FORM } from '../../constants/informedConsentForm';
import { withSharedTelehealth, signedTimestamp } from '../../utils/sharedSignupConsent';
import { consentExpiration } from '../../utils/consentExpiration';
import RenewConsent from './RenewConsent';
import { Block } from '../signup/StepConsent';
import { H1, LEAD, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, STATUS, formatDateTime } from './portalUi';

// Which form text goes with a saved signature
const FORMS = { [CONSENT_FORM.name]: CONSENT_FORM, [INFORMED_CONSENT_FORM.name]: INFORMED_CONSENT_FORM, [TELEHEALTH_CONSENT_FORM.name]: TELEHEALTH_CONSENT_FORM };

const SMALL = '!h-[clamp(44px,6.2dvh,54px)] !px-5 !text-[clamp(16px,2.3dvh,19px)]';

// The HIPAA tick boxes, as saved at sign-up, in plain sentences
const Choices = ({ json, renewing = false }) => {
  let data = null;
  try { data = json ? JSON.parse(json) : null; } catch { data = null; }
  if (!data) return null;
  const yes = (v) => (v ? 'Yes' : 'No');
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-[#F6F8FB] p-4 text-[clamp(15px,2.2dvh,18px)]">
      <h3 className="font-bold text-navy-800">Your choices</h3>
      <p><b>We may contact you by:</b> {data.contactMethods?.length ? data.contactMethods.map((m) => `${m.method}${m.value ? ` (${m.value})` : ''}`).join(', ') : 'None ticked'}</p>
      <p><b>Others who may receive messages:</b> {data.authorizedPeople || 'No one'}</p>
      <p><b>May share:</b> Examination Results: {yes(data.sensitiveInformation?.examinationResults)}. Health and/or Fitness Reports: {yes(data.sensitiveInformation?.healthOrFitnessReports)}.{data.sensitiveInformation?.other ? ` Other: ${data.sensitiveInformation.other}.` : ''}</p>
      <p><b>Purposes:</b> At the request of the individual: {yes(data.purposes?.atRequestOfIndividual)}. Additional Medical Care: {yes(data.purposes?.additionalMedicalCare)}.{data.purposes?.other ? ` Other: ${data.purposes.other}.` : ''}</p>
      {!renewing && data.expiration && <p><b>Valid until:</b> {data.expiration.noEndDate ? `No end date (initials: ${data.expiration.initials})` : new Date(`${data.expiration.endDate}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>}
      <p className="text-text-2">To change these choices, please call {CLINIC.phone}.</p>
    </div>
  );
};

/* One signed form: its pages on the left, who signed and when on the right */
const Viewer = ({ record, onClose }) => {
  const [page, setPage] = useState(0);
  const form = FORMS[record.formName];
  const total = form?.pages.length ?? 0;

  return (
    <>
      <main className={CARD}>
        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-[2dvh] lg:grid-cols-[1.5fr_1fr] lg:grid-rows-1 lg:gap-5">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-[20px] border-2 border-[#DDE3EC]">
            <div className="flex items-center gap-3 border-b-2 border-[#DDE3EC] bg-[#F6F8FB] px-4 py-[1.2dvh] text-[clamp(16px,2.4dvh,20px)] font-bold text-navy-800">
              <FileText size={22} aria-hidden /><span>{form?.title ?? record.formName}</span>
            </div>
            <div aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-[1.4dvh] overflow-y-auto px-5 py-[1.8dvh] text-[clamp(16px,2.4dvh,21px)] leading-normal">
              {form
                ? form.pages[page].blocks.map((block, i) => <Block key={i} block={block} name={record.signedName} dated={signedTimestamp(record.signedAtUtc)} />)
                : <p>The text of this form is not available here. Please call {CLINIC.phone} for a copy.</p>}
            </div>
            {form && (
              <div className="flex items-center gap-3 border-t-2 border-[#DDE3EC] px-4 py-[1.2dvh]">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className={`${BTN_GHOST} ${SMALL}`}>
                  <ArrowLeft size={20} aria-hidden />Previous page
                </button>
                <span className="flex-1 text-center text-[clamp(16px,2.3dvh,19px)] font-bold text-navy-800">Page {page + 1} of {total}</span>
                <button type="button" disabled={page === total - 1} onClick={() => setPage(page + 1)} className={`${BTN_NAVY} ${SMALL}`}>
                  Next page<ArrowRight size={20} aria-hidden />
                </button>
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-col gap-[1.6dvh] overflow-y-auto text-[clamp(16px,2.4dvh,20px)]">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl border-2 border-navy-800 p-4">
              <dt className="font-bold text-navy-800">Signed by</dt><dd>{record.signedName}</dd>
              <dt className="font-bold text-navy-800">Signed on</dt><dd>{signedTimestamp(record.signedAtUtc)}</dd>
              <dt className="font-bold text-navy-800">Form version</dt><dd>{record.formVersion}</dd>
            </dl>
            {form && form.version !== record.formVersion && (
              <p className="rounded-2xl bg-brand-50 p-3 text-[clamp(14px,2dvh,17px)] font-semibold text-brand-dark">
                The wording has been updated since you signed. This shows the newest wording. Call {CLINIC.phone} for the exact copy you signed.
              </p>
            )}
            <Choices json={record.authorizationJson} />
          </div>
        </div>
      </main>
      <footer className={FOOTER}>
        <button type="button" onClick={onClose} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to my forms</button>
      </footer>
    </>
  );
};

/* "My consent forms": the signed forms. They can be read, not changed. */
const MyConsents = ({ onBack }) => {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  const [renewing, setRenewing] = useState(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    patientApi.consents()
      .then((list) => { if (alive) setRecords(withSharedTelehealth(list)); })
      .catch(() => { if (alive) setError(`We could not load your forms. Please try again, or call ${CLINIC.phone}.`); });
    return () => { alive = false; };
  }, [revision]);

  const needsTelehealth = records && !records.some(r => r.formName === TELEHEALTH_CONSENT_FORM.name ||
    (r.formName === INFORMED_CONSENT_FORM.name && r.formVersion === '2026-11-v3'));
  if (renewing) return <RenewConsent record={renewing} telehealth={renewing === 'telehealth'} onClose={() => setRenewing(null)} onSaved={() => {
    setRenewing(null); setRecords(null); setError(''); setRevision(value => value + 1);
  }}>{renewing !== 'telehealth' && <Choices json={renewing.authorizationJson} renewing />}</RenewConsent>;
  if (open) return <Viewer record={open} onClose={() => setOpen(null)} />;

  return (
    <>
      <main className={CARD}>
        <div>
          <h1 className={H1}>My consent forms</h1>
          <p className={LEAD}>These are the forms you signed. A signed form cannot be changed. Call us if something is wrong.</p>
        </div>
        {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
        {!records && !error && <p role="status" className={STATUS}>Loading your forms…</p>}
        {records && (
          <div className="grid min-h-0 flex-1 content-start gap-[2dvh] overflow-y-auto lg:grid-cols-2 lg:gap-5">
            {needsTelehealth && <section className="rounded-2xl border-2 p-4"><h2 className="font-bold">Telehealth consent</h2>
              <p>No telehealth signature on file.</p><button type="button" className={BTN_NAVY} onClick={() => setRenewing('telehealth')}>Review and sign telehealth consent</button></section>}
            {records.length === 0 && <p className={STATUS}>No signed forms yet.</p>}
            {records.map((r) => (
              <section key={r.formName + r.id} className="flex flex-col gap-[1.2dvh] rounded-[20px] border-2 border-[#DDE3EC] p-[clamp(14px,2.4dvh,24px)]">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-[clamp(44px,6.6dvh,58px)] w-[clamp(44px,6.6dvh,58px)] items-center justify-center rounded-2xl bg-surface-2 text-navy-800">
                    <FileCheck2 size={28} aria-hidden />
                  </span>
                  <h2 className="text-[clamp(18px,2.8dvh,24px)] font-bold leading-tight text-navy-800">{FORMS[r.formName]?.title ?? r.formName}</h2>
                </div>
                <p className="text-[clamp(15px,2.2dvh,18px)] text-text-2">Signed by <b>{r.signedName}</b> on {formatDateTime(r.signedAtUtc)}</p>
                {r.formName === CONSENT_FORM.name && <p>{consentExpiration(r.authorizationJson).label}</p>}
                {r.renewalRequested && <button type="button" onClick={() => setRenewing(r)} className={BTN_NAVY}>Review and renew HIPAA consent</button>}
                <button type="button" onClick={() => setOpen(r)} className={`${BTN_GHOST} ${SMALL} self-start`}>Read form</button>
              </section>
            ))}
          </div>
        )}
      </main>
      <footer className={FOOTER}>
        <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
      </footer>
    </>
  );
};

export default MyConsents;