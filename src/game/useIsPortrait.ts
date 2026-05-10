// Listens to the CSS orientation media query and returns true when the
// viewport is portrait (taller than wide). Used to switch the app layout
// between side-by-side (landscape) and stacked (portrait).
import { useEffect, useState } from 'react'

const QUERY = '(orientation: portrait)'

export function useIsPortrait(): boolean {
  const [isPortrait, setIsPortrait] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(QUERY).matches
  })

  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const update = () => setIsPortrait(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return isPortrait
}
