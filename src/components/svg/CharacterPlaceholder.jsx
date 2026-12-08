export default function CharacterPlaceholder({ color = '#9B6BFF', size = 120 }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cp-g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.8" />
          <stop offset="100%" stopColor={color} stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <polygon points="60,8 108,32 108,88 60,112 12,88 12,32" stroke={color} strokeWidth="1.5" strokeOpacity="0.3" fill="none" />
      <circle cx="60" cy="38" r="12" fill="url(#cp-g)" opacity="0.4" />
      <path d="M42 56 L60 48 L78 56 L78 82 L42 82 Z" fill="url(#cp-g)" opacity="0.25" />
      <line x1="60" y1="48" x2="60" y2="95" stroke={color} strokeWidth="1.5" strokeOpacity="0.3" />
      <line x1="42" y1="65" x2="78" y2="65" stroke={color} strokeWidth="1.2" strokeOpacity="0.25" />
      <line x1="60" y1="95" x2="45" y2="108" stroke={color} strokeWidth="1.5" strokeOpacity="0.3" />
      <line x1="60" y1="95" x2="75" y2="108" stroke={color} strokeWidth="1.5" strokeOpacity="0.3" />
      <path d="M82 40 L92 20" stroke={color} strokeWidth="2" strokeOpacity="0.5" strokeLinecap="round" />
      <polygon points="92,18 96,24 88,24" fill={color} opacity="0.6" />
      <circle cx="56" cy="36" r="1.5" fill={color} opacity="0.5" />
      <circle cx="64" cy="36" r="1.5" fill={color} opacity="0.5" />
    </svg>
  )
}
