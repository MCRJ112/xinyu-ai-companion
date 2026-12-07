import { MOOD_COLORS } from '../lib/utils'

const MOUTHS: Record<number, string> = {
  1: 'M10.5 23 Q16 16.5 21.5 23',
  2: 'M11 22.2 Q16 18.8 21 22.2',
  3: 'M11.5 21.5 L20.5 21.5',
  4: 'M11 20.5 Q16 24.5 21 20.5',
  5: 'M10.5 19.5 Q16 26 21.5 19.5'
}

export function MoodFace({
  score,
  size = 44,
  selected = false,
  dimmed = false
}: {
  score: number
  size?: number
  selected?: boolean
  dimmed?: boolean
}) {
  const color = MOOD_COLORS[score] ?? MOOD_COLORS[3]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ opacity: dimmed ? 0.42 : 1 }}
    >
      <circle
        cx="16"
        cy="16"
        r="13.2"
        fill={selected ? color : 'transparent'}
        fillOpacity={selected ? 0.12 : 0}
        stroke={color}
        strokeWidth={selected ? 2 : 1.5}
      />
      <circle cx="11.4" cy="13" r="1.25" fill={color} />
      <circle cx="20.6" cy="13" r="1.25" fill={color} />
      <path
        d={MOUTHS[score] ?? MOUTHS[3]}
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function MoodDots({ score, count = 5 }: { score: number; count?: number }) {
  return (
    <span className="mood-dots" aria-label={`心情 ${score} 分`}>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className="mood-dot"
          style={{ background: index < score ? MOOD_COLORS[score] : undefined }}
        />
      ))}
    </span>
  )
}
