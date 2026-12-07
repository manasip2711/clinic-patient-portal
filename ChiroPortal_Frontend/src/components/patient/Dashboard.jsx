import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, Dumbbell, UserRound, IdCard, FileCheck2, CalendarDays, PartyPopper } from 'lucide-react';
import { patientApi } from '../../utils/patientApi';
import { CLINIC } from '../../constants/clinic';
import { H1, LEAD, BTN_RED, BTN_GHOST, BTN_NAVY, ERROR_TEXT } from '../signup/ui';
import { CARD, STATUS, formatDateTime, formatVisitDate } from './portalUi';
import { to12h } from '../../utils/formatTime';
import { useAuth } from '../../context/AuthContext';
import { acuityBookingUrl } from '../../utils/acuity';
import AcuityBookButton from './AcuityBookButton';


const SMALL = '!h-[clamp(44px,6.2dvh,54px)] !text-[clamp(16px,2.3dvh,19px)] self-start';
const BADGE = 'self-start rounded-full px-3 py-1 text-[clamp(13px,1.9dvh,16px)] font-bold';
const TODO = `${BADGE} bg-brand-50 text-brand-dark`;
const DONE = `${BADGE} bg-[#E3F3E9] text-[#14532D]`;
const INFO = `${BADGE} bg-surface-2 text-navy-800`;

// One tile: icon + title, a status badge, one line of help, and one big button
const Tile = ({ icon, title, badge, badgeClass, text, children, highlight }) => {
  const TileIcon = icon;
  return (
  <section className={`flex min-h-0 flex-col gap-[1vh] rounded-[20px] border-2 p-[clamp(12px,2dvh,22px)]
    ${highlight ? 'border-navy-800 bg-[#F6F8FB]' : 'border-[#DDE3EC] bg-white'}`}>
    <div className="flex items-center gap-3.5">
      <span className="flex h-[clamp(44px,6.6dvh,58px)] w-[clamp(44px,6.6dvh,58px)] shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-navy-800">
        <TileIcon size={28} aria-hidden />
      </span>
      <h2 className="text-[clamp(18px,2.8dvh,24px)] font-bold leading-tight text-navy-800">{title}</h2>
    </div>
    <span className={badgeClass}>{badge}</span>
    <p className="flex-1 text-[clamp(15px,2.2dvh,18px)] leading-snug text-text-2">{text}</p>
    {children}
  </section>
  );
};

