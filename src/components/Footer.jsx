import ArtNouveauDivider from './ArtNouveauDivider'
import TreidadLogo from './svg/TreidadLogo'

export default function Footer() {
  return (
    <footer className="border-t border-border/50 mt-auto">
      <ArtNouveauDivider />
      <div className="px-6 py-8 text-center">
        <div className="flex items-center justify-center gap-2.5 mb-2.5">
          <TreidadLogo size={18} />
          <span
            className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted"
            style={{ fontFamily: 'var(--font-rajdhani)' }}
          >
            Compendio de Treidad
          </span>
        </div>
        <p className="text-xs text-text-dim" style={{ fontFamily: 'var(--font-mono)' }}>
          Wior · Aher · Whar — Archivos del Bosque de las Deidades
        </p>
      </div>
    </footer>
  )
}
