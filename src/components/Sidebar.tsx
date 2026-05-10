import { HandOpenIcon, BurgerIcon } from '../game/icons'

export type Tool = 'hand' | 'burger'

// 8 colors stepping around the wheel — primary + secondary contiguous.
// Each completed lap of a bar advances to the next color and starts refilling.
const WHEEL_COLORS = [
  '#ff3b3b', // red
  '#ff8c1a', // orange
  '#ffd700', // yellow
  '#52d651', // green
  '#3acbb8', // teal
  '#3b6dff', // blue
  '#7d3bff', // purple
  '#ff3bd5', // magenta
]

function colorForLap(lap: number): string {
  return WHEEL_COLORS[lap % WHEEL_COLORS.length]
}

interface SidebarProps {
  tool: Tool
  onSelectTool: (t: Tool) => void
  fed: number
  giggles: number
  fedFill: number      // 0..1 — current lap progress
  giggleFill: number   // 0..1
  fedLap: number       // 0,1,2,... — completed laps
  giggleLap: number
  burgerHint: boolean
  /** When true the sidebar lays out as a horizontal strip (used when the
   * viewport is portrait and the stage sits on top). */
  portrait?: boolean
}

export function Sidebar({
  tool, onSelectTool, fed, giggles,
  fedFill, giggleFill, fedLap, giggleLap, burgerHint,
  portrait = false,
}: SidebarProps) {
  // Wrappers: in landscape the sidebar is a tall column (slots row stacked
  // above the bars row). In portrait it's a wide strip with slots on the
  // left and bars on the right.
  const asideClass = portrait
    ? 'bg-halftone-pink-deep border-[0.5vmin] border-navy p-[1vmin] flex flex-row gap-[1vmin] w-full flex-1 min-h-0'
    : 'bg-halftone-pink-deep border-[0.5vmin] border-navy p-[1vmin] flex flex-col gap-[1vmin] h-full flex-1 min-w-0'

  // In portrait the slots stack vertically in a narrow left column (centred
  // so they don't stretch to fill the sidebar). Bars take the remaining
  // horizontal space. Fixed slot size (`flex-none` + explicit vmin) replaces
  // `flex-1 aspect-square` — otherwise one slot would grab the whole column
  // height and push the other one out of view.
  const slotsClass = portrait
    ? 'flex flex-col gap-[1vmin] flex-none justify-center'
    : 'flex flex-row gap-[1vmin] flex-none'

  const barsClass = portrait
    ? 'flex flex-row gap-[1.4vmin] flex-1 min-w-0 h-full'
    : 'flex flex-row gap-[1vmin] flex-1 min-h-0'

  return (
    <aside className={asideClass}>
      <div className={slotsClass}>
        <Slot
          portrait={portrait}
          active={tool === 'hand'}
          onClick={() => onSelectTool('hand')}
        >
          <HandOpenIcon className="w-[65%] h-[65%]" />
        </Slot>
        <Slot
          portrait={portrait}
          active={tool === 'burger'}
          pulse={burgerHint}
          onClick={() => onSelectTool('burger')}
        >
          <BurgerIcon className="w-[65%] h-[65%]" />
        </Slot>
      </div>

      {/* GGL on the left, FED on the right (per spec) */}
      <div className={barsClass}>
        <Bar
          label="GGL"
          fill={giggleFill}
          total={giggles}
          fillColor={colorForLap(giggleLap)}
        />
        <Bar
          label="FED"
          fill={fedFill}
          total={fed}
          fillColor={colorForLap(fedLap)}
        />
      </div>
    </aside>
  )
}

function Slot({
  active, pulse, onClick, children, portrait,
}: {
  active?: boolean
  pulse?: boolean
  onClick?: () => void
  children: React.ReactNode
  portrait?: boolean
}) {
  // Sizing strategy differs per orientation:
  //   - landscape: `flex-1 aspect-square` lets the slot grow to share the
  //     slots-row width equally (2 circles side by side, full width)
  //   - portrait : fixed `18vmin` square per slot — chunky enough to read at
  //     touch sizes; bars on the right shrink to share the remaining strip
  //     width, putting the icons in the foreground of the sidebar.
  const sizeClasses = portrait
    ? 'w-[18vmin] h-[18vmin] flex-none'
    : 'flex-1 aspect-square'
  return (
    <button
      onClick={onClick}
      className={[
        // Thin navy outline always present (selected and unselected). The
        // active state is communicated purely by the turquoise background —
        // the border stays put so nothing "jumps" when switching tools.
        sizeClasses,
        'rounded-full bg-cream border-[0.3vmin] border-navy',
        'flex items-center justify-center',
        'transition-transform duration-75 hover:scale-105 hover:bg-turquoise',
        active ? '!bg-turquoise' : '',
        pulse ? 'slot-pulse' : '',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

// Number of quartermark ticks rendered on the track. 3 ticks divides the
// track into 4 equal sections — gives the empty navy area visual rhythm
// without cluttering it.
const TICK_COUNT = 3

function Bar({
  label, fill, total, fillColor,
}: {
  label: string
  fill: number
  total: number
  fillColor: string
}) {
  return (
    <div className="flex-1 flex flex-col items-center gap-[0.4vmin] min-h-0">
      {/* Counter takes the spotlight — biggest text in the sidebar so the
          actual gameplay state (number of clicks) is what the eye lands on. */}
      <div className="font-mono font-black text-[3.4vmin] leading-none text-cream [text-shadow:0.2vmin_0.2vmin_0_var(--color-navy)]">
        {total}
      </div>
      <div className="font-mono font-black text-[1.2vmin] tracking-widest text-cream [text-shadow:0.12vmin_0.12vmin_0_var(--color-navy)]">
        {label}
      </div>
      {/* Track at ~85 % width — chunky enough to read at a glance while still
          leaving breathing room around it. No border (sidebar's outer border
          is the only frame); the navy fill alone gives it shape. */}
      <div className="flex-1 w-[85%] bg-navy relative overflow-hidden min-h-0">
        {/* Quartermark tick marks — 1-px navy/cream lines at 25/50/75 %
            so the empty region has reading rhythm instead of feeling hollow. */}
        {Array.from({ length: TICK_COUNT }).map((_, i) => (
          <div
            key={i}
            className="absolute left-0 right-0 bg-cream/30"
            style={{
              bottom: `${((i + 1) / (TICK_COUNT + 1)) * 100}%`,
              height: '0.2vmin',
            }}
          />
        ))}
        <div
          className="absolute left-0 right-0 bottom-0 transition-[height,background-color] duration-200 ease-out"
          style={{
            height: `${Math.min(100, fill * 100)}%`,
            backgroundColor: fillColor,
            backgroundImage:
              'repeating-linear-gradient(45deg, transparent 0 4px, rgba(255,255,255,0.2) 4px 8px)',
          }}
        />
      </div>
    </div>
  )
}
