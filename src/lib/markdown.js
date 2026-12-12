import { STORAGE_PUBLIC_BASE } from '../config/api'
import { getRouteForEntry } from './mapping'

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function isSafeUrl(url) {
  if (!url) return false
  const trimmed = url.trim()
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//')
  return /^https?:\/\//i.test(trimmed)
}

function extractFilename(urlOrPath) {
  if (!urlOrPath) return ''
  const clean = urlOrPath.split('?')[0].split('#')[0]
  return clean.split('/').pop()?.toLowerCase() || ''
}

function slugifyHeading(text) {
  const base = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\[\[([^|\]]+)\|?[^\]]*\]\]/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
  return base || 'seccion'
}

function cleanHeadingLabel(raw) {
  return raw
    .replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => (alias || target).trim())
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim()
}

function resolveWikilink(rawTitle, notesIndex) {
  if (!notesIndex?.length) return null
  const [target] = rawTitle.split('|')
  const clean = target.replace(/\s*\p{Emoji}/gu, '').trim().toLowerCase()
  const exact = target.trim().toLowerCase()

  const match = notesIndex.find((n) => {
    const t = (n.title || '').trim().toLowerCase()
    const tClean = (n.title || '').replace(/\s*\p{Emoji}/gu, '').trim().toLowerCase()
    const s = (n.slug || '').trim().toLowerCase()
    return t === exact || tClean === clean || s === exact
  })

  return match ? getRouteForEntry(match) : null
}

function resolveObsidianImage(rawRef, note) {
  const cleaned = rawRef.replace(/\\\|/g, '|')
  const [rawFilename, rawWidth] = cleaned.split('|').map((s) => s.trim())
  if (!rawFilename) return null

  const targetName = extractFilename(rawFilename)
  const candidates = [note?.cover_image, ...(Array.isArray(note?.images) ? note.images : [])].filter(
    Boolean
  )
  const matchedUrl = candidates.find((u) => extractFilename(u) === targetName)

  if (matchedUrl) {
    return { url: matchedUrl, alt: rawFilename, width: rawWidth }
  }

  const slugFolder = (note?.slug || '').trim().toLowerCase()
  const kingdomFolder = note?.categoria?.includes('-') ? note.categoria.split('-')[1] : ''
  const folder =
    slugFolder && targetName.startsWith(slugFolder)
      ? slugFolder
      : note?.categoria === 'reino'
        ? slugFolder || 'general'
        : kingdomFolder || slugFolder || 'general'

  return {
    url: `${STORAGE_PUBLIC_BASE}/${encodeURIComponent(folder)}/${encodeURIComponent(rawFilename)}`,
    alt: rawFilename,
    width: rawWidth,
  }
}

function formatInline(rawText, notesIndex) {
  const tokens = []
  const pushToken = (html) => {
    const key = `\u0000TOK${tokens.length}\u0000`
    tokens.push(html)
    return key
  }

  let working = rawText.replace(/\[\[([^\]]+)\]\]/g, (_, inner) => {
    const [displayRaw] = inner.split('|')
    const label = escapeHtml(displayRaw.trim())
    const href = resolveWikilink(inner, notesIndex)
    if (href && isSafeUrl(href)) {
      return pushToken(`<a href="${escapeHtml(href)}">${label}</a>`)
    }
    return pushToken(`<strong>${label}</strong>`)
  })

  working = working.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, labelRaw, urlRaw) => {
    const label = escapeHtml(labelRaw.trim())
    const url = urlRaw.trim()
    if (!isSafeUrl(url)) return label
    const external = /^https?:\/\//i.test(url)
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : ''
    return pushToken(`<a href="${escapeHtml(url)}"${attrs}>${label}</a>`)
  })

  let escaped = escapeHtml(working)
  escaped = escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')

  // eslint-disable-next-line no-control-regex
  return escaped.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] ?? '')
}

