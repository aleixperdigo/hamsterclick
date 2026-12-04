import { useEffect, useRef, useState } from 'react'
import { useHamster } from './game/useHamster'
import { Stage, type Res } from './components/Stage'
import { Dock, Hud, RES_STEPS, type Tool } from './components/Dock'
import { Cursor } from './components/Cursor'
import { FxLayer, type FxApi } from './components/FxLayer'
import { playConfettiPop, playPoint1, playPoint2, playCash, playChew, playYay } from './game/audioFx'
import { useMusic } from './game/useMusic'

// Clicks per party: after TARGET clicks a meter wraps and the hamster dances.
const TARGET = 40

// Confetti in the hamster's own palette: wool blues, amber eyes, seed cream.
const FEED_CONFETTI = ['#d98a1f', '#f2b45a', '#ece6d8', '#2c2f3a', '#5b86d6']
const TICKLE_CONFETTI = ['#5b86d6', '#a9c6ef', '#2f5bb0', '#fbf8f2', '#d98a1f']

// The status pill is a tutorial, not a ticker: it only shows up when the
// player is getting it wrong or hasn't figured out what to do.
const ASK_GRACE_MS = 4000   // hungry/bored this long without the right tool → hint
const IDLE_GRACE_MS = 7000  // nobody has played yet → hint
function hintFor(o: { angry: boolean; hungry: boolean; bored: boolean; askLate: boolean; idle: boolean }) {
  if (o.angry) return { text: o.hungry ? 'Wrong tool! Give it a seed' : o.bored ? 'Wrong tool! Tickle it' : 'Wrong tool!', tone: 'bad' }
  if (o.askLate && o.hungry) return { text: 'Hungry. Press the seed', tone: 'ask' }
  if (o.askLate && o.bored) return { text: 'Bored. Press the feather', tone: 'ask' }
  if (o.idle) return { text: 'Press a button to play', tone: 'ask' }
  return null
}

