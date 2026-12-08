import { useState } from 'react'
import HexFrame from './HexFrame'
import HexBadge from './HexBadge'

export default function NoteHeroBanner({ note, color, Icon, badgeLabel }) {
  const [coverFailed, setCoverFailed] = useState(false)
  const hasCover = Boolean(note?.cover_image) && !coverFailed

  return (
    <header className="mt-6 mb-10">
      {hasCover && (
        <div
          className="relative mb-8 aspect-[21/9] w-full overflow-hidden hex-clip-lg border"
          style={{ borderColor: `${color}44`, background: '#0C1120' }}
        >
          <img
            src={note.cover_image}
            alt={note.title}
            fetchPriority="high"
            decoding="async"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,12,20,0.08) 0%, rgba(8,12,20,0.72) 100%)',
            }}
          />
        </div>
      )}

      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <HexFrame color={color} Icon={Icon} size={84} />
        <div className="flex-1 min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <HexBadge color={color}>{badgeLabel}</HexBadge>
            {note.nivel && <HexBadge color="#D4A843">{note.nivel}</HexBadge>}
          </div>
          <h1
            className="text-3xl text-text-primary sm:text-4xl"
            style={{ fontFamily: 'var(--font-cinzel)' }}
          >
            {note.title}
          </h1>
          {note.resumen && (
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {note.resumen}
            </p>
          )}
        </div>
      </div>
    </header>
  )
}
