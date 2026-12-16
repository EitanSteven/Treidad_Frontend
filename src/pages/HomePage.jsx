import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Compass } from 'lucide-react'
import TreidadLogo from '../components/svg/TreidadLogo'
import HexCard from '../components/HexCard'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch } from '../lib/hooks'
import { fetchAllNotes, fetchKingdoms } from '../api/notes'
import { CATEGORIES } from '../lib/mapping'
import { getRecentEntries, MAX_RECENT_ENTRIES } from '../lib/recentEntries'

export default function HomePage() {
  const navigate = useNavigate()
  const [storedRecent, setStoredRecent] = useState(() => getRecentEntries())

  useEffect(() => {
    const syncRecent = () => setStoredRecent(getRecentEntries())
    syncRecent()
    window.addEventListener('storage', syncRecent)
    return () => window.removeEventListener('storage', syncRecent)
  }, [])

  const { data, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } = useFetch(
    async () => {
      const [notes, kingdoms] = await Promise.all([fetchAllNotes(), fetchKingdoms()])
      return { notes, kingdoms }
    }
  )

  const recentEntries = useMemo(() => {
    const rawNotes = (data?.notes || []).filter(
      (n) => n.categoria !== 'test' && n.categoria !== 'map' && n.categoria !== 'map-config'
    )
    const notesById = new Map(rawNotes.map((n) => [String(n.id), n]))
    const coverById = new Map((data?.kingdoms || []).map((k) => [String(k.id), k.cover_image]))

    return storedRecent
      .filter((entry) => rawNotes.length === 0 || notesById.has(String(entry.id)))
      .slice(0, MAX_RECENT_ENTRIES)
      .map((entry) => {
        const fresh = notesById.get(String(entry.id))
        return {
          ...entry,
          ...fresh,
          cover_image:
            fresh?.cover_image || entry.cover_image || coverById.get(String(entry.id)) || null,
        }
      })
  }, [data, storedRecent])

  if (loading) {
    return (
      <LoadingSpinner
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }
  if (error) return <ErrorState error={error} onRetry={retry} />

  const notes = (data?.notes || []).filter(
    (n) => n.categoria !== 'test' && n.categoria !== 'map' && n.categoria !== 'map-config'
  )

  const kingdomNotes = notes.filter((n) => n.categoria === 'reino')
  const characterNotes = notes.filter(
    (n) => n.categoria?.startsWith('personaje') || n.categoria === 'treidad-personaje'
  )
  const magicNotes = notes.filter((n) => n.categoria?.startsWith('magia'))

  const categoryCounts = [
    { ...CATEGORIES[0], count: kingdomNotes.length },
    { ...CATEGORIES[1], count: characterNotes.length },
    { ...CATEGORIES[2], count: magicNotes.length },
  ]

  return (
    <div>
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="flex flex-col items-center px-4 pt-14 pb-12 text-center sm:pt-20 sm:px-6"
      >
        <div className="mb-5 flex items-center gap-2 text-gold">
          <span
            className="text-xs font-semibold uppercase tracking-[0.35em]"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Archivo de Treidad
          </span>
        </div>
        <h1
          className="text-5xl font-bold text-text-primary sm:text-7xl"
          style={{ fontFamily: 'var(--font-cinzel)', letterSpacing: '0.04em' }}
        >
          TREIDAD
        </h1>
        <p
          className="mt-4 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-lg"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          Un mundo moldeado por tres continentes —{' '}
            <strong className="text-wior font-semibold">Wior</strong>,{' '}
            <strong className="text-aher font-semibold">Aher</strong> y{' '}
            <strong className="text-whar font-semibold">Whar</strong> — bajo el   pulso de los{' '}
            <strong className="text-white font-semibold">Los Fragmentos Blancos </strong> 
          que sostienen sus reinos, sus linajes y sus artes mágicas.
        </p>
        <div className="relative mt-10 flex items-center justify-center py-4">
          <TreidadLogo size={148} variant="idle" />
        </div>
      </motion.section>

      <ArtNouveauDivider />

      <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-16">
        <div className="mb-8 flex items-center gap-3">
          <Compass size={18} className="text-gold" />
          <h2
            className="text-sm font-semibold uppercase tracking-[0.25em] text-gold"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Explorar el archivo
          </h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {categoryCounts.map((c, i) => {
            const Icon = c.icon
            return (
              <motion.div
                key={c.key}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
              >
                <button
                  type="button"
                  onClick={() => navigate(c.route)}
                  className="group flex h-full w-full flex-col gap-4 p-6 text-left transition-all duration-300 hover:-translate-y-1 hex-clip-lg focus-visible:outline-2 focus-visible:outline-gold"
                  style={{
                    background:
                      'linear-gradient(160deg, rgba(212,168,67,0.05), rgba(255,255,255,0.01))',
                    border: '1px solid rgba(212,168,67,0.15)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 0 40px rgba(212,168,67,0.15)'
                    e.currentTarget.style.borderColor = 'rgba(212,168,67,0.4)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = 'none'
                    e.currentTarget.style.borderColor = 'rgba(212,168,67,0.15)'
                  }}
                >
                  <div className="flex items-center justify-between">
                    <Icon size={26} className="text-gold" strokeWidth={1.8} />
                    <span
                      className="text-xs font-bold text-text-muted"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {String(c.count).padStart(2, '0')}
                    </span>
                  </div>
                  <h3
                    className="text-2xl text-text-primary"
                    style={{ fontFamily: 'var(--font-cinzel)' }}
                  >
                    {c.label}
                  </h3>
                  <p className="text-sm leading-relaxed text-text-secondary">{c.desc}</p>
                  <div className="mt-auto flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.15em] text-gold">
                    Explorar sección <ChevronRight size={14} />
                  </div>
                </button>
              </motion.div>
            )
          })}
        </div>
      </section>

      <ArtNouveauDivider />

      <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-4">
        <div className="mb-8 flex items-center justify-between gap-4">
          <h2
            className="text-sm font-semibold uppercase tracking-[0.25em] text-gold"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Últimas entradas
          </h2>
          {recentEntries.length > 0 && (
            <span
              className="text-xs text-text-muted"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {recentEntries.length}/{MAX_RECENT_ENTRIES}
            </span>
          )}
        </div>
        {recentEntries.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recentEntries.map((entry, i) => (
              <HexCard key={entry.id} entry={entry} index={i} />
            ))}
          </div>
        ) : (
          <div className="border border-border bg-deep/60 px-6 py-12 text-center space-y-3 hex-clip">
            <p className="text-sm sm:text-base text-text-secondary">
              Aún no has leído ninguna entrada. Las últimas notas que visites aparecerán aquí.
            </p>
            <Link
              to="/notes"
              className="inline-flex items-center gap-2 border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-gold hover:bg-gold hover:text-void transition-colors focus-visible:outline-2 focus-visible:outline-gold"
            >
              Explorar notas <ChevronRight size={14} />
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
