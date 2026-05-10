// Procedurally-synthesized SFX (Web Audio) + thin pool wrapper around real
// audio samples (HTMLAudioElement). The pool lets us re-trigger the same
// sample rapidly without cutting off the previous play — important for
// spam-clicking the burger or tickle.
//
// AudioContext is lazy-init'd on first user gesture so autoplay policies
// don't bite us.

let ctx: AudioContext | null = null

function ensureContext(): AudioContext {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

// ─── Sample pool (HTMLAudioElement) ─────────────────────────────────────
const POOL_SIZE = 4
const samplePool: Record<string, HTMLAudioElement[]> = {}

function playSample(url: string, volume = 0.6) {
  let pool = samplePool[url]
  if (!pool) {
    pool = []
    for (let i = 0; i < POOL_SIZE; i++) {
      const a = new Audio(url)
      a.preload = 'auto'
      pool.push(a)
    }
    samplePool[url] = pool
  }
  // Prefer a paused/ended slot; otherwise rewind the oldest.
  const free = pool.find(a => a.paused || a.ended)
  const audio = free ?? pool[0]
  audio.currentTime = 0
  audio.volume = volume
  audio.play().catch(() => {})
}

// All sample URLs go through Vite's BASE_URL so they resolve under
// `/{repo-name}/` on GitHub Pages.
const B = import.meta.env.BASE_URL

export function playPoint1() { playSample(`${B}sounds/point1.mp3`, 0.55) }
export function playPoint2() { playSample(`${B}sounds/point2.mp3`, 0.55) }
export function playCash()   { playSample(`${B}sounds/cash.mp3`, 0.7) }
export function playYay()    { playSample(`${B}sounds/yay.mp3`, 0.7) }
export function playChew() {
  // Alternate the two chew samples randomly so it doesn't feel mechanical.
  const url = Math.random() < 0.5
    ? `${B}sounds/eat-apple.mp3`
    : `${B}sounds/eat-effect2.mp3`
  playSample(url, 0.55)
}

/** Quick percussive "munch" — fires per burger click on top of the eating
 * animation's voice track. Pitch wobbles slightly so repeated clicks don't
 * sound robotic. */
export function playMunch() {
  const ac = ensureContext()
  const now = ac.currentTime

  // Body: low square wave, very short
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(70 + Math.random() * 40, now)
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.07)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.28, now + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)
  osc.connect(gain).connect(ac.destination)
  osc.start(now)
  osc.stop(now + 0.09)

  // Tick: tiny noise crunch on top for that "biting" texture
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.04), ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  const src = ac.createBufferSource()
  src.buffer = buf
  const ng = ac.createGain()
  ng.gain.value = 0.16
  src.connect(ng).connect(ac.destination)
  src.start(now)
}

/** 4-note ascending arpeggio — celebratory "ding". Played when a bar laps. */
export function playWinFanfare() {
  const ac = ensureContext()
  const notes = [523.25, 659.25, 783.99, 1046.5] // C5, E5, G5, C6
  const baseTime = ac.currentTime
  notes.forEach((freq, i) => {
    const t0 = baseTime + i * 0.08
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(0.32, t0 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45)
    osc.connect(gain).connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + 0.5)
  })
}

/** Whoosh/pop: high-pass-filtered noise burst — fires alongside confetti
 * physics so the burst feels physical. */
export function playConfettiPop() {
  const ac = ensureContext()
  const now = ac.currentTime
  const dur = 0.25

  // Noise burst
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1)
  const src = ac.createBufferSource()
  src.buffer = buf

  const filter = ac.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.setValueAtTime(2000, now)
  filter.frequency.exponentialRampToValueAtTime(800, now + dur)

  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.42, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

  src.connect(filter).connect(gain).connect(ac.destination)
  src.start(now)
  src.stop(now + dur)
}
