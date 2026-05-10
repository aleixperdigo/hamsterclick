// Game state + sprite playback. Both `feed` and `tickle` follow the same
// pattern: each click bumps a counter and extends a "keep looping" deadline.
// The frame stepper, when at the end of a clip's loop sub-range, jumps back
// to the start of that range as long as the deadline is still in the future.
// When the user stops clicking, the clip continues into its outro and returns
// to idle.
//
// Audio: clips with a `sound` field play it in sync. When the sprite jumps
// back (loop), audio.currentTime is rewound to the matching time so it stays
// aligned with the visual.
import { useCallback, useEffect, useRef, useState } from 'react'
import { SPRITES, type SpriteName } from './sprites'

const EXTEND_MS = 800
const VOLUME = 0.9

// Idle scheduling: every IDLES_BEFORE_REACTION normal cycles the hamster
// reacts. The reaction is one of two: BEG for food, or get BORED — picked
// 50/50. Each reaction plays REACTION_CYCLES clip times then returns to idle
// (the state clears so the user isn't pinned). Idle picks themselves are
// weighted random (IDLE_SWITCH_P chance to switch) with a hard cap at 3 same
// in a row to avoid the "3-then-3-then-3" pattern.
const IDLES_BEFORE_REACTION = 8
const REACTION_CYCLES = 3
const IDLE_SWITCH_P = 0.7
const IDLE_MAX_RUN = 3

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export type ActionResult = 'ok' | 'angry' | 'busy'

export interface HamsterApi {
  current: SpriteName
  frame: number
  isHungry: boolean
  isBored: boolean
  fed: number
  giggles: number
  busy: boolean
  /** Synchronous read of pleading flags. Use this in click handlers when
   * the React state may be one render stale (e.g. user clicks the same
   * frame the hungry/bored loop kicks in). */
  peek: () => { isHungry: boolean; isBored: boolean; busy: boolean }
  /** Throw a burger.
   *  - 'ok' while idle/hungry: counter+1, eats normally
   *  - 'angry' while bored: counter-1, plays NO animation (wrong tool)
   *  - 'busy' if a one-shot clip is mid-play
   */
  feed: () => ActionResult
  /** Tickle.
   *  - 'ok' while idle/bored: counter+1, laughs normally
   *  - 'angry' while hungry: counter-1, plays NO animation (wrong tool)
   *  - 'busy' if a one-shot clip is mid-play
   */
  tickle: () => ActionResult
  /** Play a celebratory dance (random pick between dance1 and dance2).
   * Interrupts whatever is currently playing. Used when a bar laps. */
  celebrate: () => void
}

