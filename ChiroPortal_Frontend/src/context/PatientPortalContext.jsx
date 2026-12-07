import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { portalApi } from '../utils/portalApi'

const PatientPortalContext = createContext(null)
export function PatientPortalProvider({ children }) {
  const { user, isAuthenticated } = useAuth()
  const [state, setState] = useState({ ownerId: null, data: null, loading: false, error: '' })
  const refresh = useCallback(async () => {
    if (!isAuthenticated || user?.role?.toUpperCase() !== 'PATIENT') return
    setState(s => ({ ...s, loading: true, error: '' }))
    try { const data = await portalApi.me(); setState({ ownerId: user.id, data, loading: false, error: '' }); return data }
    catch (error) { setState({ ownerId: user.id, data: null, loading: false, error: error.message }) }
  }, [isAuthenticated, user])
  useEffect(() => {
    let active = true
    if (!isAuthenticated || user?.role?.toUpperCase() !== 'PATIENT') return
    portalApi.me().then(data => { if (active) setState({ ownerId: user.id, data, loading: false, error: '' }) }).catch(error => { if (active) setState({ ownerId: user.id, data: null, loading: false, error: error.message }) })
    return () => { active = false }
  }, [isAuthenticated, user])
  const visible = isAuthenticated && user?.role?.toUpperCase() === 'PATIENT' && state.ownerId === user?.id ? state : { ownerId: null, data: null, loading: false, error: '' }
  return <PatientPortalContext.Provider value={{ ...visible, refresh }}>{children}</PatientPortalContext.Provider>
}
// eslint-disable-next-line react-refresh/only-export-components
export const usePatientPortal = () => useContext(PatientPortalContext)
