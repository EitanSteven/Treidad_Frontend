import { useId } from 'react'

export default function ArtNouveauDivider({ color = '#D4A843' }) {
  const gradId = `div-g-${useId().replace(/:/g, '')}`

  return (
    <div className="relative w-full py-4" aria-hidden="true">
      <svg viewBox="0 0 800 24" className="w-full h-6" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color} stopOpacity="0" />
            <stop offset="20%" stopColor={color} stopOpacity="0.6" />
            <stop offset="50%" stopColor={color} stopOpacity="0.9" />
            <stop offset="80%" stopColor={color} stopOpacity="0.6" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1="12" x2="800" y2="12" stroke={`url(#${gradId})`} strokeWidth="1" />
        <polygon points="388,4 400,12 412,4" fill={color} opacity="0.5" />
        <polygon points="388,20 400,12 412,20" fill={color} opacity="0.5" />
        <circle cx="400" cy="12" r="3" fill={color} opacity="0.7" />
        <circle cx="370" cy="12" r="1.5" fill={color} opacity="0.3" />
        <circle cx="430" cy="12" r="1.5" fill={color} opacity="0.3" />
        <line x1="340" y1="8" x2="370" y2="12" stroke={color} strokeWidth="0.5" opacity="0.3" />
        <line x1="430" y1="12" x2="460" y2="8" stroke={color} strokeWidth="0.5" opacity="0.3" />
      </svg>
    </div>
  )
}
