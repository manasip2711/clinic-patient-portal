import { useEffect, useLayoutEffect, useRef } from 'react'

export function useMinuteAutosave(dirty, save) {
  const latest = useRef(save)
  useLayoutEffect(() => { latest.current = save }, [save])
  useEffect(() => {
    if (!dirty) return
    const timer = window.setInterval(() => latest.current(), 60_000)
    return () => window.clearInterval(timer)
  }, [dirty])
}
