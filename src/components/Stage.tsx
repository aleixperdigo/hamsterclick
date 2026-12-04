import { forwardRef, useEffect, useRef } from 'react'
import { SPRITES, type SpriteName } from '../game/sprites'

// Screen resolution switch. Pixel modes redraw the current frame into a tiny
// canvas with a reduced palette and blow it up with nearest-neighbour.
export type Res = 'hd' | '16' | '8'
const PIXEL: Record<Exclude<Res, 'hd'>, { size: number; bits: [number, number, number] }> = {
  '16': { size: 64, bits: [4, 4, 4] }, // SNES-ish: chunky but readable
  '8': { size: 32, bits: [3, 3, 2] },  // RGB332
}

interface StageProps {
  current: SpriteName
  frame: number
  res: Res
  shake?: boolean
  /** Fires on press, not release: clicker snappiness. */
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void
}

const images: Partial<Record<SpriteName, HTMLImageElement>> = {}
function sheet(name: SpriteName) {
  if (!images[name]) {
    images[name] = new Image()
    images[name]!.src = SPRITES[name].url
  }
  return images[name]!
}

function PixelScreen({ current, frame, res }: { current: SpriteName; frame: number; res: Exclude<Res, 'hd'> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const img = sheet(current)
    if (!c) return
    const draw = () => {
      const { size, bits } = PIXEL[res]
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (!ctx || !img.naturalWidth) return
      c.width = c.height = size
      const fw = img.naturalWidth / SPRITES[current].frames
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(img, frame * fw, 0, fw, img.naturalHeight, 0, 0, size, size)
      const px = ctx.getImageData(0, 0, size, size)
      const d = px.data
      const step = bits.map(b => 255 / ((1 << b) - 1))
      for (let i = 0; i < d.length; i += 4) {
        for (let k = 0; k < 3; k++) d[i + k] = Math.round(Math.round(d[i + k] / step[k]) * step[k])
      }
      ctx.putImageData(px, 0, 0)
    }
    if (img.complete) draw()
    else img.addEventListener('load', draw, { once: true })
    return () => img.removeEventListener('load', draw)
  }, [current, frame, res])
  return <canvas ref={ref} className="pixel-screen" aria-hidden />
}

/**
 * One persistent layer per sprite, background set once; only opacity flips
 * between clips (composite-only), so chained clips hand off without a hitch.
 */
export const Stage = forwardRef<HTMLDivElement, StageProps>(function Stage(
  { current, frame, res, shake, onPointerDown }, ref
) {
  return (
    <main
      ref={ref}
      onPointerDown={onPointerDown}
      className={`stage touch-tap-area ${shake ? 'stage-shake' : ''}`}
      aria-label="Hamster. Click to use the selected tool."
    >
      {(Object.entries(SPRITES) as [SpriteName, typeof SPRITES[SpriteName]][]).map(
        ([name, def]) => {
          const isActive = name === current
          const posX = isActive ? (frame / (def.frames - 1)) * 100 : 0
          return (
            <div
              key={name}
              className="hamster-sprite"
              style={{
                backgroundImage: `url('${def.url}')`,
                backgroundSize: `${def.frames * 100}% 100%`,
                backgroundPositionX: `${posX}%`,
                opacity: isActive ? 1 : 0,
              }}
            />
          )
        }
      )}
      {res !== 'hd' && <PixelScreen current={current} frame={frame} res={res} />}
    </main>
  )
})
