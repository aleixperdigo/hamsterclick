// React-only module so Fast Refresh works cleanly. Pixel data + data-URIs
// live in iconData.ts to keep this file's exports homogeneous (only
// components).
import { HAND_OPEN_RECTS, HAND_CLOSED_RECTS, BURGER_RECTS, type Rect } from './iconData'

function PixelSvg({ rects, className }: { rects: Rect[]; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" shapeRendering="crispEdges" className={className}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.c} />
      ))}
    </svg>
  )
}

export function HandOpenIcon(props: { className?: string }) {
  return <PixelSvg rects={HAND_OPEN_RECTS} {...props} />
}
export function HandClosedIcon(props: { className?: string }) {
  return <PixelSvg rects={HAND_CLOSED_RECTS} {...props} />
}
export function BurgerIcon(props: { className?: string }) {
  return <PixelSvg rects={BURGER_RECTS} {...props} />
}
