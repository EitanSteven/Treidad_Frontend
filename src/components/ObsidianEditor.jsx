import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Bold,
  BookPlus,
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
  SpellCheck,
} from 'lucide-react'
import MarkdownRenderer from './MarkdownRenderer'
import ImageManagerModal from './ImageManagerModal'
import { parseMarkdown } from '../lib/markdown'
import {
  addCustomDictionaryWord,
  buildLoreAllowedSet,
  findSpellingErrors,
  getSpellingSuggestions,
  isSpellcheckerReady,
  loadSpanishSpellchecker,
} from '../lib/spellcheck'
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
  const editorPaneRef = useRef(null)
  const backdropRef = useRef(null)
  const textareaRef = useRef(null)
  const previewRef = useRef(null)
  const selectionRef = useRef({ start: 0, end: 0 })
  const spellConsumedAtRef = useRef(0)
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
  const [spellEnabled, setSpellEnabled] = useState(true)
  const [spellLoaded, setSpellLoaded] = useState(() => isSpellcheckerReady())
  const [customDictVersion, setCustomDictVersion] = useState(0)
  const [cursorPos, setCursorPos] = useState(0)
  const [scrollbarComp, setScrollbarComp] = useState(0)
  const [spellMenu, setSpellMenu] = useState(null)

  useEffect(() => {
    if (!spellEnabled || spellLoaded) return undefined
    let cancelled = false
    loadSpanishSpellchecker()
      .then(() => {
        if (!cancelled) setSpellLoaded(true)
      })
      .catch(() => {
        // El corrector queda inactivo si falla la descarga del diccionario
      })
    return () => {
      cancelled = true
    }
  }, [spellEnabled, spellLoaded])

  const loreAllowedSet = useMemo(
    () => buildLoreAllowedSet(notesIndex),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notesIndex, customDictVersion]
  )

  const spellingErrors = useMemo(() => {
    if (!spellEnabled || !spellLoaded || !value) return []
    return findSpellingErrors(value, loreAllowedSet)
  }, [loreAllowedSet, spellEnabled, spellLoaded, value])

  const activeSpellingError = useMemo(() => {
    if (!spellingErrors.length) return null
    return spellingErrors.find((err) => cursorPos >= err.start && cursorPos <= err.end) || null
  }, [cursorPos, spellingErrors])

  const backdropContent = useMemo(() => {
    if (!value) return null
    if (!spellingErrors.length) {
      return value.endsWith('\n') ? `${value} ` : value
    }

    const nodes = []
    let cursor = 0
    for (let i = 0; i < spellingErrors.length; i += 1) {
      const err = spellingErrors[i]
      if (err.start > cursor) {
        nodes.push(value.slice(cursor, err.start))
      }
      const isActive =
        (spellMenu && spellMenu.start === err.start && spellMenu.end === err.end) ||
        (activeSpellingError &&
          activeSpellingError.start === err.start &&
          activeSpellingError.end === err.end)
      nodes.push(
        <mark
          key={`sp-${err.start}-${i}`}
          data-spell-start={err.start}
          data-spell-active={isActive ? 'true' : undefined}
          className={isActive ? 'spell-error-mark-active' : 'spell-error-mark'}
        >
          {value.slice(err.start, err.end)}
        </mark>
      )
      cursor = err.end
    }
    if (cursor < value.length) {
      nodes.push(value.slice(cursor))
    }
    if (value.endsWith('\n')) {
      nodes.push(' ')
    }
    return nodes
  }, [activeSpellingError, spellMenu, spellingErrors, value])

  const syncBackdropMetrics = useCallback(() => {
    const el = textareaRef.current
    const bd = backdropRef.current
    if (!el || !bd) return
    bd.scrollTop = el.scrollTop
    bd.scrollLeft = el.scrollLeft
    const sbWidth = Math.max(0, el.offsetWidth - el.clientWidth)
    setScrollbarComp((prev) => (prev === sbWidth ? prev : sbWidth))
  }, [])

  useLayoutEffect(() => {
    if (viewMode === 'preview') return undefined
    syncBackdropMetrics()
    const el = textareaRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => syncBackdropMetrics())
    ro.observe(el)
    return () => ro.disconnect()
  }, [isFullscreen, showOutline, syncBackdropMetrics, value, viewMode])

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
      if (imageModalOpen || wikilinkCtx || spellMenu) return
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      setIsFullscreen(false)
    }

    window.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleEscape)
    }
  }, [imageModalOpen, isFullscreen, spellMenu, wikilinkCtx])

  useEffect(() => {
    const handleTabToggle = (e) => {
      if (e.key !== 'Tab' || e.defaultPrevented) return
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (imageModalOpen || spellMenu || document.querySelector('dialog[open]')) return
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
  }, [imageModalOpen, isFullscreen, spellMenu, viewMode, wikilinkCtx, wikilinkMatches.length])

  useEffect(() => {
    const handleGlobalSave = (e) => {
      if (e.defaultPrevented) return
      const mod = e.metaKey || e.ctrlKey
      if (!mod || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return
      const insideEditor = Boolean(editorRootRef.current?.contains(document.activeElement))
      if (!isFullscreen && !insideEditor) return
      e.preventDefault()
      onSaveShortcut?.()
    }

    window.addEventListener('keydown', handleGlobalSave)
    return () => window.removeEventListener('keydown', handleGlobalSave)
  }, [isFullscreen, onSaveShortcut])

  const updateTextareaAndCursor = useCallback(
    (nextValue, selStart, selEnd = selStart) => {
      onChange(nextValue)
      setCursorPos(selStart)
      requestAnimationFrame(() => {
        const el = textareaRef.current
        if (!el) return
        el.focus()
        el.setSelectionRange(selStart, selEnd)
        syncBackdropMetrics()
      })
    },
    [onChange, syncBackdropMetrics]
  )

  const openSpellMenuForError = useCallback((err) => {
    const pane = editorPaneRef.current
    const bd = backdropRef.current
    if (!pane || !err) return

    syncBackdropMetrics()
    const markEl = bd?.querySelector(`[data-spell-start="${err.start}"]`)
    const paneRect = pane.getBoundingClientRect()
    const menuWidth = 304
    const estimatedHeight = 260

    let left = 24
    let top = 48
    let placement = 'below'

    if (markEl) {
      const markRect = markEl.getBoundingClientRect()
      const rawLeft = markRect.left - paneRect.left
      left = Math.max(12, Math.min(rawLeft, Math.max(12, paneRect.width - menuWidth - 12)))
      const spaceBelow = paneRect.bottom - markRect.bottom
      if (spaceBelow < estimatedHeight && markRect.top - paneRect.top > 180) {
        placement = 'above'
        top = Math.max(12, markRect.top - paneRect.top - 8)
      } else {
        top = Math.min(Math.max(12, markRect.bottom - paneRect.top + 6), Math.max(12, paneRect.height - 64))
      }
    }

    const suggestions = getSpellingSuggestions(err.word, 7)
    setWikilinkCtx(null)
    setMapMenuOpen(false)
    setSpellMenu({
      word: err.word,
      start: err.start,
      end: err.end,
      suggestions,
      activeIndex: 0,
      left,
      top,
      placement,
      noErrorAtCursor: false,
    })
  }, [syncBackdropMetrics])

  const jumpToNextSpellingError = useCallback(
    (openMenu = true) => {
      if (!spellingErrors.length) return
      const nextErr =
        spellingErrors.find((err) => err.start > cursorPos) || spellingErrors[0]
      const el = textareaRef.current
      if (el) {
        el.focus()
        el.setSelectionRange(nextErr.start, nextErr.end)
      }
      setCursorPos(nextErr.end)
      if (openMenu) {
        requestAnimationFrame(() => {
          openSpellMenuForError(nextErr)
        })
      }
    },
    [cursorPos, openSpellMenuForError, spellingErrors]
  )

  const applySpellingSuggestion = useCallback(
    (replacement) => {
      if (!spellMenu || !replacement) return
      const next =
        value.slice(0, spellMenu.start) + replacement + value.slice(spellMenu.end)
      const nextCursor = spellMenu.start + replacement.length
      setSpellMenu(null)
      updateTextareaAndCursor(next, nextCursor)
    },
    [spellMenu, updateTextareaAndCursor, value]
  )

  const handleIgnoreSpellingWord = useCallback(
    (word) => {
      if (!word) return
      addCustomDictionaryWord(word)
      setCustomDictVersion((v) => v + 1)
      setSpellMenu(null)
      requestAnimationFrame(() => textareaRef.current?.focus())
    },
    []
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
    const nextPos = e.target.selectionStart
    setCursorPos(nextPos)
    setSpellMenu(null)
    onChange(nextValue)
    const detected = detectWikilinkQuery(nextValue, nextPos)
    setWikilinkCtx(detected)
    setWikilinkIndex(0)
  }

  const syncCursorFromEvent = (e) => {
    const pos = e.currentTarget?.selectionStart
    if (typeof pos === 'number') {
      setCursorPos(pos)
    }
  }

  const handleTextareaKeyDown = (e) => {
    // Atajo Alt + . para abrir correcciones ortográficas sobre la palabra actual
    if (
      e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      (e.key === '.' || e.code === 'Period')
    ) {
      e.preventDefault()
      if (!spellEnabled) setSpellEnabled(true)
      const pos = e.currentTarget.selectionStart ?? cursorPos
      setCursorPos(pos)
      const errAtCursor =
        spellingErrors.find((err) => pos >= err.start && pos <= err.end) || null
      if (errAtCursor) {
        openSpellMenuForError(errAtCursor)
      } else {
        setWikilinkCtx(null)
        setMapMenuOpen(false)
        setSpellMenu({
          word: '',
          start: pos,
          end: pos,
          suggestions: [],
          activeIndex: 0,
          left: 24,
          top: 20,
          placement: 'below',
          noErrorAtCursor: true,
        })
      }
      return
    }

    if (spellMenu) {
      const suggLen = spellMenu.suggestions.length
      if (e.key === 'Escape') {
        e.preventDefault()
        setSpellMenu(null)
        return
      }
      if (suggLen > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setSpellMenu((prev) =>
            prev ? { ...prev, activeIndex: (prev.activeIndex + 1) % suggLen } : null
          )
          return
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          setSpellMenu((prev) =>
            prev ? { ...prev, activeIndex: (prev.activeIndex - 1 + suggLen) % suggLen } : null
          )
          return
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault()
          e.stopPropagation()
          spellConsumedAtRef.current = performance.now()
          const chosen = spellMenu.suggestions[spellMenu.activeIndex] || spellMenu.suggestions[0]
          if (chosen) applySpellingSuggestion(chosen)
          return
        }
        if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
          const idx = Number(e.key) - 1
          if (idx < suggLen) {
            e.preventDefault()
            e.stopPropagation()
            spellConsumedAtRef.current = performance.now()
            applySpellingSuggestion(spellMenu.suggestions[idx])
            return
          }
        }
      } else if (e.key === 'Enter' && spellMenu.noErrorAtCursor && spellingErrors.length > 0) {
        e.preventDefault()
        jumpToNextSpellingError(true)
        return
      }
    }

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
      if (spellMenu) {
        e.preventDefault()
        setSpellMenu(null)
        return
      }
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
            title={
              spellEnabled
                ? 'Corrector ortográfico activo (Alt+. sobre error)'
                : 'Activar corrector ortográfico'
            }
            active={spellEnabled}
            onClick={() => {
              setSpellEnabled((v) => !v)
              setSpellMenu(null)
            }}
            label="Ortografía"
          >
            <SpellCheck size={15} />
          </ToolbarBtn>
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
            <div
              ref={editorPaneRef}
              className="relative flex flex-col border-b lg:border-b-0 lg:border-r border-border bg-abyss/60 min-h-0"
            >
              {/* Capa espejo sincronizada para marcar errores ortográficos con subrayado notorio */}
              <div
                ref={backdropRef}
                aria-hidden="true"
                style={{
                  paddingLeft: 'max(1.25rem, calc((100% - var(--lore-text-width, 42rem)) / 2))',
                  paddingRight:
                    scrollbarComp > 0
                      ? `calc(max(1.25rem, calc((100% - var(--lore-text-width, 42rem)) / 2)) + ${scrollbarComp}px)`
                      : 'max(1.25rem, calc((100% - var(--lore-text-width, 42rem)) / 2))',
                }}
                className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words py-5 font-sans font-medium text-[1.02rem] leading-[1.85] tracking-[0.024em] text-transparent select-none"
              >
                {backdropContent}
              </div>

              <textarea
                ref={textareaRef}
                id="note-content-md"
                name="content_md"
                aria-label="Contenido Markdown de la nota"
                spellCheck={!spellEnabled || !spellLoaded}
                value={value}
                onChange={handleTextareaChange}
                onKeyDown={handleTextareaKeyDown}
                onBeforeInput={(e) => {
                  if (performance.now() - spellConsumedAtRef.current < 80) {
                    e.preventDefault()
                  }
                }}
                onScroll={syncBackdropMetrics}
                onMouseDown={() => setSpellMenu(null)}
                onClick={syncCursorFromEvent}
                onKeyUp={syncCursorFromEvent}
                onSelect={syncCursorFromEvent}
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
                className={`relative z-10 flex-1 w-full bg-transparent py-5 font-sans font-medium text-[1.02rem] leading-[1.85] tracking-[0.024em] text-text-primary caret-[#D4A843] placeholder:text-text-muted focus:outline-none ${
                  isFullscreen ? 'min-h-0 resize-none' : 'min-h-[440px] resize-y'
                }`}
              />

              {/* Popover de sugerencias ortográficas (Alt + .) */}
              {spellMenu && (
                <div
                  role="listbox"
                  aria-label="Opciones de corrección ortográfica"
                  style={{
                    left: `${spellMenu.left}px`,
                    top: `${spellMenu.top}px`,
                    transform: spellMenu.placement === 'above' ? 'translateY(-100%)' : undefined,
                  }}
                  className="absolute z-30 w-[304px] overflow-hidden border border-[#FF4D6D]/55 bg-surface shadow-2xl hex-clip-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border bg-deep/90 px-3 py-1.5 text-[11px] font-mono">
                    <span className="truncate font-semibold text-[#FF7A90]">
                      {spellMenu.noErrorAtCursor
                        ? 'Ortografía'
                        : `Corrección: «${spellMenu.word}»`}
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setSpellMenu(null)
                        textareaRef.current?.focus()
                      }}
                      className="text-text-muted hover:text-gold"
                      aria-label="Cerrar sugerencias"
                    >
                      ✕
                    </button>
                  </div>

                  {spellMenu.noErrorAtCursor ? (
                    <div className="space-y-2 p-3 text-xs text-text-secondary">
                      <p>No hay un error ortográfico bajo el cursor.</p>
                      {spellingErrors.length > 0 ? (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            jumpToNextSpellingError(true)
                          }}
                          className="inline-flex w-full items-center justify-between border border-gold/45 bg-gold/10 px-2.5 py-1.5 font-mono text-[11px] text-gold-light hover:bg-gold/20"
                        >
                          <span>Ir al siguiente error ({spellingErrors.length})</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      ) : (
                        <p className="font-mono text-[11px] text-cyan">Documento sin errores detectados.</p>
                      )}
                    </div>
                  ) : (
                    <>
                      {spellMenu.suggestions.length > 0 ? (
                        <div className="max-h-56 overflow-y-auto py-1">
                          {spellMenu.suggestions.map((sugg, idx) => {
                            const active = idx === spellMenu.activeIndex
                            return (
                              <button
                                key={`${sugg}-${idx}`}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onMouseEnter={() =>
                                  setSpellMenu((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                                }
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  applySpellingSuggestion(sugg)
                                }}
                                className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                                  active
                                    ? 'bg-gold/20 text-gold-light'
                                    : 'text-text-primary hover:bg-elevated'
                                }`}
                              >
                                <span className="font-medium">{sugg}</span>
                                <kbd className="border border-border-light bg-abyss px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                                  {idx + 1}
                                </kbd>
                              </button>
                            )
                          })}
                        </div>
                      ) : (
                        <div className="px-3 py-2.5 text-xs text-text-muted">
                          No se encontraron sugerencias automáticas.
                        </div>
                      )}

                      <div className="border-t border-border bg-deep/70 p-1.5">
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            handleIgnoreSpellingWord(spellMenu.word)
                          }}
                          className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-[11px] font-mono text-cyan hover:bg-elevated"
                        >
                          <BookPlus size={13} aria-hidden="true" />
                          <span className="truncate">Añadir «{spellMenu.word}» al diccionario</span>
                        </button>
                        <div className="px-2 pt-1 text-[10px] font-mono text-text-muted">
                          ↑↓ mover · Enter o 1–7 aplicar · Esc cerrar
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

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
          {spellEnabled && spellLoaded && (
            <>
              {spellingErrors.length > 0 ? (
                <button
                  type="button"
                  onClick={() => jumpToNextSpellingError(true)}
                  className="inline-flex items-center gap-1 border border-[#FF4D6D]/45 bg-[#FF4D6D]/12 px-2 py-0.5 text-[#FF8FA3] hover:bg-[#FF4D6D]/22 transition-colors"
                  title="Saltar al siguiente error ortográfico"
                >
                  <AlertCircle size={12} aria-hidden="true" />
                  <span>
                    {spellingErrors.length}{' '}
                    {spellingErrors.length === 1 ? 'error ortográfico' : 'errores ortográficos'}
                  </span>
                </button>
              ) : (
                <span className="text-cyan/80">Ortografía OK</span>
              )}
              {activeSpellingError && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    openSpellMenuForError(activeSpellingError)
                  }}
                  className="inline-flex items-center gap-1 border border-gold/50 bg-gold/15 px-2 py-0.5 text-gold-light hover:bg-gold/25 transition-colors"
                >
                  <span>Corregir «{activeSpellingError.word}» (Alt+.)</span>
                </button>
              )}
            </>
          )}
          {uploadingDrop && <span className="text-gold">Subiendo imagen...</span>}
        </div>
        <span className="hidden sm:inline">
          Alt+. corregir · Tab alternar vista · Esc salir pantalla completa · Ctrl+S guardar · [[ wikilink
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
