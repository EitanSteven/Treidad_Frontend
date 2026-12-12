import { lazy, Suspense, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { safeSetHTML } from '../lib/sanitize'
import { useAtlas } from '../lib/atlasContext'
import { resolveMapFromTarget } from '../lib/mapSchema'

const LazyTreidadMapViewer = lazy(() => import('./map/TreidadMapViewer'))

function SanitizedHtmlBlock({ html, tag: Tag = 'div' }) {
  const containerRef = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let cancelled = false

    safeSetHTML(el, html).then(() => {
      if (cancelled || !el) return
      el.querySelectorAll('img').forEach((img) => {
        img.addEventListener(
          'error',
          () => {
            const figure = img.closest('figure')
            if (figure) figure.style.display = 'none'
          },
          { once: true }
        )
      })
    })

    return () => {
      cancelled = true
    }
  }, [html])

  return <Tag ref={containerRef} />
}

function EmbeddedMapSegment({ mode, target, showBackground }) {
  const { maps, territories, loading, loaded, ensureLoaded } = useAtlas()

  useEffect(() => {
    ensureLoaded()
  }, [ensureLoaded])

  const targetMap = resolveMapFromTarget(target, maps)

  if (!loaded && loading && !targetMap) {
    return (
      <div className="my-6 flex h-[380px] items-center justify-center border border-border bg-deep/50 text-xs font-mono text-text-muted hex-clip">
        Cargando mapa &quot;{target}&quot;...
      </div>
    )
  }

  if (!targetMap) {
    return (
      <div className="my-6 flex items-center gap-2 border border-ember/45 bg-ember/10 px-4 py-3 text-xs font-mono text-ember hex-clip-sm">
        <MapPin size={14} aria-hidden="true" />
        <span>No se encontró ningún mapa para &quot;{target}&quot;.</span>
      </div>
    )
  }

  return (
    <div className="my-6">
      <Suspense
        fallback={
          <div className="flex h-[420px] items-center justify-center border border-border bg-deep/50 text-xs font-mono text-text-muted hex-clip">
            Inicializando visor cartográfico...
          </div>
        }
      >
        <LazyTreidadMapViewer
          mapConfig={targetMap}
          territories={territories}
          forceMode={mode}
          showBackground={showBackground}
          className="h-[420px] sm:h-[470px] w-full"
        />
      </Suspense>
    </div>
  )
}

export default function MarkdownRenderer({ html, segments = null }) {
  const navigate = useNavigate()

  const handleClick = (e) => {
    const link = e.target.closest('a')
    if (!link) return
    const href = link.getAttribute('href')
    if (href && href.startsWith('/')) {
      e.preventDefault()
      navigate(href)
    }
  }

  const hasMapEmbeds =
    Array.isArray(segments) && segments.some((seg) => seg.type === 'map-embed')

  if (!hasMapEmbeds) {
    return (
      <article onClick={handleClick} className="lore-content">
        <SanitizedHtmlBlock html={html} />
      </article>
    )
  }

  return (
    <article onClick={handleClick} className="lore-content">
      {segments.map((seg, idx) =>
        seg.type === 'map-embed' ? (
          <EmbeddedMapSegment
            key={`${seg.target}-${idx}`}
            mode={seg.mode}
            target={seg.target}
            showBackground={seg.showBackground}
          />
        ) : (
          <SanitizedHtmlBlock key={`html-${idx}`} html={seg.html} />
        )
      )}
    </article>
  )
}
