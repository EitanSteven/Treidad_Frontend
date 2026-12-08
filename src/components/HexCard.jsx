import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import HexFrame from './HexFrame'
import HexBadge from './HexBadge'
import { getEntryMeta, getRouteForEntry } from '../lib/mapping'

export default function HexCard({
  entry,
  index = 0,
  priorityImage = false,
  showNoteMeta = false,
}) {
  const { color, Icon, categoryLabel } = getEntryMeta(entry)
  const route = getRouteForEntry(entry)
  const [imageFailed, setImageFailed] = useState(false)
  const hasCover = Boolean(entry.cover_image) && !imageFailed

  const content = (
    <div
      className="group flex h-full w-full flex-col overflow-hidden text-left transition-all duration-300 hover:-translate-y-1 hex-clip-lg"
      style={{
        backgroundColor: '#0C1120',
        backgroundImage: 'linear-gradient(160deg, rgba(212,168,67,0.04), rgba(12,17,32,0.96))',
        border: '1px solid rgba(212,168,67,0.16)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = `0 0 36px ${color}24, inset 0 0 24px ${color}08`
        e.currentTarget.style.borderColor = `${color}55`
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none'
        e.currentTarget.style.borderColor = 'rgba(212,168,67,0.16)'
      }}
    >
      {hasCover ? (
        <div className="relative h-44 w-full overflow-hidden bg-[#0C1120]">
          <img
            src={entry.cover_image}
            alt={entry.title}
            loading={priorityImage ? undefined : 'lazy'}
            fetchPriority={priorityImage ? 'high' : undefined}
            decoding="async"
            onError={() => setImageFailed(true)}
            className="block h-full w-full object-cover scale-[1.03] transition-transform duration-500 ease-out group-hover:scale-[1.08] will-change-transform"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -bottom-2"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,12,20,0.08) 0%, rgba(12,17,32,0.5) 68%, #0C1120 96%)',
            }}
          />
          <div className="absolute top-3 right-3 z-10">
            <HexBadge color={color}>{entry.nivel || categoryLabel}</HexBadge>
          </div>
          <div
            className="absolute bottom-3 left-4 z-10 flex h-9 w-9 items-center justify-center rounded-sm border"
            style={{
              borderColor: `${color}55`,
              background: 'rgba(8,12,20,0.88)',
              color,
            }}
          >
            <Icon size={18} strokeWidth={1.8} />
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <HexFrame color={color} Icon={Icon} size={56} />
          <HexBadge color={color}>{entry.nivel || categoryLabel}</HexBadge>
        </div>
      )}

      <div className="relative z-10 -mt-1 flex flex-1 flex-col gap-3 bg-[#0C1120] p-5">
        <div className="flex-1">
          <h3
            className="text-xl text-text-primary group-hover:text-white transition-colors"
            style={{ fontFamily: 'var(--font-cinzel)' }}
          >
            {entry.title}
          </h3>
          {showNoteMeta && (entry.categoria || entry.slug) && (
            <div
              className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-text-muted"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {entry.categoria && <span className="text-cyan">#{entry.categoria}</span>}
              {entry.slug && <span>/{entry.slug}</span>}
            </div>
          )}
          {entry.resumen && (
            <p className="mt-2 text-sm leading-relaxed text-text-secondary line-clamp-3">
              {entry.resumen}
            </p>
          )}
        </div>
        {route && (
          <div
            className="mt-auto flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.15em]"
            style={{ color, fontFamily: 'var(--font-rajdhani)' }}
          >
            Abrir entrada <ChevronRight size={14} />
          </div>
        )}
      </div>
    </div>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 6) * 0.05, ease: 'easeOut' }}
      className="h-full"
    >
      {route ? (
        <Link
          to={route}
          className="block h-full rounded focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </motion.div>
  )
}
