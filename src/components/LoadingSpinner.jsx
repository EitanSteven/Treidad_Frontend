import TreidadLogo from './svg/TreidadLogo'

export default function LoadingSpinner({
  text = 'Canalizando fragmentos...',
  wakingUp = false,
  countdown = 0,
  attempt = 1,
  maxAttempts = 3,
  onRetry,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-28 px-4 gap-5 text-center"
    >
      <TreidadLogo size={112} variant="loader" />
      <p
        className="text-sm text-text-muted tracking-widest uppercase"
        style={{ fontFamily: 'var(--font-rajdhani)' }}
      >
        {wakingUp ? 'Despertando el Servidor' : text}
      </p>
      {wakingUp && (
        <div className="space-y-3">
          <p className="text-xs text-text-secondary" style={{ fontFamily: 'var(--font-mono)' }}>
            {countdown > 0
              ? `Siguiente intento (${attempt + 1}/${maxAttempts}) en ${countdown}s`
              : `Conectando... · Intento ${attempt} de ${maxAttempts}`}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="border border-gold/40 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-gold hover:bg-gold hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
            >
              Reintentar ahora
            </button>
          )}
        </div>
      )}
    </div>
  )
}
