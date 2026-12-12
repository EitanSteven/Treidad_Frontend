import { Globe, Map as MapIcon } from 'lucide-react'

export default function MapSkeletonLoader({
  mode = '3d',
  showBackground = true,
  label = 'Cargando cartografía de Treidad...',
  className = 'h-[420px] sm:h-[470px] w-full',
}) {
  const is2D = mode === '2d'

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`relative flex flex-col items-center justify-center overflow-hidden ${
        showBackground
          ? 'border border-gold/25 bg-deep/75 hex-clip'
          : 'bg-transparent'
      } ${className}`}
    >
      {/* Subtle shimmer backdrop when framed */}
      {showBackground && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse bg-[radial-gradient(circle_at_50%_45%,rgba(79,227,212,0.09),rgba(212,168,67,0.04)_48%,transparent_72%)]"
        />
      )}

      {/* Center geometric wireframe skeleton */}
      <div className="relative flex flex-col items-center gap-4 px-6 text-center">
        {is2D ? (
          <div className="relative flex h-40 w-60 items-center justify-center border border-gold/30 bg-surface/35 animate-pulse hex-clip">
            <div className="absolute inset-3 border border-dashed border-cyan/25" />
            <div className="flex flex-col items-center gap-2 text-gold/75">
              <MapIcon size={28} strokeWidth={1.6} aria-hidden="true" />
              <span className="h-2 w-24 rounded-full bg-gold/25" />
            </div>
          </div>
        ) : (
          <div className="relative flex h-44 w-44 items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-cyan/25 animate-ping [animation-duration:2.6s]" />
            <div className="absolute inset-2 rounded-full border border-dashed border-gold/35 animate-spin [animation-duration:18s]" />
            <div className="flex h-36 w-36 items-center justify-center rounded-full border border-gold/30 bg-surface/35 shadow-[0_0_40px_rgba(79,227,212,0.12)] animate-pulse">
              <Globe size={34} strokeWidth={1.5} className="text-cyan/75" aria-hidden="true" />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.14em] text-gold-light/90">{label}</p>
          <div className="mx-auto h-1.5 w-36 overflow-hidden rounded-full bg-border/80">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-cyan/60 via-gold/80 to-cyan/60" />
          </div>
        </div>
      </div>
    </div>
  )
}
