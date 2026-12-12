import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import NoteHeroBanner from '../components/NoteHeroBanner'
import HexCard from '../components/HexCard'
import MarkdownRenderer from '../components/MarkdownRenderer'
import TableOfContents from '../components/TableOfContents'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import DeleteNoteDialog from '../components/DeleteNoteDialog'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch, useNotesIndex } from '../lib/hooks'
import { useAuth } from '../lib/authContext'
import { fetchKingdoms, fetchKingdomResources, fetchNoteById } from '../api/notes'
import { KINGDOM_RESOURCES, getEntryMeta } from '../lib/mapping'
import { parseMarkdown } from '../lib/markdown'
import { recordRecentEntry } from '../lib/recentEntries'

export default function KingdomDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const notesIndex = useNotesIndex()
  const { isAuthenticated } = useAuth()
  const [deleteOpen, setDeleteOpen] = useState(false)

  const {
    data: kingdomData,
    loading,
    error,
    wakingUp,
    attempt,
    maxAttempts,
    countdown,
    retry,
  } = useFetch(async () => {
    const kingdoms = await fetchKingdoms()
    const summary = kingdoms?.find((k) => k.slug === slug) || null
    if (!summary) return null
    const fullNote = await fetchNoteById(summary.id)
    return { ...summary, ...fullNote }
  }, [slug])

  useEffect(() => {
    if (kingdomData?.id) {
      recordRecentEntry(kingdomData)
    }
  }, [kingdomData])

  if (loading) {
    return (
      <LoadingSpinner
        text="Explorando reino..."
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }
  if (error) return <ErrorState error={error} onRetry={retry} />

  const meta = kingdomData ? getEntryMeta(kingdomData) : null
  const { html: loreHtml, headings, segments: loreSegments } = kingdomData?.content_md
    ? parseMarkdown(kingdomData.content_md, notesIndex, {
        note: kingdomData,
        skipHeroCover: Boolean(kingdomData.cover_image),
      })
    : { html: '', headings: [], segments: [] }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-24 pt-14">
      <div className="lg:grid lg:grid-cols-[1fr_minmax(0,40rem)_1fr] xl:grid-cols-[1fr_minmax(0,52rem)_1fr] lg:items-stretch">
        <div className="hidden lg:block" aria-hidden="true" />

        <div className="min-w-0 max-w-4xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate('/kingdoms')}
                className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted hover:text-gold transition-colors rounded focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                <ArrowLeft size={13} /> Volver a Reinos
              </button>

              {isAuthenticated && kingdomData?.id && (
                <div className="flex items-center gap-2">
                  <Link
                    to={`/writer/edit/${kingdomData.id}`}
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

            {kingdomData && meta ? (
              <>
                <NoteHeroBanner
                  note={kingdomData}
                  color={meta.color}
                  Icon={meta.Icon}
                  badgeLabel="Reino"
                />
                {loreHtml && (
                  <>
                    <div
                      className="h-px w-full mb-8"
                      style={{
                        background: `linear-gradient(90deg, ${meta.color}88, transparent)`,
                      }}
                    />
                    <TableOfContents headings={headings} variant="mobile" />
                    <div className="mt-4">
                      <MarkdownRenderer html={loreHtml} segments={loreSegments} />
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="py-12 text-text-muted">No se encontró información del reino.</div>
            )}
          </motion.div>

          {KINGDOM_RESOURCES.map((resource) => (
            <ResourceSection
              key={resource.key}
              slug={slug}
              kingdomId={kingdomData?.id}
              resource={resource}
            />
          ))}
        </div>

        <TableOfContents headings={headings} variant="desktop" />
      </div>

      <DeleteNoteDialog
        open={deleteOpen}
        note={kingdomData}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false)
          navigate('/kingdoms', { replace: true })
        }}
      />
    </div>
  )
}

function ResourceSection({ slug, kingdomId, resource }) {
  const { data: items, loading } = useFetch(
    () => fetchKingdomResources(slug, resource.key),
    [slug, resource.key]
  )

  const filtered = (items || []).filter((item) => item.id !== kingdomId)
  if (loading || filtered.length === 0) return null

  const Icon = resource.icon
  return (
    <section className="mt-10">
      <ArtNouveauDivider />
      <div className="flex items-center gap-3 mb-6 mt-6">
        <Icon size={18} className="text-gold" />
        <h2
          className="text-sm font-semibold uppercase tracking-[0.2em] text-gold"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          {resource.label}
        </h2>
        <span className="text-xs text-text-dim" style={{ fontFamily: 'var(--font-mono)' }}>
          {String(filtered.length).padStart(2, '0')}
        </span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((entry, i) => (
          <HexCard key={entry.id} entry={entry} index={i} />
        ))}
      </div>
    </section>
  )
}
