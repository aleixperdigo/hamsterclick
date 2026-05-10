import { useEffect, useRef, useState } from 'react'
import { useHamster } from './game/useHamster'
import { Stage } from './components/Stage'
import { Sidebar, type Tool } from './components/Sidebar'
import { Cursor } from './components/Cursor'
import { FxLayer, type FxApi } from './components/FxLayer'
import { playConfettiPop, playPoint1, playPoint2, playCash, playChew, playYay } from './game/audioFx'
import { useMusic } from './game/useMusic'
import { useIsPortrait } from './game/useIsPortrait'

// Bars are deliberately slow — clicker style. After TARGET clicks the bar
// "wraps" and starts filling again with the next color from the wheel; that
// also fires a confetti burst (with a palette per action).
const FED_FILL_TARGET = 40
const GIGGLE_FILL_TARGET = 40

// FED celebrates with warm/food-coded colors; GGL with cool/playful pastels.
const FED_CONFETTI = [
  '#ff3b3b', '#ff8c1a', '#ffd700', '#52d651',
  '#ff6b9d', '#a87138', '#ffb3a7', '#e8964e',
]
const GIGGLE_CONFETTI = [
  '#86d6ff', '#9affe3', '#c8a3ff', '#ff77ee',
  '#ffe066', '#7d3bff', '#3acbb8', '#3b6dff',
]

// Stage stays a perfect square at all viewport ratios.
//   - Landscape: sidebar sits on the right, banner only over the stage column
//   - Portrait : sidebar moves below the stage as a horizontal strip
// In both cases the stage size is computed as min(available_width,
// available_height) so it never overflows.
const BANNER_H = '8vmin'
const PAD = '1.6vmin'
const GAP = '1.2vmin'
const SIDEBAR_MIN = '160px'
// 2 stacked 18vmin slots + 1vmin gap + 2vmin sidebar padding = ~39vmin
// minimum so both icons fit fully inside the strip in portrait.
const SIDEBAR_MIN_PORTRAIT = '40vmin'
const STAGE_SIZE_LANDSCAPE = `min(calc(100vh - ${BANNER_H} - ${PAD} - ${PAD} - ${GAP}), calc(100vw - ${SIDEBAR_MIN} - ${PAD} - ${PAD} - ${GAP}))`
const STAGE_SIZE_PORTRAIT  = `min(calc(100vw - ${PAD} - ${PAD}), calc(100vh - ${BANNER_H} - ${SIDEBAR_MIN_PORTRAIT} - ${PAD} - ${PAD} - ${GAP} - ${GAP}))`

