import { useEffect, useState } from 'react'
import { HAND_OPEN_DATAURI, HAND_CLOSED_DATAURI, BURGER_DATAURI } from '../game/iconData'
import type { Tool } from './Sidebar'

interface CursorProps {
  tool: Tool
  closed: boolean   // hand "squeeze" state on click
}

export function Cursor({ tool, closed }: CursorProps) {
  const [pos, setPos] = useState({ x: -100, y: -100 })

  useEffect(() => {
    const onMove = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY })
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const isBurger = tool === 'burger'
  const bg = isBurger ? BURGER_DATAURI : (closed ? HAND_CLOSED_DATAURI : HAND_OPEN_DATAURI)
  const size = isBurger ? '14vmin' : '12vmin'
  const transform = closed && !isBurger
    ? 'translate(-50%, -50%) scale(0.85)'
    : 'translate(-50%, -50%)'

  return (
    <div
      className="custom-cursor"
      style={{
        left: pos.x,
        top: pos.y,
        width: size,
        height: size,
        backgroundImage: bg,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
        backgroundSize: 'contain',
        transform,
      }}
    />
  )
}
