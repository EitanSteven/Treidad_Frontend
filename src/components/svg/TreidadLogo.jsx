import { useId } from 'react'

export default function TreidadLogo({ size = 32, className = '' }) {
  const rawId = useId()
  const safeId = rawId.replace(/:/g, '')
  const maskId = `whar-cut-${safeId}`
  const clipId = `aher-clip-${safeId}`

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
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
      </defs>

      {/* Wior (Norte): muesca sutil ovalada en la cara inferior derecha */}
      <path d="M66 9 L90 33 Q71.5 36.5 66 57 L42 33 Z" fill="#8FA8C8" />

      {/* Aher (Oeste): espiral angulosa contenida en su rombo */}
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M39 38.3 L17.3 60 L39 81.7 L60.7 60 L43.25 42.55 L25.8 60 L39 73.2 L52.2 60 L43.25 51.05 L34.3 60 L39 64.7 L43.7 60"
          stroke="#E09F3E"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="miter"
        />
      </g>

      {/* Whar (Sur): rombo recortado por la máscara de su islita */}
      <polygon
        points="66,63 90,87 66,111 42,87"
        fill="#5CC97B"
        mask={`url(#${maskId})`}
      />

      {/* Islita superior de Whar */}
      <polygon points="66,63 72,69 66,88 60,69" fill="#5CC97B" />
    </svg>
  )
}
