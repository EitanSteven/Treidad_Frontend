import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { List } from 'lucide-react'

function getIndentClass(level, minLevel) {
  const depth = Math.max(0, level - minLevel)
  if (depth === 0) return 'pl-3 font-semibold'
  if (depth === 1) return 'pl-5'
  if (depth === 2) return 'pl-7 text-[13px]'
  return 'pl-9 text-[13px]'
}

function getFadeMask(canScrollUp, canScrollDown) {
  if (canScrollUp && canScrollDown) {
    return 'linear-gradient(to bottom, transparent 0px, black 32px, black calc(100% - 32px), transparent 100%)'
  }
  if (canScrollDown) {
    return 'linear-gradient(to bottom, black 0px, black calc(100% - 32px), transparent 100%)'
  }
  if (canScrollUp) {
    return 'linear-gradient(to bottom, transparent 0px, black 32px, black 100%)'
  }
  return 'none'
}

export default function TableOfContents({ headings = [], variant = 'desktop' }) {
  const [activeId, setActiveId] = useState(headings[0]?.id || '')
  const [fadeState, setFadeState] = useState({ up: false, down: false })
  const navRef = useRef(null)

  const minLevel = useMemo(
    () => (headings.length ? Math.min(...headings.map((h) => h.level)) : 2),
    [headings]
  )

  const updateFade = useCallback(() => {
    const el = navRef.current
    if (!el) return
    const up = el.scrollTop > 4
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4
    setFadeState((prev) => (prev.up === up && prev.down === down ? prev : { up, down }))
  }, [])

  useEffect(() => {
    if (!headings.length) return
    const ids = headings.map((h) => h.id)
    let intersectionObserver = null

    const attach = () => {
      intersectionObserver?.disconnect()
      const elements = ids.map((id) => document.getElementById(id)).filter(Boolean)
      if (!elements.length) return

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
          if (visible.length > 0) {
            setActiveId(visible[0].target.id)
          }
        },
        { rootMargin: '-96px 0px -65% 0px', threshold: 0 }
      )
      elements.forEach((el) => intersectionObserver.observe(el))
    }

    attach()
    const article = document.querySelector('.lore-content')
    const mutationObserver = article ? new MutationObserver(() => attach()) : null
    if (article && mutationObserver) {
      mutationObserver.observe(article, { childList: true, subtree: true })
    }

    return () => {
      intersectionObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [headings])

  useEffect(() => {
    if (variant !== 'desktop') return
    const el = navRef.current
    if (!el) return

    const rafId = requestAnimationFrame(updateFade)
    const resizeObserver = new ResizeObserver(updateFade)
    resizeObserver.observe(el)

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
    }
  }, [headings, variant, updateFade])

  const currentActiveId = headings.some((h) => h.id === activeId)
    ? activeId
    : headings[0]?.id || ''

  useEffect(() => {
    if (variant !== 'desktop' || !currentActiveId) return
    const container = navRef.current
    if (!container) return
    const activeLink = container.querySelector(`[data-toc-id="${CSS.escape(currentActiveId)}"]`)
    if (!activeLink) return

    const linkTop = activeLink.offsetTop
    const linkBottom = linkTop + activeLink.offsetHeight
    const viewTop = container.scrollTop
    const viewBottom = viewTop + container.clientHeight
    const pad = 36

    if (linkTop < viewTop + pad) {
      container.scrollTo({ top: Math.max(0, linkTop - pad), behavior: 'smooth' })
    } else if (linkBottom > viewBottom - pad) {
      container.scrollTo({ top: linkBottom - container.clientHeight + pad, behavior: 'smooth' })
    }
  }, [currentActiveId, variant])

  if (!headings.length) return null

  const handleJump = (e, id) => {
    e.preventDefault()
    const target = document.getElementById(id)
    if (!target) return
    setActiveId(id)
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' })
    window.history.replaceState(null, '', `#${id}`)
  }

  const links = (
    <ul className="space-y-1 border-l border-border/60">
      {headings.map((h) => {
        const isActive = h.id === currentActiveId
        return (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              data-toc-id={h.id}
              onClick={(e) => handleJump(e, h.id)}
              aria-current={isActive ? 'location' : undefined}
              className={`-ml-px block border-l-2 py-1 pr-2 text-sm leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-gold ${getIndentClass(
                h.level,
                minLevel
              )} ${
                isActive
                  ? 'border-gold text-gold-light'
                  : 'border-transparent text-text-muted hover:border-gold/40 hover:text-text-secondary'
              }`}
            >
              {h.text}
            </a>
          </li>
        )
      })}
    </ul>
  )

  if (variant === 'mobile') {
    return (
      <details className="mb-8 border-y border-border/60 py-3 lg:hidden">
        <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold select-none">
          <List size={14} aria-hidden="true" />
          Índice del documento ({headings.length})
        </summary>
        <nav aria-label="Índice del documento" className="mt-3 max-h-64 overflow-y-auto no-scrollbar">
          {links}
        </nav>
      </details>
    )
  }

  const maskValue = getFadeMask(fadeState.up, fadeState.down)

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-1/2 -translate-y-1/2 pl-5 xl:pl-10">
        <div className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold/80">
          <List size={13} aria-hidden="true" />
          <span>Índice</span>
        </div>
        <nav
          ref={navRef}
          onScroll={updateFade}
          aria-label="Índice del documento"
          className="max-h-[52vh] w-44 lg:w-48 xl:w-60 overflow-y-auto no-scrollbar py-2"
          style={{
            maskImage: maskValue,
            WebkitMaskImage: maskValue,
          }}
        >
          {links}
        </nav>
      </div>
    </aside>
  )
}
