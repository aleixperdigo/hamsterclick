import { useEffect, useRef } from 'react'
import { BURGER_DATAURI } from '../game/iconData'

export interface FxApi {
  /** Tickle "+1" — rises straight up and fades out (existing behavior). */
  spawnPlusRising: (x: number, y: number, text?: string) => void
  /** Burger "+1" — falls in a parabolic arc (random angle), fading out.
   * Spawned cluster occupies the lower half of the screen over time. */
  spawnPlusFalling: (x: number, y: number, text?: string) => void
  /** Throws a burger sprite from (x0,y0) to (x1,y1) on a parabolic arc. */
  spawnBurgerThrow: (x0: number, y0: number, x1: number, y1: number, onLand: () => void) => void
  /** Confetti burst — N colored rectangles launched up + outwards from (x,y).
   * Optionally pass a palette to color the pieces (defaults to wheel). */
  spawnConfettiBurst: (x: number, y: number, palette?: string[]) => void
}

interface FxLayerProps {
  apiRef: React.MutableRefObject<FxApi | null>
}

const CONFETTI_COLORS = [
  '#ff3b3b', '#ff8c1a', '#ffd700', '#52d651',
  '#3acbb8', '#3b6dff', '#7d3bff', '#ff3bd5',
]

export function FxLayer({ apiRef }: FxLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return

    apiRef.current = {
      // Tickle: keeps the original rising-fade animation (CSS-driven).
      spawnPlusRising(x, y, text = '+1') {
        const el = document.createElement('div')
        el.className = 'fx-plus'
        el.textContent = text
        const dx = Math.floor(Math.random() * 40) - 20
        el.style.left = `${x + dx}px`
        el.style.top = `${y}px`
        layer.appendChild(el)
        setTimeout(() => el.remove(), 950)
      },

      // Burger: physics-driven fall. Random horizontal velocity + slight initial
      // upward kick → arcs downward under gravity → fades out → removed.
      spawnPlusFalling(x, y, text = '+1') {
        const el = document.createElement('div')
        el.className = 'fx-plus fx-plus-falling'
        el.textContent = text
        // Override the rising animation
        el.style.animation = 'none'
        el.style.left = `${x}px`
        el.style.top = `${y}px`
        layer.appendChild(el)

        // Random angle: slight outward kick (-300..300 px/s horizontal),
        // small upward bump (-150..-50 px/s vertical) so it arches before falling.
        let posX = x
        let posY = y
        let vx = (Math.random() - 0.5) * 600
        let vy = -50 - Math.random() * 100
        const gravity = 1100
        let last = performance.now()
        let opacity = 1
        const startTime = last

        const step = (now: number) => {
          const dt = (now - last) / 1000
          last = now
          vy += gravity * dt
          posX += vx * dt
          posY += vy * dt
          // Fade after a short hold so the user sees the +1 first
          const age = (now - startTime) / 1000
          if (age > 0.4) opacity = Math.max(0, 1 - (age - 0.4) / 1.0)
          el.style.left = `${posX}px`
          el.style.top = `${posY}px`
          el.style.opacity = `${opacity}`
          if (opacity <= 0 || posY > window.innerHeight + 30) {
            el.remove()
            return
          }
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      },

      spawnBurgerThrow(x0, y0, x1, y1, onLand) {
        const el = document.createElement('div')
        el.style.position = 'absolute'
        el.style.width = '8vmin'
        el.style.height = '8vmin'
        el.style.pointerEvents = 'none'
        el.style.backgroundImage = BURGER_DATAURI
        el.style.backgroundRepeat = 'no-repeat'
        el.style.backgroundPosition = 'center'
        el.style.backgroundSize = 'contain'
        el.style.imageRendering = 'pixelated'
        el.style.left = `${x0}px`
        el.style.top = `${y0}px`
        el.style.transform = 'translate(-50%, -50%)'
        layer.appendChild(el)

        const duration = 380
        const start = performance.now()
        const dx = x1 - x0
        const dy = y1 - y0
        const peak = Math.max(80, Math.abs(dx) * 0.4) + Math.abs(dy) * 0.2

        const frame = (now: number) => {
          const t = Math.min((now - start) / duration, 1)
          const x = x0 + dx * t
          const y = y0 + dy * t - Math.sin(Math.PI * t) * peak
          const rot = (1 - t) * -540
          el.style.left = `${x}px`
          el.style.top = `${y}px`
          el.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(${0.6 + t * 0.4})`
          if (t < 1) requestAnimationFrame(frame)
          else { el.remove(); onLand() }
        }
        requestAnimationFrame(frame)
      },

      // Confetti burst — N small rectangles launched up+outwards. Each has its
      // own physics + rotation. Used to celebrate a bar lap completion.
      spawnConfettiBurst(x, y, palette) {
        const colors = palette ?? CONFETTI_COLORS
        const N = 64
        for (let i = 0; i < N; i++) {
          const el = document.createElement('div')
          el.style.position = 'absolute'
          el.style.width = '8px'
          el.style.height = '14px'
          el.style.pointerEvents = 'none'
          el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)]
          el.style.left = `${x}px`
          el.style.top = `${y}px`
          el.style.transformOrigin = 'center'
          el.style.boxShadow = '0 0 0 1px rgba(28,42,54,0.4)'
          layer.appendChild(el)

          let posX = x
          let posY = y
          // Wide initial spread, mostly upward
          const angle = (Math.random() - 0.5) * Math.PI       // -90deg..+90deg
          const speed = 400 + Math.random() * 500
          let vx = Math.sin(angle) * speed
          let vy = -Math.abs(Math.cos(angle)) * speed - 200
          const gravity = 900
          let rot = Math.random() * 360
          const rotSpeed = (Math.random() - 0.5) * 720
          let last = performance.now()
          const startTime = last
          let opacity = 1

          const step = (now: number) => {
            const dt = Math.min((now - last) / 1000, 0.05)
            last = now
            vy += gravity * dt
            posX += vx * dt
            posY += vy * dt
            rot += rotSpeed * dt
            const age = (now - startTime) / 1000
            if (age > 1.4) opacity = Math.max(0, 1 - (age - 1.4) / 1.4)
            el.style.left = `${posX}px`
            el.style.top = `${posY}px`
            el.style.transform = `rotate(${rot}deg)`
            el.style.opacity = `${opacity}`
            if (opacity <= 0 || posY > window.innerHeight + 60) {
              el.remove()
              return
            }
            requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        }
      },
    }
    return () => { apiRef.current = null }
  }, [apiRef])

  return (
    <div
      ref={layerRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 9000 }}
    />
  )
}
