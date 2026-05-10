// Background music player. Plays the tracks list sequentially in a loop:
// track 1 → track 2 → track 1 → … forever. Music starts on the first user
// gesture (any click) to satisfy autoplay policies.
//
// Volume is set low so the per-action SFX (munch, fanfare, hamster voice)
// stay clearly on top in the mix.
import { useEffect, useRef, useState } from 'react'

// Prefix with Vite's BASE_URL so the tracks load both in local dev and on
// GitHub Pages (which serves the site under `/{repo-name}/`).
const B = import.meta.env.BASE_URL
const TRACKS = [`${B}music/track1.mp3`, `${B}music/track2.mp3`]

export interface MusicApi {
  muted: boolean
  toggleMute: () => void
}

export function useMusic(volume = 0.18): MusicApi {
  const [muted, setMuted] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const idxRef = useRef(0)
  const startedRef = useRef(false)

  useEffect(() => {
    const audio = new Audio(TRACKS[0])
    audio.preload = 'auto'
    audio.volume = volume
    audio.loop = false
    const onEnded = () => {
      idxRef.current = (idxRef.current + 1) % TRACKS.length
      audio.src = TRACKS[idxRef.current]
      audio.play().catch(() => {})
    }
    audio.addEventListener('ended', onEnded)
    audioRef.current = audio

    const tryStart = () => {
      if (startedRef.current) return
      audio.play().then(() => { startedRef.current = true })
        .catch(() => { /* still blocked; gesture handler below will retry */ })
    }
    tryStart()
    const startOnGesture = () => { tryStart() }
    window.addEventListener('pointerdown', startOnGesture)

    return () => {
      audio.removeEventListener('ended', onEnded)
      window.removeEventListener('pointerdown', startOnGesture)
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [volume])

  // React to mute toggle: set audio.volume directly. Pausing instead would
  // leave the playhead frozen — when the user un-mutes they want the song to
  // continue from where it was, but they'd hear silence pile up.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume
    }
  }, [muted, volume])

  return {
    muted,
    toggleMute: () => setMuted(m => !m),
  }
}
