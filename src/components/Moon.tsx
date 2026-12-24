/** The moon's disc as lit at a given elongation. South of the equator it appears mirrored. */
export function Moon({ elongation, south, size }: { elongation: number; south: boolean; size: number }) {
  const waxing = elongation < 180
  const terminator = Math.abs(Math.cos((elongation * Math.PI) / 180)) * 10
  const crescent = Math.cos((elongation * Math.PI) / 180) > 0
  return (
    <svg className="block flex-none" width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true">
      <circle r={10} className="fill-moon-shade stroke-[#59618a]" strokeWidth={0.6} />
      <path
        className="fill-moon-lit"
        d={`M0 -10A10 10 0 0 1 0 10A${terminator.toFixed(2)} 10 0 0 ${crescent ? 0 : 1} 0 -10Z`}
        transform={waxing === south ? 'scale(-1 1)' : undefined}
      />
    </svg>
  )
}