export function useHamster(): HamsterApi {
  const [current, setCurrent] = useState<SpriteName>('normal1')
  const [frame, setFrame] = useState(0)
  const [isHungry, setIsHungry] = useState(false)
  const [isBored, setIsBored] = useState(false)
  const [fed, setFed] = useState(0)
  const [giggles, setGiggles] = useState(0)
  const [busy, setBusy] = useState(false)

  const stateRef = useRef({
    current: 'normal1' as SpriteName,
    frame: 0,
    loop: false,
    onEnded: null as null | (() => void),
    idleHistory: [] as SpriteName[],
    idlesSinceHungry: 0,
    nextHungerThreshold: IDLES_BEFORE_REACTION,
    isHungry: false,
    isBored: false,
    hungryPlaysLeft: 0,
    boringPlaysLeft: 0,
    busy: false,
    chewingUntil: 0,
    ticklingUntil: 0,
    // Direction the frame stepper is moving in. 'forward' is normal playback;
    // 'reverse' is used by eating/laughing when the user stops sustaining
    // input before reaching the loop region — the warm-up frames rewind to 0
    // so the hamster goes back to neutral instead of fully laughing/eating.
    direction: 'forward' as 'forward' | 'reverse',
  })

  // Pool of Audio elements keyed by sprite name — preloaded once.
  const audioPoolRef = useRef<Partial<Record<SpriteName, HTMLAudioElement>>>({})
  const activeAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    // Pre-load audio for clips that have a sound.
    for (const [name, def] of Object.entries(SPRITES) as [SpriteName, typeof SPRITES[SpriteName]][]) {
      if (def.sound) {
        const a = new Audio(def.sound)
        a.preload = 'auto'
        a.volume = VOLUME
        audioPoolRef.current[name] = a
      }
    }
    // Pre-load all sprite-sheet images so swapping `backgroundImage` between
    // clips is instant — no white flash between e.g. normal1 → normal2 or
    // normal2 → hungry while the next sprite would otherwise still be
    // fetching.
    for (const def of Object.values(SPRITES)) {
      const img = new Image()
      img.src = def.url
    }
    return () => {
      for (const a of Object.values(audioPoolRef.current)) {
        if (a) { a.pause(); a.src = '' }
      }
      audioPoolRef.current = {}
    }
  }, [])

  function stopActiveAudio() {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause()
      activeAudioRef.current.currentTime = 0
      activeAudioRef.current.loop = false
      activeAudioRef.current = null
    }
  }

  function startAudioFor(name: SpriteName, loop: boolean) {
    const audio = audioPoolRef.current[name]
    if (!audio) return
    const def = SPRITES[name]
    audio.currentTime = 0
    audio.loop = loop
    audio.volume = VOLUME
    // Match audio speed to sprite playback speed. Source recordings were
    // captured at 12 fps native; if the sprite plays faster (e.g. dances at
    // 15 fps) the audio speeds up by the same ratio so they stay in sync.
    audio.playbackRate = def.fps / 12
    audio.play().catch(() => { /* autoplay restrictions; ignored */ })
    activeAudioRef.current = audio
  }

  const playRef = useRef<(name: SpriteName, opts?: { loop?: boolean; onEnded?: () => void }) => void>(() => {})

  const pickNextIdle = useCallback((): SpriteName => {
    const hist = stateRef.current.idleHistory
    if (hist.length === 0) {
      return rand(0, 1) ? 'normal1' : 'normal2'
    }
    const last = hist[hist.length - 1]
    let lastSame = 0
    for (let i = hist.length - 1; i >= 0 && hist[i] === last; i--) lastSame++
    // Hard cap: never more than IDLE_MAX_RUN same in a row.
    if (lastSame >= IDLE_MAX_RUN) {
      return last === 'normal1' ? 'normal2' : 'normal1'
    }
    // Weighted: bias toward switching (IDLE_SWITCH_P) so we don't fall into
    // long runs of the same idle. Occasional doubles still happen, which
    // makes the rhythm feel less robotic.
    const other: SpriteName = last === 'normal1' ? 'normal2' : 'normal1'
    return Math.random() < IDLE_SWITCH_P ? other : last
  }, [])

  // Reaction players: each plays its clip REACTION_CYCLES times, then clears
  // its flag and returns to idle. Held in refs so clip onEnded handlers can
  // re-invoke them (and so the triggerX callbacks can call them without a
  // circular hook dep). Wired up in a useEffect below — they need
  // `returnToIdle` which is declared further down.
  const playHungryRef = useRef<() => void>(() => {})
  const playBoringRef = useRef<() => void>(() => {})
  // Angry reaction: plays the NO clip, then resumes whatever pleading state
  // was active so the user can keep being penalized for repeated wrong-tool
  // clicks. If pleading patience runs out (e.g. boringPlaysLeft hit 0),
  // falls through to idle.
  const playAngryRef = useRef<() => void>(() => {})

  const triggerHunger = useCallback(() => {
    stateRef.current.isHungry = true
    stateRef.current.idlesSinceHungry = 0
    stateRef.current.hungryPlaysLeft = REACTION_CYCLES
    setIsHungry(true)
    playHungryRef.current()
  }, [])

  const triggerBoring = useCallback(() => {
    stateRef.current.idlesSinceHungry = 0
    stateRef.current.boringPlaysLeft = REACTION_CYCLES
    stateRef.current.isBored = true
    setIsBored(true)
    playBoringRef.current()
  }, [])

  const returnToIdle = useCallback(() => {
    stateRef.current.busy = false
    setBusy(false)
    stateRef.current.idlesSinceHungry++
    if (!stateRef.current.isHungry && stateRef.current.idlesSinceHungry >= stateRef.current.nextHungerThreshold) {
      // 50/50: beg for food, or get bored
      if (Math.random() < 0.5) triggerHunger()
      else triggerBoring()
      return
    }
    const next = pickNextIdle()
    stateRef.current.idleHistory.push(next)
    if (stateRef.current.idleHistory.length > 8) stateRef.current.idleHistory.shift()
    playRef.current(next)
  }, [pickNextIdle, triggerHunger, triggerBoring])

  // Wire up reaction players once `returnToIdle` is in scope.
  useEffect(() => {
    playHungryRef.current = () => {
      stateRef.current.hungryPlaysLeft--
      playRef.current('hungry', {
        onEnded: () => {
          if (stateRef.current.hungryPlaysLeft > 0 && stateRef.current.isHungry) {
            playHungryRef.current()
          } else {
            stateRef.current.isHungry = false
            setIsHungry(false)
            stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
            returnToIdle()
          }
        },
      })
    }
    playBoringRef.current = () => {
      stateRef.current.boringPlaysLeft--
      playRef.current('boring', {
        onEnded: () => {
          if (stateRef.current.boringPlaysLeft > 0 && stateRef.current.isBored) {
            playBoringRef.current()
          } else {
            stateRef.current.isBored = false
            setIsBored(false)
            stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
            returnToIdle()
          }
        },
      })
    }

    playAngryRef.current = () => {
      stateRef.current.busy = true
      setBusy(true)
      playRef.current('angry', {
        onEnded: () => {
          stateRef.current.busy = false
          setBusy(false)
          // Resume pleading where we left off so the user keeps facing the
          // penalty until they pick the correct tool — or until pleading
          // patience runs out, in which case fall through to idle.
          if (stateRef.current.isHungry && stateRef.current.hungryPlaysLeft > 0) {
            playHungryRef.current()
          } else if (stateRef.current.isBored && stateRef.current.boringPlaysLeft > 0) {
            playBoringRef.current()
          } else {
            // Pleading patience exhausted — clear flags and fall through.
            if (stateRef.current.isHungry) {
              stateRef.current.isHungry = false
              setIsHungry(false)
            }
            if (stateRef.current.isBored) {
              stateRef.current.isBored = false
              setIsBored(false)
            }
            stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
            returnToIdle()
          }
        },
      })
    }
  }, [returnToIdle])

  // Sprite stepper: schedules each next frame based on the *current* clip's
  // own fps. Most clips run at 12 fps (the source video framerate) but the
  // dance segments override this — `start_/end_danceN` at 24 fps for snappy
  // bookends, `danceN` at 15 fps to trim the main loop by ~20%. We use a
  // self-rescheduling setTimeout instead of a fixed setInterval so changes
  // in fps mid-stream take effect on the next frame.
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    let cancelled = false

    const tick = () => {
      if (cancelled) return
      const def = SPRITES[stateRef.current.current]
      const sub = def.loop
      const cur = stateRef.current.current

      // Decide direction for clips with a user-sustained loop region:
      //  - while sustaining (deadline in the future) → forward
      //  - if deadline expired AND we're still in the warm-up (frame < loop.start)
      //    → reverse to roll back to neutral instead of forcing a full clip
      //  - if past loop.start, forward (lets the existing outro play)
      if (sub) {
        let untilTime = 0
        if (cur === 'eating') untilTime = stateRef.current.chewingUntil
        else if (cur === 'laughing') untilTime = stateRef.current.ticklingUntil
        const sustaining = untilTime > 0 && performance.now() < untilTime
        if (sustaining) {
          stateRef.current.direction = 'forward'
        } else if (stateRef.current.frame < sub.start) {
          stateRef.current.direction = 'reverse'
        }
        // (in loop region or past it: keep current direction = forward)
      }

      const dir = stateRef.current.direction
      let nextFrame = stateRef.current.frame + (dir === 'reverse' ? -1 : 1)

      // Loop hop: only on forward, only when re-tickling/re-feeding.
      if (sub && dir === 'forward') {
        let untilTime = 0
        if (cur === 'eating') untilTime = stateRef.current.chewingUntil
        else if (cur === 'laughing') untilTime = stateRef.current.ticklingUntil
        if (untilTime > 0 && nextFrame > sub.end && performance.now() < untilTime) {
          nextFrame = sub.start
          if (activeAudioRef.current) {
            activeAudioRef.current.currentTime = sub.start / def.fps
          }
        }
      }

      // Reverse end: rolled back to the neutral pose.
      if (dir === 'reverse' && nextFrame < 0) {
        stateRef.current.frame = 0
        stateRef.current.direction = 'forward'
        stopActiveAudio()
        const cb = stateRef.current.onEnded
        stateRef.current.onEnded = null
        if (cb) cb()
        else returnToIdle()
        schedule()
        return
      }

      // Forward end (existing).
      if (dir === 'forward' && nextFrame >= def.frames) {
        if (stateRef.current.loop) {
          nextFrame = 0
        } else {
          stateRef.current.frame = def.frames - 1
          stopActiveAudio()
          const cb = stateRef.current.onEnded
          stateRef.current.onEnded = null
          if (cb) cb()
          else returnToIdle()
          schedule()
          return
        }
      }

      stateRef.current.frame = nextFrame
      setFrame(nextFrame)
      schedule()
    }

    const schedule = () => {
      if (cancelled) return
      const def = SPRITES[stateRef.current.current]
      timeoutId = setTimeout(tick, 1000 / def.fps)
    }

    schedule()
    return () => {
      cancelled = true
      if (timeoutId !== null) clearTimeout(timeoutId)
    }
  }, [returnToIdle])

  useEffect(() => {
    playRef.current = (name, opts = {}) => {
      stopActiveAudio()
      stateRef.current.current = name
      stateRef.current.frame = 0
      stateRef.current.loop = !!opts.loop
      stateRef.current.onEnded = opts.onEnded ?? null
      stateRef.current.direction = 'forward'
      setCurrent(name)
      setFrame(0)
      startAudioFor(name, !!opts.loop)
    }
  }, [])

  // boot
  useEffect(() => {
    const first: SpriteName = rand(0, 1) ? 'normal1' : 'normal2'
    stateRef.current.idleHistory.push(first)
    playRef.current(first)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const feed = useCallback((): ActionResult => {
    // Wrong tool while bored → penalty: NO animation + decrement counter.
    // The pleading state is *not* cleared here, so repeated wrong clicks
    // keep penalizing until the boring chain naturally exhausts its patience
    // (boringPlaysLeft → 0 inside playAngryRef's onEnded).
    if (stateRef.current.isBored) {
      setFed(n => Math.max(0, n - 1))
      // Only start a fresh angry clip if we aren't already mid-angry. Without
      // this guard, rapid clicks reset the frame to 0 every tick and the
      // hamster appears frozen on the first frame.
      if (stateRef.current.current !== 'angry') {
        playAngryRef.current()
      }
      return 'angry'
    }

    setFed(n => n + 1)
    if (stateRef.current.isHungry) {
      stateRef.current.isHungry = false
      setIsHungry(false)
      stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
    }
    stateRef.current.chewingUntil = performance.now() + EXTEND_MS

    if (stateRef.current.busy && stateRef.current.current === 'eating') return 'ok'
    if (stateRef.current.busy) return 'busy'
    stateRef.current.busy = true
    setBusy(true)
    playRef.current('eating')
    return 'ok'
  }, [])

  const tickle = useCallback((): ActionResult => {
    // Wrong tool while hungry → penalty: NO animation + decrement counter.
    // Pleading state stays so repeated wrong clicks keep penalizing.
    if (stateRef.current.isHungry) {
      setGiggles(n => Math.max(0, n - 1))
      // See feed() above — guard against restarting angry every tick.
      if (stateRef.current.current !== 'angry') {
        playAngryRef.current()
      }
      return 'angry'
    }

    setGiggles(n => n + 1)
    stateRef.current.ticklingUntil = performance.now() + EXTEND_MS

    // Already in the laughing loop — let the extension keep us there.
    if (stateRef.current.busy && stateRef.current.current === 'laughing') return 'ok'
    // Busy with a different one-shot clip (e.g. eating) — don't interrupt it.
    if (stateRef.current.busy) return 'busy'
    // Otherwise (idle OR boring-loop): start laughing. The boring-loop is
    // not "busy" so we reach here and switch the active clip. Tickling clears
    // boredom (it's the right tool for that state).
    if (stateRef.current.isBored) {
      stateRef.current.isBored = false
      setIsBored(false)
      stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
    }
    stateRef.current.busy = true
    setBusy(true)
    playRef.current('laughing')
    return 'ok'
  }, [])

  // Celebrate — picks dance1 or dance2 (50/50) and plays a 3-segment chain:
  //   start_danceN (3s silent intro) → danceN (main, with audio)
  //   → end_danceN (3s silent outro) → returnToIdle
  // The intro/outro hide the abrupt cut into/out of the main loop. Each
  // segment kicks off the next via its onEnded callback.
  const celebrate = useCallback(() => {
    const variant = Math.random() < 0.5 ? 1 : 2
    const start = (variant === 1 ? 'start_dance1' : 'start_dance2') as SpriteName
    const main  = (variant === 1 ? 'dance1' : 'dance2') as SpriteName
    const end   = (variant === 1 ? 'end_dance1' : 'end_dance2') as SpriteName

    // Clear any pleading state so the hamster doesn't go straight back into
    // hungry after dancing.
    if (stateRef.current.isHungry) {
      stateRef.current.isHungry = false
      setIsHungry(false)
      stateRef.current.nextHungerThreshold = IDLES_BEFORE_REACTION
    }
    stateRef.current.busy = true
    setBusy(true)

    playRef.current(start, {
      onEnded: () => {
        playRef.current(main, {
          onEnded: () => {
            playRef.current(end)
            // end has no explicit onEnded → falls through to returnToIdle
          },
        })
      },
    })
  }, [])

  const peek = useCallback(() => ({
    isHungry: stateRef.current.isHungry,
    isBored:  stateRef.current.isBored,
    busy:     stateRef.current.busy,
  }), [])

  return { current, frame, isHungry, isBored, fed, giggles, busy, peek, feed, tickle, celebrate }
}
