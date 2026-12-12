import { ExternalLink, MapPin } from 'lucide-react'

export default function TerritoryHoverCard({ territory, position }) {
  if (!territory || !position) return null

  const cover = territory.cover_image || territory.linkedNote?.cover_image || ''
  const summary = territory.resumen || territory.linkedNote?.resumen || 'Sin resumen adjunto.'
  const noteTitle = territory.linkedNote?.title
  const borderColor = territory.style?.borderColor || '#D4A843'

  const left = Math.min(
    typeof window !== 'undefined' ? window.innerWidth - 310 : position.x + 16,
    position.x + 18
  )
  const top = Math.min(
    typeof window !== 'undefined' ? window.innerHeight - 230 : position.y + 16,
    position.y + 18
  )

  return (
    <div
      role="status"
      style={{
        left: Math.max(12, left),
        top: Math.max(12, top),
        borderColor: `${borderColor}88`,
      }}
      className="pointer-events-none fixed z-40 w-72 overflow-hidden border bg-deep/95 shadow-2xl backdrop-blur-md hex-clip"
    >
      {cover && (
        <div className="relative h-28 w-full overflow-hidden border-b border-border bg-surface">
          <img
            src={cover}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-deep via-deep/30 to-transparent" />
        </div>
      )}

      <div className="p-3.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MapPin size={14} style={{ color: borderColor }} aria-hidden="true" />
            <h3
              className="text-sm font-bold text-text-primary leading-snug"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              {territory.title}
            </h3>
          </div>
          {territory.linkedNote?.categoria && (
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-cyan">
              #{territory.linkedNote.categoria}
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-text-secondary line-clamp-3">
          {summary}
        </p>

        {noteTitle && (
          <div className="flex items-center justify-between border-t border-border/80 pt-2 text-[11px] font-mono text-gold-light">
            <span className="truncate">Nota: {noteTitle}</span>
            <span className="inline-flex shrink-0 items-center gap-1">
              Click abrir <ExternalLink size={11} />
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
