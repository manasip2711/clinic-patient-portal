import { useCallback, useEffect, useState } from 'react'
import { portalRequest } from './portalApi'

export function useDoctorResource(path) {
  const [state, setState] = useState({ path: null, data: undefined, error: '' })
  const refresh = useCallback(async () => {
    try { const data = await portalRequest(path); setState({ path, data, error: '' }); return data }
    catch (e) { setState(previous => previous.path === path ? { ...previous, error: e.message } : previous) }
  }, [path])
  useEffect(() => {
    let alive = true
    portalRequest(path).then(data => { if (alive) setState({ path, data, error: '' }) }).catch(e => { if (alive) setState({ path, data: undefined, error: e.message }) })
    return () => { alive = false }
  }, [path])
  return state.path === path ? { ...state, refresh, loaded: state.data !== undefined } : { data: undefined, error: '', loaded: false, refresh }
}
