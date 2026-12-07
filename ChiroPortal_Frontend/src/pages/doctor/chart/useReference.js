import { useEffect, useState } from 'react'
import { loadReference } from '../../../utils/doctorChartApi'

/** Loads one pick list (diagnosisCodes, imagingCenters, referralDoctors) once and shares it. */
export function useReference(name, reloadKey = 0) {
  const [state, setState] = useState({ data: null, error: '' })
  useEffect(() => {
    let alive = true
    loadReference(name).then(data => { if (alive) setState({ data, error: '' }) }).catch(error => { if (alive) setState({ data: null, error: error.message }) })
    return () => { alive = false }
  }, [name, reloadKey])
  return state
}
