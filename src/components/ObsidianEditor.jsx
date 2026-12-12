import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bold,
  Code,
  Columns2,
  Eye,
  FileText,
  Globe,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Quote,
  Sidebar,
} from 'lucide-react'
import MarkdownRenderer from './MarkdownRenderer'
import ImageManagerModal from './ImageManagerModal'
import { parseMarkdown } from '../lib/markdown'
import { uploadImage } from '../api/notes'
import { useAuth } from '../lib/authContext'
import { useAtlas } from '../lib/atlasContext'

const VIEW_MODES = [
  { id: 'split', label: 'Dividido', Icon: Columns2 },
  { id: 'edit', label: 'Editor', Icon: FileText },
  { id: 'preview', label: 'Vista previa', Icon: Eye },
]

function detectWikilinkQuery(value, cursorPos) {
  const before = value.slice(0, cursorPos)
  const lineStart = before.lastIndexOf('\n') + 1
  const lineSegment = before.slice(lineStart)
  const openIdx = lineSegment.lastIndexOf('[[')
  if (openIdx === -1) return null
  const afterOpen = lineSegment.slice(openIdx + 2)
  if (afterOpen.includes(']]') || afterOpen.includes('|')) return null
  if (openIdx > 0 && lineSegment[openIdx - 1] === '!') return null
  return {
    start: lineStart + openIdx,
    end: cursorPos,
    query: afterOpen,
  }
}

