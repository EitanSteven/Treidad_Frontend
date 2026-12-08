import { useId } from 'react'

export default function TreidadLogo({ size = 32, variant = 'static', className = '' }) {
  const safeId = useId().replace(/:/g, '')
  const maskId = `whar-cut-${safeId}`
  const clipId = `aher-clip-${safeId}`
  const wipeId = `wipe-mask-${safeId}`

  const isLoader = variant === 'loader'
  const isIdle = variant === 'idle'

  const continents = (
    <>
      {isIdle && (
        <>
          <polygon className="rw" points="66,15 84,33 66,51 48,33" stroke="#BAE6FD" fill="none" />
          <polygon className="ra" points="39,42 57,60 39,78 21,60" stroke="#FCD34D" fill="none" />
          <polygon className="rh" points="66,69 84,87 66,105 48,87" stroke="#4FE3D4" fill="none" />
        </>
      )}

      {/* Wior (Norte) */}
      <g className="part-wior">
        <path d="M66 9 L90 33 Q71.5 36.5 66 57 L42 33 Z" fill="#8FA8C8" />
      </g>

      {/* Aher (Oeste) */}
      <g className="part-aher">
        <g clipPath={`url(#${clipId})`}>
          <path
            d="M39 38.3 L17.3 60 L39 81.7 L60.7 60 L43.25 42.55 L25.8 60 L39 73.2 L52.2 60 L43.25 51.05 L34.3 60 L39 64.7 L43.7 60"
            stroke="#E09F3E"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="miter"
          />
        </g>
      </g>

      {/* Whar (Sur) + islita superior */}
      <g className="part-whar">
        <polygon
          points="66,63 90,87 66,111 42,87"
          fill="#5CC97B"
          mask={`url(#${maskId})`}
        />
        <g className="part-island">
          <polygon points="66,63 72,69 66,88 60,69" fill="#5CC97B" />
        </g>
      </g>

      {isIdle && (
        <>
          <path
            className="sw1"
            d="M66 13 L67.6 17.4 L72 19 L67.6 20.6 L66 25 L64.4 20.6 L60 19 L64.4 17.4 Z"
            fill="#BAE6FD"
          />
          <path
            className="sw2"
            d="M76 20 L77 23 L80 24 L77 25 L76 28 L75 25 L72 24 L75 23 Z"
            fill="#8FA8C8"
          />
          <path
            className="sa1"
            d="M22 49 L23.8 53.2 L28 55 L23.8 56.8 L22 61 L20.2 56.8 L16 55 L20.2 53.2 Z"
            fill="#FCD34D"
          />
          <path
            className="sa2"
            d="M24 63 L25 66 L28 67 L25 68 L24 71 L23 68 L20 67 L23 66 Z"
            fill="#E09F3E"
          />
          <path
            className="sh1"
            d="M78 89 L79.6 93.4 L84 95 L79.6 96.6 L78 101 L76.4 96.6 L72 95 L76.4 93.4 Z"
            fill="#4FE3D4"
          />
          <path
            className="sh2"
            d="M60 97 L61 100 L64 101 L61 102 L60 105 L59 102 L56 101 L59 100 Z"
            fill="#5CC97B"
          />
        </>
      )}
    </>
  )

  const svg = (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${isLoader ? 'treidad-loader overflow-visible' : ''} ${
        isIdle ? 'treidad-idle overflow-visible' : ''
      } ${!isIdle ? className : ''}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="120" height="120" fill="white" />
          <polygon points="66,60 75.2,69 66,92 56.8,69" fill="black" />
        </mask>
        <clipPath id={clipId}>
          <polygon points="39,36 63,60 39,84 15,60" />
        </clipPath>
        {isLoader && (
          <mask id={wipeId}>
            <rect x="-40" y="-40" width="200" height="200" fill="white" />
            <circle className="wipe-circle" cx="118" cy="60" r="150" fill="black" />
          </mask>
        )}
      </defs>

      {isLoader ? <g mask={`url(#${wipeId})`}>{continents}</g> : continents}
    </svg>
  )

  if (!isIdle) return svg

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {/* Rayo solar ocular oblicuo difuminado detrás del emblema */}
      <svg
        viewBox="-140 -95 280 190"
        className="treidad-ocular-ray pointer-events-none absolute w-[340px] h-[220px]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`ray-o-${safeId}`} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#D4A843" stopOpacity="0" />
            <stop offset="22%" stopColor="#D4A843" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#FFF3C4" stopOpacity="0.82" />
            <stop offset="78%" stopColor="#D4A843" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#D4A843" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`core-o-${safeId}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF3C4" stopOpacity="0.58" />
            <stop offset="45%" stopColor="#D4A843" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#D4A843" stopOpacity="0" />
          </radialGradient>
          <filter id={`blur-soft-${safeId}`} x="-35%" y="-60%" width="170%" height="220%">
            <feGaussianBlur stdDeviation="6.5" />
          </filter>
          <filter id={`blur-core-${safeId}`} x="-25%" y="-40%" width="150%" height="180%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        </defs>
        <ellipse
          cx="0"
          cy="0"
          rx="76"
          ry="52"
          fill={`url(#core-o-${safeId})`}
          filter={`url(#blur-soft-${safeId})`}
          className="treidad-ocular-core"
        />
        <g transform="rotate(-14)">
          <polygon
            points="-132,0 0,-16 132,0 0,16"
            fill={`url(#ray-o-${safeId})`}
            filter={`url(#blur-soft-${safeId})`}
            opacity="0.7"
          />
          <polygon
            points="-122,0 0,-5.5 122,0 0,5.5"
            fill={`url(#ray-o-${safeId})`}
            filter={`url(#blur-core-${safeId})`}
          />
        </g>
        <polygon
          points="-108,0 0,-3 108,0 0,3"
          fill={`url(#ray-o-${safeId})`}
          filter={`url(#blur-core-${safeId})`}
          opacity="0.45"
        />
      </svg>

      <div className="treidad-hero-float relative">{svg}</div>
    </div>
  )
}
