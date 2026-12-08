export default function MagicPlaceholder({ color = '#4FE3D4', size = 120 }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="mp-g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#D4A843" stopOpacity="0.4" />
        </linearGradient>
        <radialGradient id="mp-r" cx="50%" cy="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon points="60,8 108,32 108,88 60,112 12,88 12,32" stroke={color} strokeWidth="1.5" strokeOpacity="0.3" fill="none" />
      <circle cx="60" cy="60" r="30" fill="url(#mp-r)" />
      <polygon points="60,30 72,48 72,72 60,90 48,72 48,48" stroke="url(#mp-g)" strokeWidth="1.5" fill="none" opacity="0.6" />
      <polygon points="60,40 66,52 66,68 60,80 54,68 54,52" stroke={color} strokeWidth="1" fill="none" opacity="0.4" />
      <circle cx="60" cy="60" r="8" fill="url(#mp-g)" opacity="0.5" />
      <circle cx="60" cy="60" r="3" fill={color} opacity="0.8" />
      <line x1="60" y1="30" x2="60" y2="18" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <line x1="72" y1="48" x2="82" y2="40" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <line x1="72" y1="72" x2="82" y2="80" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <line x1="60" y1="90" x2="60" y2="102" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <line x1="48" y1="72" x2="38" y2="80" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <line x1="48" y1="48" x2="38" y2="40" stroke={color} strokeWidth="1" strokeOpacity="0.3" />
      <circle cx="60" cy="18" r="2" fill={color} opacity="0.5" />
      <circle cx="82" cy="40" r="2" fill={color} opacity="0.5" />
      <circle cx="82" cy="80" r="2" fill={color} opacity="0.5" />
      <circle cx="60" cy="102" r="2" fill={color} opacity="0.5" />
      <circle cx="38" cy="80" r="2" fill={color} opacity="0.5" />
      <circle cx="38" cy="40" r="2" fill={color} opacity="0.5" />
    </svg>
  )
}
