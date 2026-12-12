import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import NoteHeroBanner from './NoteHeroBanner'
import MarkdownRenderer from './MarkdownRenderer'
import TableOfContents from './TableOfContents'
import DeleteNoteDialog from './DeleteNoteDialog'
import LoadingSpinner from './LoadingSpinner'
import ErrorState from './ErrorState'
import { useNotesIndex } from '../lib/hooks'
import { useAuth } from '../lib/authContext'
import { getEntryMeta } from '../lib/mapping'
import { parseMarkdown } from '../lib/markdown'
import { recordRecentEntry } from '../lib/recentEntries'

function formatDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('es-AR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return iso
  }
}

export default function NoteDetailView({
  note,
  loading,
  error,
  wakingUp = false,
  countdown = 0,
  attempt = 1,
  maxAttempts = 3,
  onRetry,
  loadingText = 'Cargando entrada...',
  backTo = '/',
  backLabel = 'Volver',
  badgeOverride,
}) {
  const navigate = useNavigate()
  const notesIndex = useNotesIndex()
  const { isAuthenticated } = useAuth()
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    if (note?.id) {
      recordRecentEntry(note)
    }
  }, [note])

  if (loading) {
    return (
      <LoadingSpinner
        text={loadingText}
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={onRetry}
      />
    )
  }
  if (error) {
    return <ErrorState error={error} onRetry={onRetry} />
  }
  if (!note) {
    return <div className="py-32 text-center text-text-muted">Entrada no encontrada.</div>
  }

  const { color, Icon, categoryLabel } = getEntryMeta(note)
  const { html, headings, segments } = parseMarkdown(note.content_md, notesIndex, {
    note,
    skipHeroCover: Boolean(note.cover_image),
  })

  const extraImages = Array.isArray(note.images)
    ? note.images.filter((url) => url && url !== note.cover_image && !note.content_md?.includes(url))
    : []

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-28 pt-14">
      <div className="lg:grid lg:grid-cols-[1fr_minmax(0,40rem)_1fr] xl:grid-cols-[1fr_minmax(0,48rem)_1fr] lg:items-stretch">
        <div className="hidden lg:block" aria-hidden="true" />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="min-w-0 max-w-3xl mx-auto w-full"
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted hover:text-gold transition-colors rounded focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              <ArrowLeft size={13} /> {backLabel}
            </button>

            {isAuthenticated && (
              <div className="flex items-center gap-2">
                <Link
                  to={`/writer/edit/${note.id}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-gold/45 bg-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:bg-gold hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <Pencil size={13} aria-hidden="true" /> Editar
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-ember/45 bg-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ember hover:bg-ember hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <Trash2 size={13} aria-hidden="true" /> Eliminar
                </button>
              </div>
            )}
          </div>

          <NoteHeroBanner
            note={note}
            color={color}
            Icon={Icon}
            badgeLabel={badgeOverride || categoryLabel}
          />

          <div
            className="h-px w-full mb-8"
            style={{ background: `linear-gradient(90deg, ${color}88, transparent)` }}
          />

          <TableOfContents headings={headings} variant="mobile" />

          <div className="mt-4">
            <MarkdownRenderer html={html} segments={segments} />
          </div>

          {extraImages.length > 0 && (
            <section className="mt-12 space-y-4">
              <h2
                className="text-sm font-semibold uppercase tracking-[0.2em] text-gold"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                Galería
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {extraImages.map((url) => (
                  <figure key={url} className="overflow-hidden border border-border bg-deep p-2">
                    <img
                      src={url}
                      alt={note.title}
                      loading="lazy"
                      decoding="async"
                      className="h-52 w-full object-cover"
                    />
                  </figure>
                ))}
              </div>
            </section>
          )}

          {(note.created_at || note.updated_at) && (
            <div
              className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-text-dim"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {note.created_at && <span>Registrado — {formatDate(note.created_at)}</span>}
              {note.updated_at && <span>Última revisión — {formatDate(note.updated_at)}</span>}
            </div>
          )}
        </motion.div>

        <TableOfContents headings={headings} variant="desktop" />
      </div>

      <DeleteNoteDialog
        open={deleteOpen}
        note={note}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false)
          navigate(backTo, { replace: true })
        }}
      />
    </div>
  )
}
