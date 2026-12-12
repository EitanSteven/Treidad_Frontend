import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Plus, Search, X } from 'lucide-react'
import HexFrame from '../components/HexFrame'
import HexCard from '../components/HexCard'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch } from '../lib/hooks'
import { useAuth } from '../lib/authContext'
import { fetchAllNotes, fetchKingdoms } from '../api/notes'

function normalize(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function parseSearchQuery(rawQuery) {
  const tokens = rawQuery.trim().split(/\s+/).filter(Boolean)
  const tags = []
  const terms = []

  for (const token of tokens) {
    if (token.startsWith('#') && token.length > 1) {
      tags.push(normalize(token.slice(1)))
    } else if (!token.startsWith('#')) {
      terms.push(normalize(token))
    }
  }

  return { tags, terms }
}

const SUGGESTED_TAGS = [
  'Reino',
  'Personaje',
  'Magia',
  'Objeto',
  'Lugar',
  'Fragmento',
  'Fauna',
  'Escena',
  'Acnil',
  'Leim',
  'Antimia',
  'Sylvar',
  'Thornel',
]

export default function NotesPage() {
  const { isAuthenticated } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [inputValue, setInputValue] = useState(() => searchParams.get('q') || '')

  const { data, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } = useFetch(
    async () => {
      const [notes, kingdoms] = await Promise.all([fetchAllNotes(), fetchKingdoms()])
      return { notes, kingdoms }
    }
  )

  const notesWithCovers = useMemo(() => {
    const notes = (data?.notes || []).filter(
      (n) => n.categoria !== 'test' && n.categoria !== 'map' && n.categoria !== 'map-config'
    )
    const coverById = new Map((data?.kingdoms || []).map((k) => [k.id, k.cover_image]))
    return notes.map((note) => ({
      ...note,
      cover_image: note.cover_image || coverById.get(note.id) || null,
    }))
  }, [data])

  const filteredNotes = useMemo(() => {
    const { tags, terms } = parseSearchQuery(inputValue)
    if (tags.length === 0 && terms.length === 0) return notesWithCovers

    return notesWithCovers.filter((note) => {
      const cat = normalize(note.categoria)
      const catParts = cat.split('-').filter(Boolean)
      const haystack = normalize(`${note.title} ${note.slug} ${note.resumen} ${note.categoria}`)

      const matchesTags = tags.every(
        (tag) => cat.includes(tag) || catParts.some((part) => part.startsWith(tag))
      )
      const matchesTerms = terms.every((term) => haystack.includes(term))

      return matchesTags && matchesTerms
    })
  }, [notesWithCovers, inputValue])

  const updateQuery = (next) => {
    setInputValue(next)
    if (next.trim()) {
      setSearchParams({ q: next }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const toggleTag = (tagLabel) => {
    const tagToken = `#${tagLabel}`
    const normalizedTag = normalize(tagLabel)
    const parts = inputValue.trim().split(/\s+/).filter(Boolean)
    const exists = parts.some(
      (p) => p.startsWith('#') && normalize(p.slice(1)) === normalizedTag
    )

    if (exists) {
      const next = parts
        .filter((p) => !(p.startsWith('#') && normalize(p.slice(1)) === normalizedTag))
        .join(' ')
      updateQuery(next)
    } else {
      updateQuery([...parts, tagToken].join(' '))
    }
  }

  if (loading) {
    return (
      <LoadingSpinner
        text="Reuniendo todas las notas..."
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }
  if (error) return <ErrorState error={error} onRetry={retry} />

  const activeTags = parseSearchQuery(inputValue).tags

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-14">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="mt-2 mb-8 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <HexFrame color="#D4A843" Icon={BookOpen} size={64} />
            <div>
              <h1
                className="text-3xl text-text-primary sm:text-4xl"
                style={{ fontFamily: 'var(--font-cinzel)' }}
              >
                Notas
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
                Archivo completo del archivo. Busca por texto o filtra por etiquetas como{' '}
                <code className="text-cyan">#Personaje</code>,{' '}
                <code className="text-cyan">#Reino</code> o{' '}
                <code className="text-cyan">#Acnil</code>.
              </p>
            </div>
          </div>

          {isAuthenticated && (
            <Link
              to="/writer/new"
              className="inline-flex min-h-[44px] items-center gap-2 bg-gold px-4 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
            >
              <Plus size={16} aria-hidden="true" /> Nueva nota
            </Link>
          )}
        </div>
      </motion.div>

      <search className="mb-6">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="space-y-3 border border-border bg-deep/75 p-4 sm:p-5 hex-clip"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="notes-search"
              className="text-xs font-semibold uppercase tracking-[0.16em] text-gold"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              Buscar notas o filtrar por etiqueta (#)
            </label>
            <div className="relative flex items-center">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 text-text-muted"
              />
              <input
                id="notes-search"
                name="q"
                type="search"
                value={inputValue}
                onChange={(e) => updateQuery(e.target.value)}
                placeholder="Ej: #Personaje #Leim Shallan"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="notes-search-hint"
                className="min-h-[48px] w-full border border-border-light bg-abyss py-2.5 pl-10 pr-24 text-base text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
              />
              {inputValue && (
                <button
                  type="button"
                  onClick={() => updateQuery('')}
                  className="absolute right-2 flex items-center gap-1 border border-border-light bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-gold/50 transition-colors focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <X size={13} /> Limpiar
                </button>
              )}
            </div>
            <p id="notes-search-hint" className="text-xs text-text-muted">
              Usa <span className="text-cyan font-mono">#etiqueta</span> para filtrar por categoría
              o reino, y combínalo con palabras del título, slug o resumen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {SUGGESTED_TAGS.map((tag) => {
              const isActive = activeTags.includes(normalize(tag))
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => toggleTag(tag)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold ${
                    isActive
                      ? 'bg-gold text-void font-bold'
                      : 'border border-border-light bg-abyss/70 text-text-secondary hover:border-gold/40 hover:text-text-primary'
                  }`}
                >
                  #{tag}
                </button>
              )
            })}
          </div>
        </form>
      </search>

      <ArtNouveauDivider />

      <div
        role="status"
        aria-live="polite"
        className="mb-6 flex items-center justify-between text-xs uppercase tracking-[0.16em] text-text-muted"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <span>
          {filteredNotes.length}{' '}
          {filteredNotes.length === 1 ? 'nota encontrada' : 'notas encontradas'}
        </span>
        {inputValue && <span>Filtro activo: {inputValue}</span>}
      </div>

      {filteredNotes.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((entry, i) => (
            <HexCard
              key={entry.id}
              entry={entry}
              index={i}
              priorityImage={i < 3}
              showNoteMeta
            />
          ))}
        </div>
      ) : (
        <div className="border border-border bg-deep/60 px-6 py-16 text-center space-y-3 hex-clip">
          <p className="text-base text-text-secondary">
            No hay notas que coincidan con <span className="font-mono text-cyan">{inputValue}</span>.
          </p>
          <button
            type="button"
            onClick={() => updateQuery('')}
            className="inline-flex items-center gap-2 border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-gold hover:bg-gold hover:text-void transition-colors focus-visible:outline-2 focus-visible:outline-gold"
          >
            Mostrar todas las notas
          </button>
        </div>
      )}
    </div>
  )
}
