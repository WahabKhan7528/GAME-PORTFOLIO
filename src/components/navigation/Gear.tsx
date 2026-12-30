/** The escapement wheel from the tower, 18 teeth, drawn once as a path. */
const teeth = 18
const at = (radius: number, angle: number) => `${(24 + radius * Math.cos(angle)).toFixed(2)} ${(24 + radius * Math.sin(angle)).toFixed(2)}`
const step = (Math.PI * 2) / teeth
const rim = Array.from({ length: teeth }, (_, i) => {
  const a = i * step
  return `L${at(13.4, a)}L${at(17, a + step * 0.42)}L${at(17, a + step * 0.56)}L${at(13.4, a + step * 0.62)}`
}).join('')
const path = `M${at(13.4, 0)}${rim}ZM24 13.6a10.4 10.4 0 1 0 0 20.8 10.4 10.4 0 0 0 0-20.8`
const spokes = Array.from({ length: 6 }, (_, i) => `M${at(4, (i * Math.PI) / 3)}L${at(11, (i * Math.PI) / 3)}`).join('')

/** Two copies, one behind the other, give the wheel its thickness when the menu tilts. */
export function Gear({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" data-gear>
        <path d={path} fillRule="evenodd" fill="currentColor" />
        <path d={spokes} stroke="currentColor" strokeWidth="2.6" />
        <circle cx="24" cy="24" r="4.4" fill="currentColor" />
        <circle cx="24" cy="24" r="1.7" fill="var(--piece)" />
    </svg>
  )
}
