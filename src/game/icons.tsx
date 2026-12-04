import { FEATHER_SVG, SEED_SVG } from './iconData'

const src = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`

export function FeatherIcon({ className }: { className?: string }) {
  return <img src={src(FEATHER_SVG)} alt="" draggable={false} className={className} />
}
export function SeedIcon({ className }: { className?: string }) {
  return <img src={src(SEED_SVG)} alt="" draggable={false} className={className} />
}
