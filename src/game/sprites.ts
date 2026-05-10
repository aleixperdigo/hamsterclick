// All hamster animations are sprite-sheets: 60 frames horizontal strip @ 12fps (5s loops)
export type SpriteName =
  | 'normal1' | 'normal2'
  | 'hungry' | 'boring'
  | 'eating' | 'laughing'
  | 'angry'
  | 'dance1' | 'dance2'
  | 'start_dance1' | 'end_dance1'
  | 'start_dance2' | 'end_dance2'

export interface SpriteDef {
  url: string
  frames: number
  fps: number
  // Optional sub-range to loop while user keeps triggering the action.
  // For "eating": play 0..loop.start as intro, loop start..end while clicking,
  // then play end..frames as outro when clicks stop.
  loop?: { start: number; end: number }
  // Audio extracted from the source video. Plays in sync with the sprite —
  // when the sprite loops back to `loop.start`, audio.currentTime is rewound
  // to the matching time so it stays aligned.
  sound?: string
}

// All asset URLs are prefixed with Vite's BASE_URL so they resolve correctly
// both in local dev (`/`) and on GitHub Pages (`/{repo-name}/`).
const B = import.meta.env.BASE_URL

export const SPRITES: Record<SpriteName, SpriteDef> = {
  normal1:  { url: `${B}sprites/normal1.jpg`,  frames: 60, fps: 12 },
  normal2:  { url: `${B}sprites/normal2.jpg`,  frames: 60, fps: 12 },
  hungry:   { url: `${B}sprites/hungry.jpg`,   frames: 60, fps: 12, sound: `${B}sounds/hungry.mp3` },
  boring:   { url: `${B}sprites/boring.jpg`,   frames: 60, fps: 12, sound: `${B}sounds/boring.mp3` },
  eating:   { url: `${B}sprites/eating.jpg`,   frames: 60, fps: 12, loop: { start: 23, end: 50 }, sound: `${B}sounds/eating.mp3` },
  laughing: { url: `${B}sprites/laughing.jpg`, frames: 60, fps: 12, loop: { start: 20, end: 50 }, sound: `${B}sounds/laughing.mp3` },
  angry:    { url: `${B}sprites/angry.jpg`,    frames: 60, fps: 12, sound: `${B}sounds/angry.mp3` },
  // Dance celebrations — silent (no `sound` field):
  //   - intro/outro (37 frames) at 52 fps → ~0.71 s each
  //   - main dance at 21 fps → dance1: 96/21 ≈ 4.57 s; dance2: 57/21 ≈ 2.71 s
  dance1:        { url: `${B}sprites/dance1.jpg`,        frames: 96, fps: 21 },
  dance2:        { url: `${B}sprites/dance2.jpg`,        frames: 57, fps: 21 },
  start_dance1:  { url: `${B}sprites/start_dance1.jpg`,  frames: 37, fps: 52 },
  end_dance1:    { url: `${B}sprites/end_dance1.jpg`,    frames: 37, fps: 52 },
  start_dance2:  { url: `${B}sprites/start_dance2.jpg`,  frames: 37, fps: 52 },
  end_dance2:    { url: `${B}sprites/end_dance2.jpg`,    frames: 37, fps: 52 },
}
