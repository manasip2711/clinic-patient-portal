import { createContext, useContext } from 'react'

// A locked section is read-only: its fields, choice rows and add / remove buttons are switched off.
// Follow-up visits open items 1 to 7 locked; "Edit this section" unlocks one section.
export const LockContext = createContext(false)
export const useLocked = () => useContext(LockContext)