export default function App() {
  const music = useMusic(0.28)
  const hamster = useHamster()
  const [tool, setTool] = useState<Tool>('hand')
  const [cursorClosed, setCursorClosed] = useState(false)
  const [showCredits, setShowCredits] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const fxRef = useRef<FxApi | null>(null)
  const isPortrait = useIsPortrait()
  const STAGE_SIZE = isPortrait ? STAGE_SIZE_PORTRAIT : STAGE_SIZE_LANDSCAPE

  // Click outside the credits popover closes it.
  useEffect(() => {
    if (!showCredits) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!t.closest('[data-credits-root]')) setShowCredits(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [showCredits])

  const fedLap = Math.floor(hamster.fed / FED_FILL_TARGET)
  const giggleLap = Math.floor(hamster.giggles / GIGGLE_FILL_TARGET)
  const fedFill = (hamster.fed % FED_FILL_TARGET) / FED_FILL_TARGET
  const giggleFill = (hamster.giggles % GIGGLE_FILL_TARGET) / GIGGLE_FILL_TARGET

  // Detect lap transitions and fire confetti from the stage center.
  const prevFedLapRef = useRef(0)
  const prevGigLapRef = useRef(0)
  useEffect(() => {
    if (fedLap > prevFedLapRef.current && fxRef.current && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect()
      fxRef.current.spawnConfettiBurst(r.left + r.width / 2, r.top + r.height / 2, FED_CONFETTI)
      playCash()
      playConfettiPop()
      playYay()
      hamster.celebrate()
    }
    prevFedLapRef.current = fedLap
  }, [fedLap, hamster])
  useEffect(() => {
    if (giggleLap > prevGigLapRef.current && fxRef.current && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect()
      fxRef.current.spawnConfettiBurst(r.left + r.width / 2, r.top + r.height / 2, GIGGLE_CONFETTI)
      playCash()
      playConfettiPop()
      playYay()
      hamster.celebrate()
    }
    prevGigLapRef.current = giggleLap
  }, [giggleLap, hamster])

  const handleStageClick = (e: React.PointerEvent<HTMLDivElement>) => {
    const cx = e.clientX
    const cy = e.clientY
    if (tool === 'burger') {
      // Wrong tool while bored → trigger the NO animation IMMEDIATELY.
      // Use peek() (sync ref read) instead of `hamster.isBored` because the
      // React state may still be stale by one render — without peek the
      // first wrong click slips through into the burger-throw branch.
      if (hamster.peek().isBored) {
        const result = hamster.feed()
        if (result === 'angry') {
          fxRef.current?.spawnPlusFalling(cx, cy, '-1')
        }
        return
      }
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return
      const tx = rect.left + rect.width / 2
      const ty = rect.top + rect.height / 2
      // Normal flow: click sfx now, burger flies in arc, feed on landing.
      playPoint2()
      fxRef.current?.spawnBurgerThrow(cx, cy, tx, ty, () => {
        const result = hamster.feed()
        if (result === 'angry') {
          fxRef.current?.spawnPlusFalling(tx, ty, '-1')
        } else if (result === 'ok') {
          playChew()
          fxRef.current?.spawnPlusFalling(tx, ty)
        }
      })
    } else {
      // Wrong tool while hungry → fire NO instantly, no cursor squeeze and
      // no click sfx (the angry voice carries the feedback). Mirrors the
      // burger-while-bored fast-path; uses peek() to bypass React state lag.
      if (hamster.peek().isHungry) {
        const result = hamster.tickle()
        if (result === 'angry') {
          fxRef.current?.spawnPlusFalling(cx, cy, '-1')
        }
        return
      }
      setCursorClosed(true)
      setTimeout(() => setCursorClosed(false), 160)
      playPoint1()
      const result = hamster.tickle()
      if (result === 'angry') {
        fxRef.current?.spawnPlusFalling(cx, cy, '-1')
      } else if (result === 'ok') {
        fxRef.current?.spawnPlusFalling(cx, cy)
      }
    }
  }

  return (
    <div
      className={[
        'bg-halftone-pink h-screen w-screen flex border-[0.6vmin] border-navy',
        isPortrait ? 'flex-col items-center' : 'flex-row',
      ].join(' ')}
      style={{ padding: PAD, gap: GAP }}
    >
      <div
        className={[
          'flex flex-col',
          isPortrait ? 'w-full items-center' : 'h-full',
        ].join(' ')}
        style={
          isPortrait
            ? { width: '100%', gap: GAP }
            : { width: STAGE_SIZE, gap: GAP }
        }
      >
        <header
          className="bg-pink border-[0.5vmin] border-navy flex items-center gap-[2vmin] px-[2vmin] flex-none w-full"
          style={{ height: BANNER_H }}
        >
          <div className="text-[1.8vmin] font-bold tracking-widest bg-cream text-navy px-[1vmin] py-[0.4vmin] border-[0.3vmin] border-navy -rotate-2">
            v.001
          </div>
          <div
            className="font-black text-[4.5vmin] tracking-wide text-navy"
            style={{ textShadow: '0.4vmin 0.4vmin 0 var(--color-turquoise)' }}
          >
            HAMSTERCLICK
          </div>
          <button
            onClick={music.toggleMute}
            title={music.muted ? 'Unmute music' : 'Mute music'}
            aria-label={music.muted ? 'Unmute music' : 'Mute music'}
            className="ml-auto bg-cream border-[0.3vmin] border-navy text-navy font-mono font-black text-[2.4vmin] px-[1.2vmin] py-[0.4vmin] hover:bg-turquoise transition-colors"
            style={{ minWidth: '5vmin' }}
          >
            {music.muted ? '♪̸' : '♪'}
          </button>
          {/* Credits — small "i" button with a popover anchored below. */}
          <div className="relative" data-credits-root>
            <button
              onClick={() => setShowCredits(s => !s)}
              title="Credits"
              aria-label="Credits"
              className="bg-cream border-[0.3vmin] border-navy text-navy font-serif italic font-black text-[2.4vmin] px-[1.2vmin] py-[0.4vmin] hover:bg-turquoise transition-colors"
              style={{ minWidth: '5vmin' }}
            >
              i
            </button>
            {showCredits && (
              <div
                className="absolute right-0 top-full mt-[1.2vmin] bg-cream border-[0.6vmin] border-navy text-navy font-mono text-[2.4vmin] p-[2vmin] whitespace-nowrap z-50 shadow-[0.8vmin_0.8vmin_0_var(--color-navy)]"
              >
                <ul className="leading-[1.4] mb-[1vmin]">
                  <li>Creative concept</li>
                  <li>Vibe coding</li>
                  <li>Art direction</li>
                  <li>AI video direction</li>
                  <li>Sound FX and music</li>
                </ul>
                <div className="text-right font-black mb-[0.8vmin]">
                  Turbo2 by Aleixp
                </div>
                <div className="border-t-[0.2vmin] border-navy mb-[0.8vmin]" />
                <a
                  href="https://www.linkedin.com/in/aleixperdigo/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-pink-deep"
                >
                  linkedin.com/in/aleixperdigo
                </a>
              </div>
            )}
          </div>
        </header>

        {/* In portrait, wrap the stage in a sized box so it's a perfect square
            sitting under the banner. In landscape, Stage's own flex/aspect
            rules already handle it. */}
        {isPortrait ? (
          <div style={{ width: STAGE_SIZE, height: STAGE_SIZE }}>
            <Stage
              ref={stageRef}
              current={hamster.current}
              frame={hamster.frame}
              shake={hamster.current === 'laughing'}
              onPointerDown={handleStageClick}
            />
          </div>
        ) : (
          <Stage
            ref={stageRef}
            current={hamster.current}
            frame={hamster.frame}
            shake={hamster.current === 'laughing'}
            onPointerDown={handleStageClick}
          />
        )}
      </div>

      <Sidebar
        tool={tool}
        onSelectTool={setTool}
        fed={hamster.fed}
        giggles={hamster.giggles}
        fedFill={fedFill}
        giggleFill={giggleFill}
        fedLap={fedLap}
        giggleLap={giggleLap}
        burgerHint={hamster.isHungry}
        portrait={isPortrait}
      />

      <Cursor tool={tool} closed={cursorClosed} />
      <FxLayer apiRef={fxRef} />
    </div>
  )
}
