export default function AmbientBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-abyss" aria-hidden="true">
      {/* Sutil retícula romboidal inspirada en los continentes de Treidad */}
      <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="treidad-grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <polygon
              points="32,4 60,32 32,60 4,32"
              fill="none"
              stroke="#D4A843"
              strokeWidth="0.6"
              strokeOpacity="0.06"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#treidad-grid)" />
      </svg>

      <div
        className="ambient-blob ambient-drift"
        style={{
          width: '44rem',
          height: '44rem',
          background: '#8FA8C8',
          top: '-12rem',
          left: '-8rem',
          opacity: 0.06,
        }}
      />
      <div
        className="ambient-blob ambient-drift-slow"
        style={{
          width: '40rem',
          height: '40rem',
          background: '#5CC97B',
          bottom: '-14rem',
          right: '-10rem',
          opacity: 0.05,
        }}
      />
      <div
        className="ambient-blob ambient-drift-reverse"
        style={{
          width: '30rem',
          height: '30rem',
          background: '#E09F3E',
          top: '38%',
          left: '48%',
          opacity: 0.04,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-abyss/40 to-abyss" />
    </div>
  )
}
