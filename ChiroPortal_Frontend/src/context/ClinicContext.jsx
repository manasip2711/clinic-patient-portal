import { createContext, useContext, useEffect, useState } from 'react';
import { clinicApi } from '../utils/api';
import { fallbackHours } from '../data/fallbackData';
import { to12h } from '../utils/formatTime';

// Clinic hours are needed by the header, home page and booking page, so they live in context.
const ClinicContext = createContext(null);

export const ClinicProvider = ({ children }) => {
  const [hours, setHours] = useState(fallbackHours);
  const [apiOnline, setApiOnline] = useState(null); // null = checking, true / false after first call

  useEffect(() => {
    clinicApi.getHours()
      .then((h) => { setHours(h); setApiOnline(true); })
      .catch(() => setApiOnline(false));
  }, []);

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const today = hours.find((h) => h.day === todayName);
  const todayText = today?.open ? `${to12h(today.open)} – ${to12h(today.close)}` : 'Closed';

  return (
    <ClinicContext.Provider value={{ hours, todayName, todayText, apiOnline }}>
      {children}
    </ClinicContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useClinic = () => useContext(ClinicContext);
