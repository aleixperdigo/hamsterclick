import { forwardRef, useEffect, useRef } from 'react'
import { SPRITES, type SpriteName } from '../game/sprites'

// Screen resolution switch. Pixel modes draw the frame into a tiny canvas
// with a reduced palette, then blow it up with nearest-neighbour.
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

// Convex glass: each output pixel samples the frame closer to the centre,
// so the middle bulges and the edges are squeezed out to the bezel.
// rs = rd * (LENS_A + LENS_B * rd²): ~13% magnified in the middle, 1:1 at the
// edge midpoints, corners clamp to the frame's edge.
const LENS_A = 0.87, LENS_B = 1 - LENS_A
const MAX_PX = 640
let lut: { size: number; map: Int32Array } | null = null
function lensMap(size: number) {
  if (lut?.size === size) return lut.map
  const map = new Int32Array(size * size)
  const h = (size - 1) / 2
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x - h) / h, v = (y - h) / h
    const f = LENS_A + LENS_B * (u * u + v * v)
    const sx = Math.min(size - 1, Math.max(0, Math.round(h + u * f * h)))
    const sy = Math.min(size - 1, Math.max(0, Math.round(h + v * f * h)))
    map[y * size + x] = sy * size + sx
  }
  lut = { size, map }
  return map
}

const flat = document.createElement('canvas')
const tiny = document.createElement('canvas')

// The screen is always this canvas: frame -> (pixelate + palette) -> lens.
function LensScreen({ current, frame, res }: { current: SpriteName; frame: number; res: Res }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const img = sheet(current)
    if (!c) return
    const draw = () => {
      if (!img.naturalWidth) return
      const size = Math.min(MAX_PX, Math.round(c.clientWidth * devicePixelRatio)) || 320
      const fw = img.naturalWidth / SPRITES[current].frames
      flat.width = flat.height = size
      const fctx = flat.getContext('2d', { willReadFrequently: true })!
      if (res === 'hd') {
        fctx.imageSmoothingEnabled = true
        fctx.drawImage(img, frame * fw, 0, fw, img.naturalHeight, 0, 0, size, size)
      } else {
        const { size: n, bits } = PIXEL[res]
        tiny.width = tiny.height = n
        const tctx = tiny.getContext('2d', { willReadFrequently: true })!
        tctx.drawImage(img, frame * fw, 0, fw, img.naturalHeight, 0, 0, n, n)
        const px = tctx.getImageData(0, 0, n, n), d = px.data
        const step = bits.map(b => 255 / ((1 << b) - 1))
        for (let i = 0; i < d.length; i += 4) {
          for (let k = 0; k < 3; k++) d[i + k] = Math.round(Math.round(d[i + k] / step[k]) * step[k])
        }
        tctx.putImageData(px, 0, 0)
        fctx.imageSmoothingEnabled = false
        fctx.drawImage(tiny, 0, 0, size, size)
      }
      const src = new Uint32Array(fctx.getImageData(0, 0, size, size).data.buffer)
      if (c.width !== size) c.width = c.height = size
      const ctx = c.getContext('2d')!
      const out = ctx.createImageData(size, size)
      const dst = new Uint32Array(out.data.buffer)
      const map = lensMap(size)
      for (let i = 0; i < dst.length; i++) dst[i] = src[map[i]]
      ctx.putImageData(out, 0, 0)
    }
    if (img.complete) draw()
    else img.addEventListener('load', draw, { once: true })
    return () => img.removeEventListener('load', draw)
  }, [current, frame, res])
  return <canvas ref={ref} className="lens-screen" aria-hidden />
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
      <LensScreen current={current} frame={frame} res={res} />
    </main>
  )
})
