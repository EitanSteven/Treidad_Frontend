import TreidadLogo from './svg/TreidadLogo'

export default function LoadingSpinner({ text = 'Canalizando fragmentos...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-32 gap-4"
    >
      <div className="treidad-pulse">
        <TreidadLogo size={52} />
      </div>
      <p
        className="text-sm text-text-muted tracking-widest uppercase"
        style={{ fontFamily: 'var(--font-rajdhani)' }}
      >
        {text}
      </p>
    </div>
  )
}
