import { useEffect, useState } from 'react';
import { clinicApi } from './api';
import { fallbackServices, fallbackPlans } from '../data/fallbackData';

// Loads data from the API. While loading, or if the API is offline, the fallback sample data is used.
function useApiData(loader, fallback) {
  const [data, setData] = useState(fallback);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    loader()
      .then((d) => { if (alive) setData(d); })
      .catch(() => { /* keep fallback data */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, []);

  return { data, loading };
}

export const useServices = () => useApiData(() => clinicApi.getServices(), fallbackServices);
export const useInsurancePlans = () => useApiData(() => clinicApi.getInsurancePlans(), fallbackPlans);
