import { useEffect, useState } from 'react'
import { FEATHER_DATAURI, SEED_DATAURI } from '../game/iconData'
import type { Tool } from './Dock'

// Custom cursor: the active tool follows the pointer. `pressed` gives the
// feather a quick flick on click. Hidden on touch devices via CSS.
export function Cursor({ tool, pressed }: { tool: Tool; pressed: boolean }) {
  const [pos, setPos] = useState({ x: -200, y: -200 })

  useEffect(() => {
    const onMove = (e: PointerEvent) => setPos({ x: e.clientX, y: e.clientY })
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <div
      className={`custom-cursor ${pressed ? 'is-pressed' : ''}`}
      style={{
        left: pos.x,
        top: pos.y,
        backgroundImage: tool === 'feed' ? SEED_DATAURI : FEATHER_DATAURI,
      }}
    />
  )
}