function buildFigureHtml(url, alt, width) {
  if (!isSafeUrl(url)) return ''
  const safeAlt = escapeHtml((alt || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim())
  const widthNum = Number(width)
  const imgStyle =
    Number.isFinite(widthNum) && widthNum > 40 && widthNum <= 800
      ? ` style="max-width:${widthNum}px;margin-inline:auto;"`
      : ''

  return `<figure class="lore-figure"><img src="${escapeHtml(url)}" alt="${safeAlt}" loading="lazy" decoding="async"${imgStyle} /></figure>`
}

export function parseMarkdown(md, notesIndex = [], options = {}) {
  if (!md) return { html: '', headings: [], segments: [] }

  const { note = null, skipHeroCover = false } = options
  const heroFilename = skipHeroCover ? extractFilename(note?.cover_image) : ''

  const lines = md.split('\n')
  let html = ''
  let segmentHtml = ''
  const segments = []
  let inList = null
  let para = []
  let isFirstContentLine = true
  const headings = []
  const slugCounts = new Map()

  const appendHtml = (chunk) => {
    if (!chunk) return
    html += chunk
    segmentHtml += chunk
  }

  const flushSegment = () => {
    if (segmentHtml) {
      segments.push({ type: 'html', html: segmentHtml })
      segmentHtml = ''
    }
  }

  const flushPara = () => {
    if (para.length) {
      appendHtml(`<p>${formatInline(para.join(' '), notesIndex)}</p>`)
      para = []
    }
  }

  const closeList = () => {
    if (inList) {
      appendHtml(`</${inList}>`)
      inList = null
    }
  }

  for (const raw of lines) {
    const line = raw.trim()

    if (line === '') {
      flushPara()
      closeList()
      continue
    }

    const mapEmbedMatch = line.match(/^!?\[(map2d|map3d|globe)\]\(([^)]+)\)$/i)
    if (mapEmbedMatch) {
      flushPara()
      closeList()
      flushSegment()
      const rawTag = mapEmbedMatch[1].toLowerCase()
      const rawArg = mapEmbedMatch[2].trim()
      const [targetPart, ...flags] = rawArg.split('|').map((s) => s.trim())
      const hasNoBg = flags.some((f) => {
        const low = f.toLowerCase()
        return low === 'nobg' || low === 'bg=false' || low === 'background=false'
      })
      segments.push({
        type: 'map-embed',
        mode: rawTag === 'map2d' ? '2d' : '3d',
        target: targetPart,
        showBackground: !hasNoBg,
      })
      isFirstContentLine = false
      continue
    }

    const mdImgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
    if (mdImgMatch) {
      flushPara()
      closeList()
      const [, alt, url] = mdImgMatch
      if (isFirstContentLine && heroFilename && extractFilename(url) === heroFilename) {
        isFirstContentLine = false
        continue
      }
      isFirstContentLine = false
      appendHtml(buildFigureHtml(url.trim(), alt))
      continue
    }

    const obsidianImgMatch = line.match(/^!\[\[([^\]]+)\]\]$/)
    if (obsidianImgMatch) {
      flushPara()
      closeList()
      const resolved = resolveObsidianImage(obsidianImgMatch[1], note)
      if (resolved) {
        if (
          isFirstContentLine &&
          heroFilename &&
          extractFilename(resolved.url) === heroFilename
        ) {
          isFirstContentLine = false
          continue
        }
        appendHtml(buildFigureHtml(resolved.url, resolved.alt, resolved.width))
      }
      isFirstContentLine = false
      continue
    }

    isFirstContentLine = false

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      flushPara()
      closeList()
      const level = headingMatch[1].length
      const rawTitle = headingMatch[2].trim()
      const label = cleanHeadingLabel(rawTitle)
      const baseSlug = slugifyHeading(label)
      const count = (slugCounts.get(baseSlug) || 0) + 1
      slugCounts.set(baseSlug, count)
      const id = count === 1 ? baseSlug : `${baseSlug}-${count}`

      headings.push({ id, level, text: label })
      appendHtml(`<h${level} id="${escapeHtml(id)}">${formatInline(rawTitle, notesIndex)}</h${level}>`)
      continue
    }

    if (line.startsWith('> ')) {
      flushPara()
      closeList()
      appendHtml(`<blockquote>${formatInline(line.slice(2), notesIndex)}</blockquote>`)
      continue
    }
    if (line === '---') {
      flushPara()
      closeList()
      appendHtml('<hr/>')
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      flushPara()
      if (inList !== 'ul') {
        closeList()
        appendHtml('<ul>')
        inList = 'ul'
      }
      appendHtml(`<li>${formatInline(line.replace(/^[-*]\s+/, ''), notesIndex)}</li>`)
      continue
    }
    if (/^\d+\.\s+/.test(line)) {
      flushPara()
      if (inList !== 'ol') {
        closeList()
        appendHtml('<ol>')
        inList = 'ol'
      }
      appendHtml(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''), notesIndex)}</li>`)
      continue
    }

    para.push(line)
  }

  flushPara()
  closeList()
  flushSegment()
  return { html, headings, segments }
}

export function mdToHtml(md, notesIndex = [], options = {}) {
  return parseMarkdown(md, notesIndex, options).html
}