/* The dashboard: six tiles. onOpen('health' | 'fitness' | 'details' | 'documents' | 'consents') */
const Dashboard = ({ onOpen, welcome }) => {
  const { user } = useAuth();
  const bookUrl = acuityBookingUrl(user);   // null = use our own booking page
  const [summary, setSummary] = useState(null);
  const [nextVisit, setNextVisit] = useState(null);   // the first upcoming appointment, if any
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const loadSummary = () => patientApi.summary()
      .then((data) => { if (alive) { setSummary(data); setError(''); } })
      .catch(() => { if (alive) setError(`We could not load your dashboard. Please try again, or call ${CLINIC.phone}.`); });
    loadSummary();
       // The appointments tile only needs the next visit. If this fails, the tile simply says "None booked".
    const loadNextVisit = () => patientApi.appointments()
      .then((list) => { if (alive) setNextVisit(list.find((v) => v.isUpcoming) ?? null); })
      .catch(() => {});
    loadNextVisit();
    // After booking in Acuity (another tab), the patient comes back here: look again
    const onReturn = () => {
      if (document.visibilityState === 'visible') { loadNextVisit(); loadSummary(); }
    };
    document.addEventListener('visibilitychange', onReturn);
    return () => { alive = false; document.removeEventListener('visibilitychange', onReturn); };
  }, []);

  if (error) return <main className={CARD}><p role="alert" className={ERROR_TEXT}>{error}</p></main>;
  if (!summary) return <main className={CARD}><p role="status" className={STATUS}>Loading your dashboard…</p></main>;

  const questionnaireTile = (savedUtc) => ({
    badge: savedUtc ? `Saved ${formatDateTime(savedUtc)}` : 'Not started',
    badgeClass: savedUtc ? DONE : TODO,
    button: savedUtc ? 'View or change' : 'Start',
    highlight: !savedUtc,
  });
  const health = questionnaireTile(summary.healthLastSavedUtc);
  const fitness = questionnaireTile(summary.fitnessLastSavedUtc);
  const todo = [health, fitness].filter((q) => q.highlight).length;

  return (
    <main className={CARD}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex-1">
          <h1 className={H1}>Welcome, {summary.firstName}</h1>
          <p className={LEAD}>
            {todo > 0 ? `Please fill in your ${todo === 2 ? 'two questionnaires' : 'questionnaire'} before your first visit.` : 'Thank you. Your questionnaires are filled in.'}
          </p>
        </div>
        {summary.hasOpenVisitToday && (
          <button type="button" className={BTN_NAVY} onClick={() => onOpen('visit-update')}>Today's visit update</button>
        )}
        {welcome && (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-[#E3F3E9] px-4 py-2 text-[clamp(15px,2.3dvh,19px)] font-bold text-[#14532D]">
            <PartyPopper size={22} aria-hidden />You’re all signed up!
          </p>
        )}
      </div>

      <div className="grid shrink-0 gap-[2dvh] md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:grid-rows-2 lg:gap-x-5">
        <Tile icon={HeartPulse} title="Health inventory" text="Rate your pain from 0 to 10 on each side, and choose what you want treated." {...health}>
          <button type="button" onClick={() => onOpen('health')} className={`${health.highlight ? BTN_RED : BTN_GHOST} ${SMALL}`}>{health.button}</button>
        </Tile>
        <Tile icon={Dumbbell} title="Fitness questionnaire" text="Tell us about your lifestyle habits and what you would like help with." {...fitness}>
          <button type="button" onClick={() => onOpen('fitness')} className={`${fitness.highlight ? BTN_RED : BTN_GHOST} ${SMALL}`}>{fitness.button}</button>
        </Tile>
        <Tile icon={UserRound} title="My details" badge="Saved" badgeClass={DONE} text="Your name, address, phones and insurance. You can change them.">
          <button type="button" onClick={() => onOpen('details')} className={`${BTN_GHOST} ${SMALL}`}>View or change</button>
        </Tile>
        <Tile icon={IdCard} title="My ID & insurance cards" text="See your card photos. Add a new one or remove one."
          badge={summary.documentCount ? `${summary.documentCount} photo${summary.documentCount === 1 ? '' : 's'}` : 'No photos yet'}
          badgeClass={summary.documentCount ? DONE : INFO}>
          <button type="button" onClick={() => onOpen('documents')} className={`${BTN_GHOST} ${SMALL}`}>View cards</button>
        </Tile>
        <Tile icon={FileCheck2} title="My consent forms" text={summary.hasConsentRenewal ? "Your doctor has requested a new HIPAA authorization." : "Read your signed HIPAA, informed and telehealth consent forms."}
          badge={summary.hasConsentRenewal ? 'Renewal requested' : `${summary.consentCount} signed`} badgeClass={DONE}>
          <button type="button" onClick={() => onOpen('consents')} className={`${BTN_GHOST} ${SMALL}`}>View forms</button>
        </Tile>
        
        <Tile icon={CalendarDays} title="My appointments"
          text={nextVisit ? (nextVisit.status === 'Confirmed' ? 'Your next visit is confirmed.' : 'The clinic will call you to confirm.') : 'Choose a day and time for your visit.'}
          badge={nextVisit ? `Next: ${formatVisitDate(nextVisit.date, true)}, ${to12h(nextVisit.time)}` : 'None booked'}
          badgeClass={nextVisit ? DONE : INFO}>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => onOpen('appointments')} className={`${BTN_GHOST} ${SMALL}`}>See all</button>
            {!summary.canBookNew && !summary.canBookFollowUp
              ? <span className="text-sm font-semibold text-text-2">Save both questionnaires to book.</span>
              : bookUrl
                ? <AcuityBookButton url={bookUrl} className={SMALL}>
                    {summary.canBookNew ? 'Book' : 'Book follow-up'}
                  </AcuityBookButton>
                : summary.canBookNew
                  ? <Link to="/?view=book" className={`${BTN_NAVY} ${SMALL}`}>Book</Link>
                  : <Link to="/?view=book&type=FollowUp" className={`${BTN_NAVY} ${SMALL}`}>Book follow-up</Link>}
          </div>
        </Tile>

      </div>
    </main>
  );
};

export default Dashboard;