export default function App() {
  const music = useMusic(0.28)
  const hamster = useHamster()
  const [tool, setTool] = useState<Tool>('tickle')
  const [res, setResRaw] = useState<Res>('hd')
  const [resChanges, setResChanges] = useState(0)
  const setRes = (r: Res | ((r: Res) => Res)) => { setResRaw(r); setResChanges(n => n + 1) }
  const [pressed, setPressed] = useState(false)
  const [showCredits, setShowCredits] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const fxRef = useRef<FxApi | null>(null)

  // Hotkeys: 1 = tickle, 2 = feed, 3 = cycle screen resolution.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') setTool('tickle')
      if (e.key === '2') setTool('feed')
      if (e.key === '3') setRes(r => RES_STEPS[(RES_STEPS.findIndex(s => s.id === r) + 1) % RES_STEPS.length].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Click outside the credits popover closes it.
  useEffect(() => {
    if (!showCredits) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('[data-credits-root]')) setShowCredits(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [showCredits])

  // Party when a meter wraps.
  const fedLap = Math.floor(hamster.fed / TARGET)
  const giggleLap = Math.floor(hamster.giggles / TARGET)
  const prevFedLapRef = useRef(0)
  const prevGigLapRef = useRef(0)
  useEffect(() => {
    const party = (palette: string[]) => {
      const r = stageRef.current?.getBoundingClientRect()
      if (!r || !fxRef.current) return
      fxRef.current.spawnConfettiBurst(r.left + r.width / 2, r.top + r.height / 2, palette)
      playCash(); playConfettiPop(); playYay()
      hamster.celebrate()
    }
    if (fedLap > prevFedLapRef.current) party(FEED_CONFETTI)
    if (giggleLap > prevGigLapRef.current) party(TICKLE_CONFETTI)
    prevFedLapRef.current = fedLap
    prevGigLapRef.current = giggleLap
  }, [fedLap, giggleLap, hamster])

  // One action for both inputs: clicking the hamster with the selected tool,
  // or pressing a physical button (which also selects that tool).
  // (cx, cy) is where the click came from: the seed is thrown from there.
  const act = (tool: Tool, cx: number, cy: number) => {
    if (tool === 'feed') {
      // Wrong tool while bored → NO right away. peek() reads the ref so a
      // click on the same frame the bored loop starts isn't missed.
      if (hamster.peek().isBored) {
        if (hamster.feed() === 'angry') fxRef.current?.spawnPlusFalling(cx, cy, '−1')
        return
      }
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return
      const tx = rect.left + rect.width / 2
      const ty = rect.top + rect.height * 0.55
      playPoint2()
      fxRef.current?.spawnBurgerThrow(cx, cy, tx, ty, () => {
        const result = hamster.feed()
        if (result === 'angry') fxRef.current?.spawnPlusFalling(tx, ty, '−1')
        else if (result === 'ok') { playChew(); fxRef.current?.spawnPlusFalling(tx, ty) }
      })
    } else {
      if (hamster.peek().isHungry) {
        if (hamster.tickle() === 'angry') fxRef.current?.spawnPlusFalling(cx, cy, '−1')
        return
      }
      playPoint1()
      const result = hamster.tickle()
      if (result === 'angry') fxRef.current?.spawnPlusFalling(cx, cy, '−1')
      else if (result === 'ok') fxRef.current?.spawnPlusFalling(cx, cy)
    }
  }

  const handleStageClick = (e: React.PointerEvent<HTMLDivElement>) => {
    setPressed(true)
    setTimeout(() => setPressed(false), 140)
    act(tool, e.clientX, e.clientY)
  }

  const handleButton = (t: Tool, from: DOMRect) => {
    setTool(t)
    if (t === 'feed') { act(t, from.left + from.width / 2, from.top + from.height / 2); return }
    // tickle: the +1 pops on the hamster's belly, not on the button
    const r = stageRef.current?.getBoundingClientRect()
    if (r) act(t, r.left + r.width / 2, r.top + r.height * 0.6)
  }

  const asking = hamster.isHungry || hamster.isBored
  const [askLate, setAskLate] = useState(false)
  useEffect(() => {
    if (!asking) return
    const t = setTimeout(() => setAskLate(true), ASK_GRACE_MS)
    return () => { clearTimeout(t); setAskLate(false) }
  }, [asking])
  const played = hamster.giggles + hamster.fed > 0
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (played) return
    const t = setTimeout(() => setIdle(true), IDLE_GRACE_MS)
    return () => { clearTimeout(t); setIdle(false) }
  }, [played])
  const hint = hintFor({ angry: hamster.current === 'angry', hungry: hamster.isHungry, bored: hamster.isBored, askLate: askLate && asking, idle: idle && !played })
  const wants: Tool | null = hamster.isHungry ? 'feed' : hamster.isBored ? 'tickle' : null

  return (
    <div className="app">
      <div className="top-actions">
        <button
          type="button"
          className="chip-btn"
          onClick={music.toggleMute}
          aria-label={music.muted ? 'Turn music on' : 'Turn music off'}
        >
          {music.muted ? 'Music: off' : 'Music: on'}
        </button>
        <div className="credits" data-credits-root>
          <button
            type="button"
            className="chip-btn"
            aria-expanded={showCredits}
            onClick={() => setShowCredits(s => !s)}
          >
            Credits
          </button>
          {showCredits && (
            <div className="credits-pop" role="dialog" aria-label="Credits">
              <p className="credits-what">
                Creative concept · Vibe coding · Art direction · AI video direction · Sound FX and music
              </p>
              <p className="credits-who">Turbo2 by Aleixp</p>
              <a href="https://www.linkedin.com/in/aleixperdigo/" target="_blank" rel="noopener noreferrer">
                linkedin.com/in/aleixperdigo
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="device" style={{ backgroundImage: `url('${import.meta.env.BASE_URL}shell.webp')` }}>
        <div className={`screen res-${res}`}>
          <Stage
            ref={stageRef}
            current={hamster.current}
            frame={hamster.frame}
            res={res}
            shake={hamster.current === 'laughing'}
            onPointerDown={handleStageClick}
          />
          <div className={`mood ${hint ? `mood--${hint.tone} is-shown` : ''}`} aria-live="polite">
            <span className="mood-dot" />
            {hint?.text}
          </div>
          {resChanges > 0 && <span key={resChanges} className="res-toast" aria-hidden>{res === 'hd' ? 'HD' : `${res}-BIT`}</span>}
          <Hud giggles={hamster.giggles} fed={hamster.fed} target={TARGET} />
        </div>
        <Dock tool={tool} onPress={handleButton} wants={wants} res={res} onRes={setRes} />
      </div>

      <Cursor tool={tool} pressed={pressed} />
      <FxLayer apiRef={fxRef} />
    </div>
  )
}

