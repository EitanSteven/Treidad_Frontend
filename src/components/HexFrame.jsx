import { useId } from 'react'

export default function HexFrame({ color = '#D4A843', Icon, size = 96 }) {
  const id = `hf-${useId().replace(/:/g, '')}`

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.9" />
            <stop offset="100%" stopColor="#080C14" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D4A843" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#F0D78C" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#D4A843" stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <polygon
          points="50,3 93,26 93,74 50,97 7,74 7,26"
          fill={`url(#${id})`}
          stroke={`url(#${id}-gold)`}
          strokeWidth="1.8"
        />
        <polygon
          points="50,10 86,29 86,71 50,90 14,71 14,29"
          fill="none"
          stroke={color}
          strokeOpacity="0.2"
          strokeWidth="0.8"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {Icon && <Icon size={size * 0.3} color={color} strokeWidth={1.6} />}
      </div>
    </div>
  )
}
