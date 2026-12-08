export default function KingdomPlaceholder({ color = '#E8B24D', size = 120 }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="kp-g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.9" />
          <stop offset="100%" stopColor={color} stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <polygon points="60,8 108,32 108,88 60,112 12,88 12,32" stroke={color} strokeWidth="1.5" strokeOpacity="0.4" fill="none" />
      <polygon points="60,20 96,40 96,80 60,100 24,80 24,40" stroke={color} strokeWidth="0.8" strokeOpacity="0.2" fill="none" />
      <rect x="48" y="35" width="24" height="38" rx="2" fill="url(#kp-g)" opacity="0.3" />
      <rect x="52" y="30" width="16" height="8" rx="1" fill={color} opacity="0.4" />
      <polygon points="60,22 66,30 54,30" fill={color} opacity="0.5" />
      <rect x="50" y="60" width="8" height="13" rx="1" fill={color} opacity="0.6" />
      <rect x="62" y="48" width="6" height="6" rx="1" fill={color} opacity="0.3" />
      <rect x="52" y="48" width="6" height="6" rx="1" fill={color} opacity="0.3" />
      <line x1="12" y1="88" x2="108" y2="88" stroke={color} strokeWidth="1" strokeOpacity="0.2" />
      <circle cx="60" cy="22" r="2" fill={color} opacity="0.7" />
    </svg>
  )
}
