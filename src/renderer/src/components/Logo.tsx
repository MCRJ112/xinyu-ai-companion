import { useId } from 'react'
import { cn } from '../lib/utils'

interface LogoMarkProps {
  size?: number
  className?: string
  muted?: boolean
}

export function LogoMark({ size = 34, className, muted = false }: LogoMarkProps) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={cn('logo-mark', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="5" y1="2" x2="43" y2="47" gradientUnits="userSpaceOnUse">
          <stop stopColor={muted ? '#5B7067' : '#375F53'} />
          <stop offset="1" stopColor={muted ? '#3D5048' : '#1F4037'} />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="15" fill={`url(#${id}-bg)`} />
      <circle cx="32.5" cy="16.5" r="7.2" fill="#F4E8D5" />
      <circle cx="35.6" cy="14.2" r="6.1" fill={muted ? '#4B6058' : '#2E5448'} opacity="0.55" />
      <path
        d="M8.5 30.2c3.9 0 3.9 2.7 7.8 2.7s3.9-2.7 7.8-2.7 3.9 2.7 7.8 2.7 3.9-2.7 7.6-2.7"
        stroke="#F4E8D5"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M9.5 36.1c3.4 0 3.4 2.2 6.8 2.2s3.4-2.2 6.8-2.2 3.4 2.2 6.8 2.2 3.4-2.2 6.6-2.2"
        stroke="#F4E8D5"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity="0.45"
      />
      <circle cx="16" cy="16" r="1.5" fill="#D9A17D" />
    </svg>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand">
      <LogoMark size={compact ? 26 : 34} />
      <div className="brand-copy">
        <span className="brand-name">心屿</span>
        {!compact && <span className="brand-sub">让心，有一座岛</span>}
      </div>
    </div>
  )
}
