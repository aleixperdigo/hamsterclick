import { FeatherIcon, SeedIcon } from '../game/icons'
import type { Res } from './Stage'

export type Tool = 'tickle' | 'feed'
export const RES_STEPS: { id: Res; label: string }[] = [
  { id: 'hd', label: 'HD' },
  { id: '16', label: '16b' },
]

// Controls laid over the shell photo: two buttons and, in the hole between
// them, a rotary resolution dial. The button the hamster asks for wiggles.
export function Dock({ tool, onPress, wants, res, onRes }: {
  tool: Tool
  /** Pressing a button selects its tool AND does it once. */
  onPress: (t: Tool, from: DOMRect) => void
  wants: Tool | null
  res: Res
  onRes: (r: Res) => void
}) {
  const idx = RES_STEPS.findIndex(s => s.id === res)
  const next = RES_STEPS[(idx + 1) % RES_STEPS.length]
  return (
    <nav className="controls" aria-label="Controls">
      <ToolButton id="tickle" label="Tickle (1)" icon={<FeatherIcon className="tool-icon" />}
        active={tool === 'tickle'} wanted={wants === 'tickle'} onSelect={onPress} />
      <div className="dial" role="radiogroup" aria-label="Screen resolution (3)" style={{ '--i': idx } as React.CSSProperties}>
        <button type="button" className="dial-cap" title="Resolution (3)"
          aria-label={`Switch to ${next.id === 'hd' ? 'HD' : next.id + '-bit'}`} onClick={() => onRes(next.id)} />
        {RES_STEPS.map((s, i) => (
          <button key={s.id} type="button" role="radio" aria-checked={i === idx}
            aria-label={s.id === 'hd' ? 'HD' : `${s.id}-bit`}
            className={`dial-stop ${i === idx ? 'on' : ''}`} style={{ '--t': i } as React.CSSProperties}
            onClick={() => onRes(s.id)}>
            <span className="dial-tick" /><span className="dial-label">{s.label}</span>
          </button>
        ))}
      </div>
      <ToolButton id="feed" label="Feed (2)" icon={<SeedIcon className="tool-icon" />}
        active={tool === 'feed'} wanted={wants === 'feed'} onSelect={onPress} />
    </nav>
  )
}

function ToolButton({ id, label, icon, active, wanted, onSelect }: {
  id: Tool; label: string; icon: React.ReactNode
  active: boolean; wanted: boolean; onSelect: (t: Tool, from: DOMRect) => void
}) {
  return (
    <button type="button" aria-pressed={active} aria-label={label} title={label} onPointerDown={e => onSelect(id, e.currentTarget.getBoundingClientRect())}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(id, e.currentTarget.getBoundingClientRect()) } }}
      className={`tool-btn tool--${id} ${active ? 'is-active' : ''} ${wanted ? 'is-wanted' : ''}`}>
      {icon}
    </button>
  )
}

// Counters drawn on the LCD itself, bottom corners.
export function Hud({ giggles, fed, target }: { giggles: number; fed: number; target: number }) {
  return (
    <div className="hud">
      <Meter id="tickle" label="Giggles" count={giggles} target={target} />
      <Meter id="feed" label="Seeds" count={fed} target={target} />
    </div>
  )
}

function Meter({ id, label, count, target }: { id: Tool; label: string; count: number; target: number }) {
  const parties = Math.floor(count / target)
  return (
    <div className={`hud-meter hud-meter--${id}`} title={`${target - (count % target)} to the next party`}>
      <span className="hud-row">
        <span className="hud-label">{label}<span className="hud-chev" aria-hidden>{'>>>'}</span><span className="hud-spark" aria-hidden>✦</span></span>
        {parties > 0 && <span className="hud-parties">x{parties}</span>}
      </span>
      <span className="hud-bar">
        <span className="meter" aria-hidden>
          <span className="meter-fill" style={{ width: `${((count % target) / target) * 100}%` }} />
        </span>
        <span className="hud-count">{count}</span>
      </span>
    </div>
  )
}
