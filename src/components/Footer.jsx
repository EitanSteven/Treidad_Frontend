import { Link } from 'react-router-dom'
import ArtNouveauDivider from './ArtNouveauDivider'
import TreidadLogo from './svg/TreidadLogo'
import { useAuth } from '../lib/authContext'

export default function Footer() {
  const { isAuthenticated } = useAuth()

  return (
    <footer className="border-t border-border/50 mt-auto">
      <ArtNouveauDivider />
      <div className="px-6 py-8 text-center">
        <div className="flex items-center justify-center gap-2.5 mb-2.5">
          <TreidadLogo size={18} />
          <span
            className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Compendio de Treidad
          </span>
        </div>
        <p className="text-xs text-text-dim" style={{ fontFamily: 'var(--font-mono)' }}>
          Wior · Aher · Whar — Archivos del Bosque de las Deidades
        </p>
        <div className="mt-3">
          <Link
            to="/login"
            className="text-xs uppercase tracking-[0.14em] text-text-muted hover:text-gold transition-colors focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
          >
            {isAuthenticated ? 'Panel de escritor' : 'Acceso escritor'}
          </Link>
        </div>
      </div>
    </footer>
  )
}
