import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Phone, LogOut, FileText } from 'lucide-react';
import { CLINIC } from '../../constants/clinic';
import { useAuth } from '../../context/AuthContext';
import { BTN_GHOST } from '../../components/signup/ui';
import Dashboard from '../../components/patient/Dashboard';
import Questionnaire from '../../components/patient/Questionnaire';
import HealthInventory from '../../components/patient/HealthInventory';
import MyDetails from '../../components/patient/MyDetails';
import MyDocuments from '../../components/patient/MyDocuments';
import MyConsents from '../../components/patient/MyConsents';
import MyAppointments from '../../components/patient/MyAppointments';
import VisitStatement from '../../components/patient/VisitStatement';
import MyReports from '../../components/patient/MyReports';
import { FITNESS_QUESTIONNAIRE } from '../../constants/questionnaires';
import PhoneNumber from '../../components/PhoneNumber';

/* The patient dashboard at /patient. The part shown comes from the address:
   /patient                       the tiles
   /patient?section=health        health questionnaire
   /patient?section=fitness       fitness questionnaire
   /patient?section=details       my details (personal + insurance)
   /patient?section=documents     my ID & insurance cards
   /patient?section=consents      my consent forms
   Using the address means the browser's Back button works as patients expect. */
const PatientPortal = () => {
  const { isAuthenticated, checking, user, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const section = params.get('section') || 'dashboard';

  if (checking) return <p role="status" className="p-8 text-xl font-semibold text-navy-800">Checking your sign-in…</p>;
  if (!isAuthenticated) return <Navigate to="/?view=sign-in" replace />;
  if (user?.role?.toUpperCase() !== 'PATIENT') return <Navigate to="/" replace />;

  const open = (next) => setParams(next === 'dashboard' ? {} : { section: next });
  const back = () => open('dashboard');
  const signOut = () => { logout(); navigate('/', { replace: true }); };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#EEF1F6] text-ink">
      {/* TOP BAR (same as the sign-up) */}
      <header className="flex h-[clamp(56px,9dvh,76px)] shrink-0 items-center gap-2 px-3 md:gap-3.5 md:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-3.5" aria-label={`${CLINIC.name}, home page`}>
          <img src="/logo.png" alt="" className="h-[clamp(38px,6.5dvh,52px)] w-[clamp(38px,6.5dvh,52px)] shrink-0 rounded-full object-cover" />
          <span className="hidden whitespace-nowrap text-[clamp(18px,2.9dvh,26px)] font-bold text-navy-800 lg:block">{CLINIC.name}</span>
        </Link>
        <span className="flex-1" />
        <button type="button" onClick={() => open(section === 'reports' ? 'dashboard' : 'reports')} className={`${BTN_GHOST} !h-[clamp(44px,6.4dvh,54px)] !px-3 !text-[16px] md:!text-[18px]`}>
          <FileText size={20} aria-hidden />{section === 'reports' ? 'Dashboard' : 'Reports and Payment'}
        </button>
        <PhoneNumber className="hidden items-center gap-2.5 whitespace-nowrap text-[clamp(17px,2.5dvh,22px)] font-semibold text-navy-800 md:flex">
          <Phone size={22} aria-hidden /><span className="hidden lg:inline">Need help? Call</span> <b>{CLINIC.phone}</b>
        </PhoneNumber>
        <button type="button" onClick={signOut} className={`${BTN_GHOST} !h-[clamp(44px,6.4dvh,54px)] !px-3 !text-[16px] md:!px-5 md:!text-[18px]`}>
          <LogOut size={20} aria-hidden />Sign out
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-[1.6dvh] px-4 pb-[2dvh] md:px-8">
        {section === 'dashboard' && <Dashboard onOpen={open} welcome={params.get('welcome') === '1'} />}
        {section === 'health' && <HealthInventory onBack={back} onContinue={() => open('fitness')} />}
        {section === 'fitness' && <Questionnaire key="fitness" config={FITNESS_QUESTIONNAIRE} onBack={back} />}
        {section === 'details' && <MyDetails onBack={back} />}
        {section === 'documents' && <MyDocuments onBack={back} />}
        {section === 'consents' && <MyConsents onBack={back} />}
        {section === 'appointments' && <MyAppointments onBack={back} />}
        {section === 'visit-update' && <VisitStatement onBack={back} />}
        {section === 'reports' && <MyReports onBack={back} />}
        {!['dashboard', 'health', 'fitness', 'details', 'documents', 'consents', 'appointments', 'reports', 'visit-update'].includes(section) && <Dashboard onOpen={open} />}
      </div>
    </div>
  );
};

export default PatientPortal;
