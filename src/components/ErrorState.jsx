export default function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-32 px-4 gap-4 text-center">
      <p className="text-sm text-text-secondary">Error: {error}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-gold hover:bg-gold hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
        >
          Reintentar
        </button>
      )}
    </div>
  )
}
