import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronDown, ChevronRight, Filter, Users, X } from 'lucide-react'
import HexFrame from '../components/HexFrame'
import HexCard from '../components/HexCard'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch } from '../lib/hooks'
import { fetchCharacters, fetchKingdoms, fetchKingdomResources } from '../api/notes'
import { getEntryMeta } from '../lib/mapping'

export default function CharactersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedKingdom = searchParams.get('reino') || 'all'

  const { data, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } = useFetch(
    async () => {
      const [kingdoms, allCharacters] = await Promise.all([
        fetchKingdoms(),
        fetchCharacters().catch(() => []),
      ])

      const coverById = new Map(
        (allCharacters || []).map((character) => [String(character.id), character.cover_image])
      )
      const safeKingdoms = (kingdoms || []).filter((k) => k?.slug && k.categoria !== 'test')

      const kingdomResults = await Promise.all(
        safeKingdoms.map(async (kingdom) => {
          const rawCharacters = await fetchKingdomResources(kingdom.slug, 'personajes')
          if (!Array.isArray(rawCharacters) || rawCharacters.length === 0) {
            return null
          }

          const characters = rawCharacters
            .filter(
              (char) => char && String(char.id) !== String(kingdom.id) && char.categoria !== 'test'
            )
            .map((char) => ({
              ...char,
              cover_image: char.cover_image || coverById.get(String(char.id)) || null,
            }))

          if (characters.length === 0) return null
          return { kingdom, characters }
        })
      )

      const groups = []
      const kingdomFilters = []

      for (const result of kingdomResults) {
        if (!result) continue
        const meta = getEntryMeta(result.kingdom)
        groups.push({
          ...result,
          meta,
        })
        kingdomFilters.push({
          id: result.kingdom.id,
          slug: result.kingdom.slug,
          title: result.kingdom.title,
          count: result.characters.length,
          color: meta.color,
          Icon: meta.Icon,
        })
      }

      return { groups, kingdomFilters }
    }
  )

  const groups = useMemo(() => data?.groups || [], [data])
  const kingdomFilters = useMemo(() => data?.kingdomFilters || [], [data])

  const activeSlug = useMemo(() => {
    if (selectedKingdom === 'all') return 'all'
    return kingdomFilters.some((f) => f.slug === selectedKingdom) ? selectedKingdom : 'all'
  }, [kingdomFilters, selectedKingdom])

  const visibleGroups = useMemo(() => {
    if (activeSlug === 'all') return groups
    return groups.filter((group) => group.kingdom.slug === activeSlug)
  }, [activeSlug, groups])

  const totalCharacters = useMemo(
    () => groups.reduce((acc, group) => acc + group.characters.length, 0),
    [groups]
  )

  const visibleCharacterCount = useMemo(
    () => visibleGroups.reduce((acc, group) => acc + group.characters.length, 0),
    [visibleGroups]
  )

  const selectKingdom = (slug) => {
    if (!slug || slug === 'all') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ reino: slug }, { replace: true })
    }
  }

  if (loading) {
    return (
      <LoadingSpinner
        text="Reclutando personajes..."
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }
  if (error) return <ErrorState error={error} onRetry={retry} />

  const activeFilter = kingdomFilters.find((f) => f.slug === activeSlug)

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-14">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="mt-2 mb-8 flex items-start gap-4">
          <HexFrame color="#9B6BFF" Icon={Users} size={64} />
          <div>
            <h1
              className="text-3xl text-text-primary sm:text-4xl"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              Personajes
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
              Quienes cargan, estudian o son cargados por el poder del Bosque de las Deidades.
            </p>
          </div>
        </div>
      </motion.div>

      {kingdomFilters.length > 0 && (
        <div className="mb-8 border border-gold/25 bg-deep/85 px-4 py-3.5 sm:px-5 sm:py-4 shadow-[inset_0_1px_0_rgba(212,168,67,0.12)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <label
                htmlFor="kingdom-filter-select"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold"
              >
                <Filter size={14} aria-hidden="true" />
                <span>Filtrar por reino</span>
              </label>
              <div
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span>
                  {visibleCharacterCount}{' '}
                  {visibleCharacterCount === 1 ? 'personaje' : 'personajes'} en{' '}
                  {visibleGroups.length} {visibleGroups.length === 1 ? 'reino' : 'reinos'}
                </span>
                {activeFilter && (
                  <span className="text-gold-light">· {activeFilter.title}</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-72">
                <select
                  id="kingdom-filter-select"
                  name="reino"
                  value={activeSlug}
                  onChange={(e) => selectKingdom(e.target.value)}
                  className="treidad-select min-h-[44px] w-full cursor-pointer border border-gold/35 bg-surface text-sm text-text-primary transition-colors hover:border-gold/65 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
                >
                  <option value="all">
                    Todos los reinos ({String(totalCharacters).padStart(2, '0')})
                  </option>
                  {kingdomFilters.map((filter) => (
                    <option key={filter.id} value={filter.slug}>
                      {filter.title} ({String(filter.count).padStart(2, '0')})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="treidad-select-fallback-icon pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gold"
                />
              </div>

              {activeSlug !== 'all' && (
                <button
                  type="button"
                  onClick={() => selectKingdom('all')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-border-light bg-surface px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-secondary hover:border-gold/50 hover:bg-elevated hover:text-text-primary transition-colors focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
                >
                  <X size={14} aria-hidden="true" /> Limpiar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {visibleGroups.length > 0 ? (
        <div className="space-y-12">
          {visibleGroups.map(({ kingdom, characters, meta }) => {
            const KingdomIcon = meta.Icon
            return (
              <section key={kingdom.id} className="pt-2">
                <ArtNouveauDivider color={meta.color} />
                <div className="mt-5 mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 items-center justify-center border hex-clip-sm"
                      style={{
                        borderColor: `${meta.color}55`,
                        backgroundColor: `${meta.color}14`,
                        color: meta.color,
                      }}
                    >
                      <KingdomIcon size={18} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <h2
                      className="text-xl font-semibold text-text-primary sm:text-2xl"
                      style={{ fontFamily: 'var(--font-cinzel)' }}
                    >
                      {kingdom.title}
                    </h2>
                    <span
                      className="text-xs text-text-muted"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {String(characters.length).padStart(2, '0')}
                    </span>
                  </div>
                  <Link
                    to={`/kingdoms/${kingdom.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.15em] transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
                    style={{ color: meta.color }}
                  >
                    Ver reino <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {characters.map((entry, i) => (
                    <HexCard key={entry.id} entry={entry} index={i} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="mt-8 border border-border bg-deep/60 px-6 py-12 text-center hex-clip">
          <p className="text-sm sm:text-base text-text-secondary">
            No se encontraron personajes asociados a los reinos.
          </p>
        </div>
      )}
    </div>
  )
}