export default function ObsidianEditor({
  value,
  onChange,
  note,
  notesIndex = [],
  onSaveShortcut,
}) {
  const editorRootRef = useRef(null)
  const textareaRef = useRef(null)
  const previewRef = useRef(null)
  const selectionRef = useRef({ start: 0, end: 0 })
  const { token, logout } = useAuth()
  const { maps, ensureLoaded } = useAtlas()

  const [viewMode, setViewMode] = useState('split')
  const [showOutline, setShowOutline] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [mapMenuOpen, setMapMenuOpen] = useState(false)
  const [embedFlags, setEmbedFlags] = useState({
    background: true,
    atmosphere: true,
    balances: true,
  })
  const [wikilinkCtx, setWikilinkCtx] = useState(null)
  const [wikilinkIndex, setWikilinkIndex] = useState(0)
  const [uploadingDrop, setUploadingDrop] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const { html, headings, segments } = useMemo(
    () =>
      parseMarkdown(value, notesIndex, {
        note,
        skipHeroCover: false,
      }),
    [note, notesIndex, value]
  )

  const stats = useMemo(() => {
    const text = value || ''
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    const lines = text ? text.split('\n').length : 1
    const chars = text.length
    const minutes = Math.max(1, Math.ceil(words / 200))
    return { words, lines, chars, minutes }
  }, [value])

  const wikilinkMatches = useMemo(() => {
    if (!wikilinkCtx) return []
    const q = wikilinkCtx.query.trim().toLowerCase()
    return (notesIndex || [])
      .filter(
        (n) =>
          n?.title &&
          n.categoria !== 'test' &&
          n.categoria !== 'map' &&
          n.categoria !== 'map-config'
      )
      .filter((n) => {
        if (!q) return true
        return (
          n.title.toLowerCase().includes(q) ||
          (n.slug || '').toLowerCase().includes(q) ||
          (n.categoria || '').toLowerCase().includes(q)
        )
      })
      .slice(0, 8)
  }, [notesIndex, wikilinkCtx])

  useEffect(() => {
    if (!isFullscreen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleEscape = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (imageModalOpen || wikilinkCtx) return
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      setIsFullscreen(false)
    }

    window.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleEscape)
    }
  }, [imageModalOpen, isFullscreen, wikilinkCtx])

  useEffect(() => {
    const handleTabToggle = (e) => {
      if (e.key !== 'Tab' || e.defaultPrevented) return
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (imageModalOpen || document.querySelector('dialog[open]')) return
      if (wikilinkCtx && wikilinkMatches.length > 0) return

      const active = document.activeElement
      const insideEditor = Boolean(editorRootRef.current?.contains(active))
      const inDetachedPreview =
        viewMode === 'preview' && (!active || active === document.body)

      if (!isFullscreen && !insideEditor && !inDetachedPreview) return

      e.preventDefault()
      if (viewMode === 'preview') {
        setViewMode('edit')
        requestAnimationFrame(() => {
          const el = textareaRef.current
          if (!el) return
          el.focus()
          const { start, end } = selectionRef.current
          const maxLen = el.value.length
          el.setSelectionRange(Math.min(start, maxLen), Math.min(end, maxLen))
        })
      } else {
        const el = textareaRef.current
        if (el) {
          selectionRef.current = {
            start: el.selectionStart ?? 0,
            end: el.selectionEnd ?? 0,
          }
        }
        setWikilinkCtx(null)
        setViewMode('preview')
        requestAnimationFrame(() => {
          previewRef.current?.focus({ preventScroll: true })
        })
      }
    }

    window.addEventListener('keydown', handleTabToggle)
    return () => window.removeEventListener('keydown', handleTabToggle)
  }, [imageModalOpen, isFullscreen, viewMode, wikilinkCtx, wikilinkMatches.length])

  const updateTextareaAndCursor = useCallback(
    (nextValue, selStart, selEnd = selStart) => {
      onChange(nextValue)
      requestAnimationFrame(() => {
        const el = textareaRef.current
        if (!el) return
        el.focus()
        el.setSelectionRange(selStart, selEnd)
      })
    },
    [onChange]
  )

  const wrapSelection = useCallback(
    (before, after = before, placeholder = 'texto') => {
      const el = textareaRef.current
      if (!el) return
      const start = el.selectionStart
      const end = el.selectionEnd
      const selected = value.slice(start, end)
      const inner = selected || placeholder
      const next = value.slice(0, start) + before + inner + after + value.slice(end)
      const nextStart = start + before.length
      const nextEnd = nextStart + inner.length
      updateTextareaAndCursor(next, nextStart, nextEnd)
    },
    [updateTextareaAndCursor, value]
  )

  const prefixCurrentLine = useCallback(
    (prefix) => {
      const el = textareaRef.current
      if (!el) return
      const start = el.selectionStart
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const lineEndIdx = value.indexOf('\n', start)
      const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx
      const line = value.slice(lineStart, lineEnd)

      const nextLine = line.startsWith(prefix)
        ? line.slice(prefix.length)
        : prefix + line
      const delta = nextLine.length - line.length
      const next = value.slice(0, lineStart) + nextLine + value.slice(lineEnd)
      const nextCursor = Math.max(lineStart, start + delta)
      updateTextareaAndCursor(next, nextCursor)
    },
    [updateTextareaAndCursor, value]
  )

  const insertBlock = useCallback(
    (snippet) => {
      const el = textareaRef.current
      if (!el) return
      const start = el.selectionStart
      const end = el.selectionEnd
      const needsLeadingBreak = start > 0 && value[start - 1] !== '\n'
      const text = (needsLeadingBreak ? '\n' : '') + snippet
      const next = value.slice(0, start) + text + value.slice(end)
      updateTextareaAndCursor(next, start + text.length)
    },
    [updateTextareaAndCursor, value]
  )

  const insertWikilink = useCallback(
    (targetNote) => {
      const el = textareaRef.current
      const title = targetNote?.title || ''
      if (wikilinkCtx) {
        const replacement = `[[${title}]]`
        const next =
          value.slice(0, wikilinkCtx.start) + replacement + value.slice(wikilinkCtx.end)
        setWikilinkCtx(null)
        setWikilinkIndex(0)
        updateTextareaAndCursor(next, wikilinkCtx.start + replacement.length)
        return
      }
      if (!el) return
      const start = el.selectionStart
      const end = el.selectionEnd
      const selected = value.slice(start, end) || title || 'Nota'
      const replacement = `[[${selected}]]`
      const next = value.slice(0, start) + replacement + value.slice(end)
      updateTextareaAndCursor(next, start + 2, start + 2 + selected.length)
    },
    [updateTextareaAndCursor, value, wikilinkCtx]
  )

  const handleTriggerWikilink = () => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end)
    const next = value.slice(0, start) + `[[${selected}` + value.slice(end)
    const cursor = start + 2 + selected.length
    onChange(next)
    setWikilinkCtx({ start, end: cursor, query: selected })
    setWikilinkIndex(0)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(cursor, cursor)
    })
  }

  const handleImageFileUpload = async (file) => {
    if (!file || !token) return
    setUploadingDrop(true)
    setUploadError('')
    try {
      const folder = note?.slug?.trim() || 'general'
      const uploaded = await uploadImage({ file, folder }, token)
      if (uploaded?.url) {
        const cleanAlt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
        insertBlock(`![${cleanAlt}](${uploaded.url})\n`)
      }
    } catch (err) {
      if (err?.status === 401) {
        logout()
        setUploadError('Sesión expirada. Vuelve a iniciar sesión para subir imágenes.')
      } else {
        setUploadError(err?.message || 'No se pudo subir la imagen.')
      }
    } finally {
      setUploadingDrop(false)
    }
  }

  const handleTextareaChange = (e) => {
    const nextValue = e.target.value
    const cursorPos = e.target.selectionStart
    onChange(nextValue)
    const detected = detectWikilinkQuery(nextValue, cursorPos)
    setWikilinkCtx(detected)
    setWikilinkIndex(0)
  }

  const handleTextareaKeyDown = (e) => {
    if (wikilinkCtx && wikilinkMatches.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setWikilinkIndex((i) => (i + 1) % wikilinkMatches.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setWikilinkIndex((i) => (i - 1 + wikilinkMatches.length) % wikilinkMatches.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        insertWikilink(wikilinkMatches[wikilinkIndex] || wikilinkMatches[0])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setWikilinkCtx(null)
        return
      }
    }

    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault()
      onSaveShortcut?.()
      return
    }
    if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault()
      wrapSelection('**', '**', 'negrita')
      return
    }
    if (mod && e.key.toLowerCase() === 'i') {
      e.preventDefault()
      wrapSelection('*', '*', 'cursiva')
      return
    }
    if (mod && e.key.toLowerCase() === 'e') {
      e.preventDefault()
      wrapSelection('`', '`', 'código')
      return
    }
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      const el = textareaRef.current
      const sel = el ? value.slice(el.selectionStart, el.selectionEnd) : ''
      wrapSelection('[', '](https://)', sel || 'enlace')
      return
    }

    if (e.key === 'Escape') {
      if (wikilinkCtx) {
        e.preventDefault()
        setWikilinkCtx(null)
        return
      }
      if (isFullscreen) {
        e.preventDefault()
        setIsFullscreen(false)
      } else {
        e.currentTarget.blur()
      }
      return
    }

    // Auto-envolver texto seleccionado con pares Markdown
    const el = textareaRef.current
    if (el && el.selectionStart !== el.selectionEnd) {
      if (e.key === '*' || e.key === '`') {
        e.preventDefault()
        wrapSelection(e.key, e.key)
        return
      }
      if (e.key === '[') {
        e.preventDefault()
        wrapSelection('[', ']')
        return
      }
    }

    // Continuación automática de listas estilo Obsidian al pulsar Enter
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && el) {
      const start = el.selectionStart
      const end = el.selectionEnd
      if (start === end) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1
        const currentLine = value.slice(lineStart, start)

        const ulMatch = currentLine.match(/^(\s*)([-*])\s+(.*)$/)
        if (ulMatch) {
          e.preventDefault()
          const [, indent, bullet, content] = ulMatch
          if (!content.trim()) {
            const next = value.slice(0, lineStart) + value.slice(start)
            updateTextareaAndCursor(next, lineStart)
          } else {
            const insertion = `\n${indent}${bullet} `
            const next = value.slice(0, start) + insertion + value.slice(end)
            updateTextareaAndCursor(next, start + insertion.length)
          }
          return
        }

        const olMatch = currentLine.match(/^(\s*)(\d+)\.\s+(.*)$/)
        if (olMatch) {
          e.preventDefault()
          const [, indent, numStr, content] = olMatch
          if (!content.trim()) {
            const next = value.slice(0, lineStart) + value.slice(start)
            updateTextareaAndCursor(next, lineStart)
          } else {
            const insertion = `\n${indent}${Number(numStr) + 1}. `
            const next = value.slice(0, start) + insertion + value.slice(end)
            updateTextareaAndCursor(next, start + insertion.length)
          }
          return
        }
      }
    }
  }

  const jumpToHeading = (heading) => {
    if (viewMode !== 'edit' && previewRef.current) {
      const target = previewRef.current.querySelector(`#${CSS.escape(heading.id)}`)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
    if (viewMode !== 'preview' && textareaRef.current) {
      const lines = value.split('\n')
      let offset = 0
      for (const line of lines) {
        const stripped = line.trim().replace(/^#{1,6}\s+/, '')
        if (stripped.includes(heading.text)) {
          textareaRef.current.focus()
          textareaRef.current.setSelectionRange(offset, offset + line.length)
          break
        }
        offset += line.length + 1
      }
    }
  }

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 m-0 h-dvh w-screen flex flex-col bg-abyss'
    : 'relative flex flex-col border border-gold/30 bg-deep/90 hex-clip-lg overflow-hidden'

  return (
    <div
      ref={editorRootRef}
      className={wrapperClass}
      style={isFullscreen ? { margin: 0 } : undefined}
    >
      {/* Barra superior estilo Obsidian */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/90 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Formato Markdown">
          <ToolbarBtn title="Encabezado 1" onClick={() => prefixCurrentLine('# ')}>
            <Heading1 size={16} />
          </ToolbarBtn>
          <ToolbarBtn title="Encabezado 2" onClick={() => prefixCurrentLine('## ')}>
            <Heading2 size={16} />
          </ToolbarBtn>
          <ToolbarBtn title="Encabezado 3" onClick={() => prefixCurrentLine('### ')}>
            <Heading3 size={16} />
          </ToolbarBtn>

          <span className="mx-1 h-5 w-px bg-border-light" aria-hidden="true" />

          <ToolbarBtn title="Negrita (Ctrl+B)" onClick={() => wrapSelection('**', '**', 'negrita')}>
            <Bold size={15} />
          </ToolbarBtn>
          <ToolbarBtn title="Cursiva (Ctrl+I)" onClick={() => wrapSelection('*', '*', 'cursiva')}>
            <Italic size={15} />
          </ToolbarBtn>
          <ToolbarBtn title="Código inline (Ctrl+E)" onClick={() => wrapSelection('`', '`', 'código')}>
            <Code size={15} />
          </ToolbarBtn>

          <span className="mx-1 h-5 w-px bg-border-light" aria-hidden="true" />

          <ToolbarBtn title="Cita" onClick={() => prefixCurrentLine('> ')}>
            <Quote size={15} />
          </ToolbarBtn>
          <ToolbarBtn title="Lista con viñetas" onClick={() => prefixCurrentLine('- ')}>
            <List size={15} />
          </ToolbarBtn>
          <ToolbarBtn title="Lista numerada" onClick={() => prefixCurrentLine('1. ')}>
            <ListOrdered size={15} />
          </ToolbarBtn>
          <ToolbarBtn title="Separador horizontal" onClick={() => insertBlock('---\n')}>
            <Minus size={15} />
          </ToolbarBtn>

          <span className="mx-1 h-5 w-px bg-border-light" aria-hidden="true" />

          <ToolbarBtn
            title="Enlace externo (Ctrl+K)"
            onClick={() => wrapSelection('[', '](https://)', 'enlace')}
          >
            <Link2 size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            title="Wikilink interno [[Nota]]"
            onClick={handleTriggerWikilink}
            label="[[ ]]"
          >
            <Network size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            title="Insertar o subir imagen"
            onClick={() => setImageModalOpen(true)}
            label="Imagen"
          >
            <ImageIcon size={15} />
          </ToolbarBtn>
          <div className="relative">
            <ToolbarBtn
              title="Incrustar mapa interactivo [map2d] / [map3d]"
              active={mapMenuOpen}
              onClick={() => {
                ensureLoaded()
                setMapMenuOpen((v) => !v)
              }}
              label="Mapa"
            >
              <MapIcon size={15} />
            </ToolbarBtn>

            {mapMenuOpen && (
              <div className="absolute left-0 top-full z-30 mt-1.5 w-80 border border-gold/40 bg-deep p-2.5 shadow-2xl hex-clip-sm space-y-2">
                <div className="flex items-center justify-between border-b border-border px-1 pb-1.5 text-[11px] font-mono text-gold">
                  <span>Insertar mapa en nota</span>
                  <button
                    type="button"
                    onClick={() => setMapMenuOpen(false)}
                    className="text-text-muted hover:text-ember"
                  >
                    ✕
                  </button>
                </div>

                {/* Opciones visibles para la etiqueta */}
                <div className="flex flex-wrap items-center gap-2 border border-border bg-abyss/80 px-2 py-1.5 text-[11px]">
                  <label className="inline-flex items-center gap-1 text-text-secondary">
                    <input
                      type="checkbox"
                      checked={embedFlags.background}
                      onChange={(e) =>
                        setEmbedFlags((prev) => ({ ...prev, background: e.target.checked }))
                      }
                      className="accent-[#4FE3D4]"
                    />
                    Fondo
                  </label>
                  <label className="inline-flex items-center gap-1 text-text-secondary">
                    <input
                      type="checkbox"
                      checked={embedFlags.atmosphere}
                      onChange={(e) =>
                        setEmbedFlags((prev) => ({ ...prev, atmosphere: e.target.checked }))
                      }
                      className="accent-[#FF7A45]"
                    />
                    Atmósfera
                  </label>
                  <label className="inline-flex items-center gap-1 text-text-secondary">
                    <input
                      type="checkbox"
                      checked={embedFlags.balances}
                      onChange={(e) =>
                        setEmbedFlags((prev) => ({ ...prev, balances: e.target.checked }))
                      }
                      className="accent-[#9B6BFF]"
                    />
                    Brechas
                  </label>
                </div>

                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                  {maps.map((m) => {
                    const isGlobe = (m.mapType || 'globe-3d') === 'globe-3d'
                    const tag = isGlobe ? 'map3d' : 'map2d'
                    const modifiers = []
                    if (!embedFlags.background) modifiers.push('nobg')
                    if (isGlobe && !embedFlags.atmosphere) modifiers.push('noatmo')
                    if (isGlobe && !embedFlags.balances) modifiers.push('nobrechas')
                    const snippet = `[${tag}](${m.slug}${modifiers.length ? `|${modifiers.join('|')}` : ''})`
                    return (
                      <div
                        key={m.slug}
                        className="flex items-center justify-between gap-2 border border-border bg-abyss/80 p-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-1.5 font-semibold text-text-primary">
                          {isGlobe ? (
                            <Globe size={12} className="text-cyan shrink-0" />
                          ) : (
                            <MapIcon size={12} className="text-gold shrink-0" />
                          )}
                          <span className="truncate">{m.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            insertBlock(`\n${snippet}\n`)
                            setMapMenuOpen(false)
                          }}
                          className="shrink-0 border border-border-light bg-surface px-2 py-1 font-mono text-[10px] text-cyan hover:border-gold hover:text-gold"
                          title={snippet}
                        >
                          Insertar
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Modo de vista del editor"
            className="flex items-center border border-border-light bg-abyss p-0.5"
          >
            {VIEW_MODES.map(({ id, label, Icon }) => {
              const active = viewMode === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-gold text-void'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              )
            })}
          </div>

          <ToolbarBtn
            title="Mostrar esquema del documento"
            active={showOutline}
            onClick={() => setShowOutline((v) => !v)}
          >
            <Sidebar size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            title={isFullscreen ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'}
            active={isFullscreen}
            onClick={() => setIsFullscreen((v) => !v)}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </ToolbarBtn>
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="border-b border-ember/40 bg-ember/10 px-4 py-2 text-xs text-ember"
        >
          {uploadError}
        </div>
      )}

      {/* Cuerpo principal: Esquema opcional + Editor + Vista previa */}
      <div className={`relative flex flex-1 min-h-0 ${isFullscreen ? '' : 'min-h-[540px]'}`}>
        {showOutline && (
          <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-border bg-abyss/80 p-3 overflow-y-auto">
            <span className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              Esquema ({headings.length})
            </span>
            {headings.length > 0 ? (
              <ul className="space-y-1">
                {headings.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => jumpToHeading(h)}
                      className="w-full truncate rounded px-2 py-1 text-left text-xs text-text-secondary hover:bg-surface hover:text-gold transition-colors"
                      style={{ paddingLeft: `${Math.max(0, h.level - 1) * 10 + 8}px` }}
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-muted">
                Usa <code className="text-cyan">#</code> o <code className="text-cyan">##</code> para
                crear secciones.
              </p>
            )}
          </aside>
        )}

        <div
          className={`grid flex-1 min-h-0 ${
            viewMode === 'split'
              ? 'lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]'
              : 'grid-cols-1 grid-rows-[minmax(0,1fr)]'
          }`}
        >
          {viewMode !== 'preview' && (
            <div className="relative flex flex-col border-b lg:border-b-0 lg:border-r border-border bg-abyss/60 min-h-0">
              <textarea
                ref={textareaRef}
                id="note-content-md"
                name="content_md"
                aria-label="Contenido Markdown de la nota"
                value={value}
                onChange={handleTextareaChange}
                onKeyDown={handleTextareaKeyDown}
                onDrop={(e) => {
                  const file = e.dataTransfer?.files?.[0]
                  if (file && file.type.startsWith('image/')) {
                    e.preventDefault()
                    handleImageFileUpload(file)
                  }
                }}
                onPaste={(e) => {
                  const items = Array.from(e.clipboardData?.items || [])
                  const imgItem = items.find((it) => it.type.startsWith('image/'))
                  if (imgItem) {
                    const file = imgItem.getAsFile()
                    if (file) {
                      e.preventDefault()
                      handleImageFileUpload(file)
                    }
                  }
                }}
                placeholder="Escribe tu nota en Markdown... Usa [[ para enlazar notas del archivo o arrastra imágenes aquí."
                style={{ paddingInline: 'max(1.25rem, calc((100% - var(--lore-text-width, 42rem)) / 2))' }}
                className={`flex-1 w-full bg-transparent py-5 font-sans font-medium text-[1.02rem] leading-[1.85] tracking-[0.024em] text-text-primary placeholder:text-text-muted focus:outline-none ${
                  isFullscreen ? 'min-h-0 resize-none' : 'min-h-[440px] resize-y'
                }`}
              />

              {/* Popover de autocompletado [[Wikilink]] */}
              {wikilinkCtx && (
                <div
                  role="listbox"
                  aria-label="Sugerencias de notas para wikilink"
                  className="absolute bottom-12 left-4 right-4 z-20 mx-auto max-w-[var(--lore-text-width,42rem)] max-h-60 overflow-y-auto border border-gold/45 bg-surface shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] font-mono text-gold">
                    <span>Enlazar nota [[{wikilinkCtx.query}]]</span>
                    <span className="text-text-muted">↑↓ mover · Enter insertar · Esc cerrar</span>
                  </div>
                  {wikilinkMatches.length > 0 ? (
                    wikilinkMatches.map((item, idx) => {
                      const active = idx === wikilinkIndex
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            insertWikilink(item)
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-gold/20 text-gold-light'
                              : 'text-text-secondary hover:bg-elevated hover:text-text-primary'
                          }`}
                        >
                          <span className="font-semibold truncate">{item.title}</span>
                          {item.categoria && (
                            <span className="shrink-0 font-mono text-[11px] text-cyan">
                              #{item.categoria}
                            </span>
                          )}
                        </button>
                      )
                    })
                  ) : (
                    <div className="px-3 py-3 text-xs text-text-muted">
                      Sin coincidencias en el archivo.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {viewMode !== 'edit' && (
            <div
              ref={previewRef}
              tabIndex={-1}
              className={`overflow-y-auto bg-abyss/30 p-5 sm:p-6 focus:outline-none focus-visible:outline-2 focus-visible:outline-gold focus-visible:-outline-offset-2 ${
                isFullscreen ? 'h-full min-h-0' : 'min-h-[440px] max-h-[75vh]'
              }`}
            >
              <div className="mx-auto w-full max-w-[var(--lore-text-width,42rem)]">
                {value.trim() ? (
                  <MarkdownRenderer html={html} segments={segments} />
                ) : (
                  <p className="text-sm italic text-text-muted">
                    La vista previa aparecerá aquí a medida que escribas...
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Barra de estado inferior estilo Obsidian */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/90 px-4 py-2 text-[11px] font-mono text-text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span>{stats.words} palabras</span>
          <span>{stats.chars} caracteres</span>
          <span>{stats.lines} líneas</span>
          <span>~{stats.minutes} min lectura</span>
          {uploadingDrop && <span className="text-gold">Subiendo imagen...</span>}
        </div>
        <span className="hidden sm:inline">
          Tab alternar vista · Esc salir pantalla completa · Ctrl+S guardar · [[ wikilink
        </span>
      </div>

      <ImageManagerModal
        open={imageModalOpen}
        mode="markdown"
        defaultFolder={note?.slug || 'general'}
        onClose={() => setImageModalOpen(false)}
        onSelect={(img) => {
          setImageModalOpen(false)
          if (!img) return
          if (img.insertStyle === 'obsidian') {
            insertBlock(`![[${img.name}]]\n`)
          } else {
            const alt = (img.name || 'imagen').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
            insertBlock(`![${alt}](${img.url})\n`)
          }
        }}
      />
    </div>
  )
}

function ToolbarBtn({ title, onClick, children, label, active = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active || undefined}
      onClick={onClick}
      className={`inline-flex min-h-[32px] items-center gap-1 px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-gold ${
        active
          ? 'bg-gold text-void'
          : 'text-text-secondary hover:bg-elevated hover:text-gold'
      }`}
    >
      {children}
      {label && <span className="hidden sm:inline">{label}</span>}
    </button>
  )
}
