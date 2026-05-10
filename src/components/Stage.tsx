import { forwardRef } from 'react'
import { SPRITES, type SpriteName } from '../game/sprites'

interface StageProps {
  current: SpriteName
  frame: number
  shake?: boolean
  /** Fires on press (pointer-down), not on release. Wanted for clicker
   * snappiness — penalty animations should kick in the instant the user
   * commits the click, not after release. */
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void
}

/**
 * Renders one persistent <div> per sprite with `backgroundImage` set at mount
 * and never changed. All divs stay laid out and painted; only `opacity`
 * differs between active (1) and inactive (0). Opacity flips are GPU
 * composite-only — no layout, no repaint — so chained clips (e.g. the dance
 * intro→main→outro chain) hand off without any perceptible hitch.
 */
export const Stage = forwardRef<HTMLDivElement, StageProps>(function Stage(
  { current, frame, shake, onPointerDown }, ref
) {
  return (
    <main
      ref={ref}
      onPointerDown={onPointerDown}
      className={[
        'relative bg-halftone-turquoise border-[0.5vmin] border-navy',
        'flex items-center justify-center overflow-hidden',
        'flex-1 aspect-square w-full min-h-0 touch-tap-area',
        shake ? 'stage-shake' : '',
      ].join(' ')}
    >
      <div className="relative w-[92%] h-[92%] flex items-center justify-center">
        {(Object.entries(SPRITES) as [SpriteName, typeof SPRITES[SpriteName]][]).map(
          ([name, def]) => {
            const isActive = name === current
            // Only the active sprite advances frames; the others stay at 0.
            const posX = isActive ? (frame / (def.frames - 1)) * 100 : 0
            return (
              <div
                key={name}
                className="hamster-sprite absolute inset-0 w-full h-full pointer-events-none"
                style={{
                  backgroundImage: `url('${def.url}')`,
                  // background-size scales the full sprite-sheet so each frame
                  // is exactly the container width — works for any frame count
                  // (60 for the standard clips, 96 for dance1, 57 for dance2…).
                  backgroundSize: `${def.frames * 100}% 100%`,
                  backgroundPositionX: `${posX}%`,
                  opacity: isActive ? 1 : 0,
                }}
              />
            )
          }
        )}
      </div>
      <div className="absolute top-0 left-0 w-[3vmin] h-[3vmin] bg-navy corner-tl" />
      <div className="absolute top-0 right-0 w-[3vmin] h-[3vmin] bg-navy corner-tr" />
      <div className="absolute bottom-0 left-0 w-[3vmin] h-[3vmin] bg-navy corner-bl" />
      <div className="absolute bottom-0 right-0 w-[3vmin] h-[3vmin] bg-navy corner-br" />
    </main>
  )
})
