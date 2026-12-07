import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, CalendarPlus, Clock, Globe } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { to12h } from '../../utils/formatTime';
import { useAuth } from '../../context/AuthContext';
import { acuityBookingUrl } from '../../utils/acuity';
import AcuityBookButton from './AcuityBookButton';
import { H1, LEAD, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from '../signup/ui';
import { CARD, FOOTER, STATUS, formatVisitDate } from './portalUi';
import PhoneNumber from '../PhoneNumber';

const BADGE = 'self-start rounded-full px-3 py-1 text-[clamp(13px,1.9dvh,16px)] font-bold';
// What each status means, in words a patient understands
const STATUS_TEXT = {
  Requested: { label: 'Waiting for the clinic to confirm', className: `${BADGE} bg-brand-50 text-brand-dark` },
  Confirmed: { label: 'Confirmed', className: `${BADGE} bg-[#E3F3E9] text-[#14532D]` },
  Cancelled: { label: 'Cancelled', className: `${BADGE} bg-surface-2 text-text-2` },
  Completed: { label: 'Completed', className: `${BADGE} bg-surface-2 text-navy-800` },
  CheckedIn: { label: 'Checked in', className: `${BADGE} bg-[#E3F3E9] text-[#14532D]` },
  NoShow: { label: 'Missed visit — please call the clinic', className: `${BADGE} bg-brand-50 text-brand-dark` },
};
const VISIT_TEXT = { NewPatient: 'New patient visit', FollowUp: 'Follow-up visit', Online: '' };

/* NO SCROLLING: when a patient has many visits, each list shows a few at a time with
   "Previous" / "Next" buttons, like the pages of the Health Inventory.
   How many fit depends on the screen. On a computer both lists sit side by side;
   on a phone or tablet only one list is shown at a time (the patient switches with two buttons). */
const readScreen = () => {
  const h = window.innerHeight;
  const w = window.innerWidth;
  const wide = w >= 1024;
  const perPage = wide ? (h < 820 ? 2 : h < 1000 ? 3 : 4) : (w < 640 || h < 760 ? 1 : 2);
  return { wide, perPage };
};
const useScreen = () => {
  const [screen, setScreen] = useState(readScreen);
  useEffect(() => {
    const onResize = () => setScreen(readScreen());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return screen;
};

const SMALL = '!h-[clamp(40px,5.6dvh,50px)] !px-4 !text-[clamp(15px,2.1dvh,18px)]';

// One visit: the date in big letters, then time, type and status
const Visit = ({ visit, faded }) => {
  const status = STATUS_TEXT[visit.status] ?? { label: visit.status, className: `${BADGE} bg-surface-2 text-navy-800` };
  return (
    <li className={`flex flex-col gap-[0.8dvh] rounded-[20px] border-2 p-[clamp(12px,2dvh,20px)]
      ${faded ? 'border-[#DDE3EC] bg-white' : 'border-navy-800 bg-[#F6F8FB]'}`}>
      <p className={`flex items-center gap-2.5 text-[clamp(18px,2.8dvh,24px)] font-bold ${faded ? 'text-text-2' : 'text-navy-800'}`}>
        <CalendarDays size={24} aria-hidden />{formatVisitDate(visit.date)}
      </p>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[clamp(16px,2.4dvh,20px)]">
        <span className="flex items-center gap-2 font-semibold"><Clock size={20} aria-hidden />{to12h(visit.time)}</span>
        <span>{[VISIT_TEXT[visit.visitType] ?? visit.visitType, visit.serviceTitle].filter(Boolean).join(' · ')}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className={status.className}>{status.label}</span>
        {visit.source === 'Acuity' && (
          <span className={`${BADGE} flex items-center gap-1.5 bg-surface-2 text-navy-800`}><Globe size={15} aria-hidden />Booked online</span>
        )}
      </div>
    </li>
  );
};

// One list ("Upcoming" or "Past and cancelled") with its own page buttons
const VisitList = ({ title, list, empty, faded, perPage, showTitle = true }) => {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const current = Math.min(page, pages - 1);        // stay on a real page if the list or screen size changes
  const shown = list.slice(current * perPage, current * perPage + perPage);
  return (
    <section className="flex min-h-0 flex-col gap-[1.2dvh]" aria-label={title}>
      <h2 className={`${showTitle ? 'flex' : 'sr-only'} items-baseline gap-3 text-[clamp(18px,2.8dvh,24px)] font-bold text-navy-800`}>
        {title}
        {list.length > 0 && <span className="text-[clamp(14px,2dvh,17px)] font-semibold text-text-2">({list.length})</span>}
      </h2>
      {list.length === 0
        ? <p className="rounded-2xl bg-[#F6F8FB] p-4 text-[clamp(16px,2.4dvh,20px)] text-text-2">{empty}</p>
        : <ul className="flex min-h-0 flex-1 flex-col gap-[1.4dvh] [&>li]:shrink-0">{shown.map((v) => <Visit key={v.id} visit={v} faded={faded} />)}</ul>}
      {pages > 1 && (
        <div className="mt-auto flex shrink-0 items-center gap-2">
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page" className={`${BTN_GHOST} ${SMALL}`}>
            <ArrowLeft size={20} aria-hidden /><span className="hidden sm:inline">Previous</span>
          </button>
          <span className="flex-1 text-center text-[clamp(15px,2.2dvh,19px)] font-bold text-navy-800" aria-live="polite">
            Page {current + 1} of {pages}
          </span>
          <button type="button" disabled={current === pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page" className={`${BTN_GHOST} ${SMALL}`}>
            <span className="hidden sm:inline">Next</span><ArrowRight size={20} aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
};

/* "My appointments": upcoming visits on the left, past and cancelled ones on the right.
   Patients cannot cancel online yet, so the page tells them to call. */
const MyAppointments = ({ onBack }) => {
  const { user } = useAuth();
  const bookUrl = acuityBookingUrl(user);   // null = use our own booking page
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState('');
  const { wide, perPage } = useScreen();
  const [showing, setShowing] = useState('upcoming');   // phone/tablet only: which list is on screen

  useEffect(() => {
    let alive = true;
    const load = () => patientApi.appointments()
      .then((list) => { if (alive) { setVisits(list); setError(''); } })
      .catch(() => { if (alive) setError(`We could not load your appointments. Please try again, or call ${CLINIC.phone}.`); });
    load();
    // After booking in Acuity (another tab), the patient comes back here: show the new visit
    const onReturn = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onReturn);
    return () => { alive = false; document.removeEventListener('visibilitychange', onReturn); };
  }, []);

  const upcoming = visits?.filter((v) => v.isUpcoming) ?? [];
  const past = visits?.filter((v) => !v.isUpcoming).reverse() ?? [];   // newest first


  return (
    <>
      <main className={CARD}>
        <div>
          <h1 className={H1}>My appointments</h1>
          <p className={LEAD}>
            {bookUrl ? 'Visits booked online are confirmed by email; use the link in that email to change them. ' : 'Our front desk calls to confirm every request. '}
            To change or cancel a visit, you can also call <PhoneNumber className="font-bold text-navy-800 underline" plainClassName="font-bold text-navy-800" />.
          </p>
        </div>
        {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
        {!visits && !error && <p role="status" className={STATUS}>Loading your appointments…</p>}
        {visits && (
          <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-[2dvh] lg:grid-cols-2 lg:grid-rows-1 lg:gap-5">
            {!wide && (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Which visits to show">
                {[['upcoming', `Upcoming (${upcoming.length})`], ['past', `Past (${past.length})`]].map(([key, text]) => (
                  <button key={key} type="button" aria-pressed={showing === key} onClick={() => setShowing(key)}
                    className={`${showing === key ? BTN_NAVY : BTN_GHOST} ${SMALL} !px-2`}>{text}</button>
                ))}
              </div>
            )}
            {(wide || showing === 'upcoming') && (
              <VisitList title="Upcoming" list={upcoming} perPage={perPage} faded={false} showTitle={wide}
                empty="You have no upcoming visits. Press “Book a visit” to choose a day and time." />
            )}
            {(wide || showing === 'past') && (
              <VisitList title="Past and cancelled" list={past} perPage={perPage} faded showTitle={wide} empty="No past visits yet." />
            )}
          </div>
        )}
      </main>
      <footer className={FOOTER}>
        <button type="button" onClick={onBack} className={BTN_GHOST}><ArrowLeft size={22} aria-hidden />Back to dashboard</button>
        <span className="flex-1" />
        {bookUrl
          ? <AcuityBookButton url={bookUrl}>Book a visit</AcuityBookButton>
          : <Link to="/?view=book" className={BTN_NAVY}><CalendarPlus size={22} aria-hidden />Book a visit</Link>}
      </footer>
    </>
  );
};

export default MyAppointments;
