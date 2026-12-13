import { DEFAULT_ATMOSPHERE_LAYER } from '../math/atmosphere.js'
import { getRouteForEntry } from './mapping.js'

/**
 * Prefixes relative `/maps/...` fallback assets with Vite's BASE_URL (e.g. `/Treidad_Frontend/` in prod).
 */
export function resolveMapImageUrl(url) {
  if (!url || typeof url !== 'string') return ''
  const trimmed = url.trim()
  if (!trimmed.startsWith('/maps/')) return trimmed
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '')
  return `${base}${trimmed}`
}

export const DEFAULT_BALANCES_CONFIG = {
  fixed: [
    {
      id: 'balance-fixed-1',
      name: 'Brecha del Vórtice',
      lon: -24,
      lat: 4,
      size: 0.14,
      funnelHeight: 0.24,
      intensity: 1.0,
    },
  ],
  occasional: {
    enabled: true,
    spawnIntervalSec: 3.5,
    maxConcurrent: 4,
    minSize: 0.07,
    maxSize: 0.16,
    durationSec: 6.5,
    funnelHeight: 0.22,
    showZoneOverlay: true,
    breachZoneDataUrl: '',
  },
}

export const DEFAULT_MAP_CONFIG = {
  version: 1,
  id: 'map-cfg-treidad',
  noteId: null,
  isPersisted: false,
  mapType: 'globe-3d',
  title: 'Globo de Treidad',
  slug: 'mapa-treidad',
  resumen: 'Planeta completo de Treidad con proyección esférica, atmósfera térmica y Balances.',
  mapImageUrl: resolveMapImageUrl('/maps/treidad-map.png'),
  cosmosBackgroundUrl: '',
  cosmosOpacity: 0.48,
  projection: 'azimuthal-equal-area',
  transform: {
    centerLon: 0,
    centerLat: 6,
    scaleX: 1.08,
    scaleY: 1.08,
    rotationDeg: 0,
    edgeFeather: 0.045,
    crop: { x: 0.0, y: 0.02, w: 0.61, h: 0.96 },
  },
  globeStyle: {
    fillColor: '#5B9882',
    atmosphereColor: '#4FE3D4',
    graticuleOpacity: 0.14,
  },
  atmosphereLayers: [{ ...DEFAULT_ATMOSPHERE_LAYER }],
  balances: DEFAULT_BALANCES_CONFIG,
}

export const DEFAULT_2D_MAP_CONFIG = {
  version: 1,
  id: 'map-cfg-ciudad-demo',
  noteId: null,
  isPersisted: false,
  mapType: 'flat-2d',
  title: 'Ciudadela de Lyca (Plano 2D)',
  slug: 'mapa-ciudad-lyca',
  resumen: 'Plano urbano 2D de ejemplo para ciudades, fortalezas y continentes sin esfera.',
  mapImageUrl: resolveMapImageUrl('/maps/ciudad-lyca-demo.svg'),
}

export function slugifyMapTitle(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

export function createNewMapConfig({
  title,
  mapType = 'flat-2d',
  mapImageUrl = resolveMapImageUrl('/maps/ciudad-lyca-demo.svg'),
  existingMaps = [],
}) {
  const cleanTitle =
    (title || '').trim() || (mapType === 'globe-3d' ? 'Nuevo Globo 3D' : 'Nuevo Mapa 2D')
  const baseSlug = slugifyMapTitle(cleanTitle) || (mapType === 'globe-3d' ? 'globo' : 'mapa-2d')
  const taken = new Set(existingMaps.map((m) => m.slug))
  let slug = baseSlug.startsWith('mapa-') ? baseSlug : `mapa-${baseSlug}`
  let counter = 2
  while (taken.has(slug)) {
    slug = `${baseSlug.startsWith('mapa-') ? baseSlug : `mapa-${baseSlug}`}-${counter}`
    counter += 1
  }

  const id = `local-map-cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  if (mapType === 'flat-2d') {
    return {
      version: 1,
      id,
      noteId: null,
      isPersisted: false,
      mapType: 'flat-2d',
      title: cleanTitle,
      slug,
      resumen: 'Mapa 2D interactivo para ciudad, región o continente.',
      mapImageUrl: resolveMapImageUrl(mapImageUrl) || resolveMapImageUrl('/maps/ciudad-lyca-demo.svg'),
    }
  }

  return {
    ...DEFAULT_MAP_CONFIG,
    id,
    noteId: null,
    isPersisted: false,
    mapType: 'globe-3d',
    title: cleanTitle,
    slug,
    resumen: 'Globo 3D interactivo de Treidad.',
    mapImageUrl: resolveMapImageUrl(mapImageUrl) || resolveMapImageUrl('/maps/treidad-map.png'),
    atmosphereLayers: [{ ...DEFAULT_ATMOSPHERE_LAYER, id: `atmo-layer-${Date.now()}` }],
    balances: {
      fixed: [],
      occasional: { ...DEFAULT_BALANCES_CONFIG.occasional },
    },
  }
}

export function extractJsonFromMarkdown(contentMd) {
  if (!contentMd || typeof contentMd !== 'string') return null
  const fencedMatch = contentMd.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fencedMatch ? fencedMatch[1].trim() : contentMd.trim()
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) return null
  try {
    return JSON.parse(candidate)
  } catch {
    return null
  }
}

export function serializeTerritoryNote(territory) {
  const linked = territory.linkedNote
    ? {
        id: territory.linkedNote.id,
        slug: territory.linkedNote.slug || '',
        title: territory.linkedNote.title || '',
        categoria: territory.linkedNote.categoria || '',
        resumen: territory.linkedNote.resumen || '',
        route: territory.linkedNote.route || getRouteForEntry(territory.linkedNote) || null,
      }
    : null

  const payload = {
    version: 1,
    mapSlug: territory.mapSlug || 'mapa-treidad',
    linkedNote: linked,
    style: {
      fillColor: territory.style?.fillColor || '#D4A843',
      noFill: Boolean(territory.style?.noFill),
      borderColor: territory.style?.borderColor || '#F0D78C',
      borderWidth: territory.style?.borderWidth ?? 2,
      fillOpacity: territory.style?.fillOpacity ?? 0.26,
      hoverOpacity: territory.style?.hoverOpacity ?? 0.54,
    },
    labelAnchor: territory.labelAnchor || null,
    polygons: territory.polygons || [],
  }

  return {
    title: territory.title || 'Territorio sin nombre',
    slug: territory.slug || `mapa-${slugifyMapTitle(territory.title) || 'territorio'}`,
    categoria: 'map',
    resumen: territory.resumen || null,
    cover_image: territory.cover_image || null,
    content_md: `\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\``,
  }
}

export function serializeMapConfigNote(config, runtime = {}) {
  const mapType = config.mapType || 'globe-3d'
  let payload

  if (mapType === 'flat-2d') {
    payload = {
      version: 1,
      mapType: 'flat-2d',
      mapImageUrl: config.mapImageUrl,
    }
  } else {
    const layers = (config.atmosphereLayers || [{ ...DEFAULT_ATMOSPHERE_LAYER }]).map((layer) => {
      const canvas = runtime.atmosphereCanvases?.[layer.id]
      return {
        ...layer,
        densityDataUrl: canvas ? canvas.toDataURL('image/png') : layer.densityDataUrl || '',
      }
    })
    const zoneCanvas = runtime.breachZoneCanvas
    const occasional = {
      ...(config.balances?.occasional || DEFAULT_BALANCES_CONFIG.occasional),
      breachZoneDataUrl: zoneCanvas
        ? zoneCanvas.toDataURL('image/png')
        : config.balances?.occasional?.breachZoneDataUrl || '',
    }

    payload = {
      version: 1,
      mapType: 'globe-3d',
      mapImageUrl: config.mapImageUrl,
      cosmosBackgroundUrl: config.cosmosBackgroundUrl || '',
      cosmosOpacity: config.cosmosOpacity ?? 0.48,
      projection: config.projection || 'azimuthal-equal-area',
      transform: config.transform,
      globeStyle: config.globeStyle,
      atmosphereLayers: layers,
      balances: {
        fixed: config.balances?.fixed || [],
        occasional,
      },
    }
  }

  return {
    title: config.title || (mapType === 'flat-2d' ? 'Mapa 2D' : 'Globo de Treidad'),
    slug: config.slug || 'mapa-treidad',
    categoria: 'map-config',
    resumen:
      config.resumen ||
      (mapType === 'flat-2d'
        ? 'Configuración de mapa 2D interactivo.'
        : 'Configuración de proyección, recorte, atmósfera y balances del globo.'),
    cover_image: config.mapImageUrl || null,
    content_md: `\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\``,
  }
}

export function parseMapConfigNote(note) {
  if (!note) return null
  const parsed = extractJsonFromMarkdown(note.content_md) || {}
  const mapType = parsed.mapType || 'globe-3d'

  if (mapType === 'flat-2d') {
    return {
      version: parsed.version || 1,
      id: String(note.id),
      noteId: note.id,
      isPersisted: true,
      mapType: 'flat-2d',
      title: note.title || 'Mapa 2D',
      slug: note.slug || slugifyMapTitle(note.title) || 'mapa-2d',
      resumen: note.resumen || '',
      mapImageUrl: resolveMapImageUrl(
        parsed.mapImageUrl || note.cover_image || DEFAULT_2D_MAP_CONFIG.mapImageUrl
      ),
    }
  }

  return {
    ...DEFAULT_MAP_CONFIG,
    version: parsed.version || 1,
    id: String(note.id),
    noteId: note.id,
    isPersisted: true,
    mapType: 'globe-3d',
    title: note.title || 'Globo 3D',
    slug: note.slug || slugifyMapTitle(note.title) || 'mapa-treidad',
    resumen: note.resumen || '',
    mapImageUrl: resolveMapImageUrl(
      parsed.mapImageUrl || note.cover_image || DEFAULT_MAP_CONFIG.mapImageUrl
    ),
    cosmosBackgroundUrl: parsed.cosmosBackgroundUrl || '',
    cosmosOpacity: parsed.cosmosOpacity ?? DEFAULT_MAP_CONFIG.cosmosOpacity,
    projection: parsed.projection || DEFAULT_MAP_CONFIG.projection,
    transform: {
      ...DEFAULT_MAP_CONFIG.transform,
      ...(parsed.transform || {}),
      crop: {
        ...DEFAULT_MAP_CONFIG.transform.crop,
        ...(parsed.transform?.crop || {}),
      },
    },
    globeStyle: {
      ...DEFAULT_MAP_CONFIG.globeStyle,
      ...(parsed.globeStyle || {}),
    },
    atmosphereLayers: Array.isArray(parsed.atmosphereLayers)
      ? parsed.atmosphereLayers
      : [{ ...DEFAULT_ATMOSPHERE_LAYER }],
    balances: {
      fixed: Array.isArray(parsed.balances?.fixed) ? parsed.balances.fixed : [],
      occasional: {
        ...DEFAULT_BALANCES_CONFIG.occasional,
        ...(parsed.balances?.occasional || {}),
      },
    },
  }
}

const NO_BG_FLAGS = new Set(['nobg', 'nofondo', 'bg=false', 'bg=0', 'background=false', 'fondo=false'])
const NO_BALANCES_FLAGS = new Set([
  'nobalances',
  'nobrechas',
  'sinbalances',
  'sinbrechas',
  'balances=false',
  'balances=0',
  'brechas=false',
  'brechas=0',
])
const NO_ATMO_FLAGS = new Set([
  'noatmo',
  'noatmosphere',
  'noatmosfera',
  'sinatmo',
  'sinatmosphere',
  'sinatmosfera',
  'atmo=false',
  'atmo=0',
  'atmosphere=false',
  'atmosphere=0',
  'atmosfera=false',
  'atmosfera=0',
])

export function parseMapEmbedFlags(flags = []) {
  let showBackground = true
  let showBalances = true
  let showAtmosphere = true

  for (const raw of flags) {
    const subTokens = String(raw || '')
      .replace(/\\\|/g, '|')
      .split(/[\s,&]+/)
    for (const token of subTokens) {
      const normalized = token.trim().toLowerCase().replace(/[-_]/g, '')
      if (!normalized) continue
      if (NO_BG_FLAGS.has(normalized)) {
        showBackground = false
      } else if (NO_BALANCES_FLAGS.has(normalized)) {
        showBalances = false
      } else if (NO_ATMO_FLAGS.has(normalized)) {
        showAtmosphere = false
      }
    }
  }

  return { showBackground, showBalances, showAtmosphere }
}

/**
 * Parses `[map2d|map3d|globe](target|flag1|flag2)` descriptor into mode, target slug, and visibility flags.
 */
export function parseMapEmbedDescriptor(rawTag, rawArg) {
  const cleanTag = String(rawTag || '').toLowerCase()
  const cleanedArg = String(rawArg || '')
    .trim()
    .replace(/\\\|/g, '|')
  const [targetPart, ...flags] = cleanedArg.split('|').map((s) => s.trim())
  const parsedFlags = parseMapEmbedFlags(flags)
  return {
    type: 'map-embed',
    mode: cleanTag === 'map2d' ? '2d' : '3d',
    target: targetPart,
    ...parsedFlags,
  }
}

export function parseMarkdownMapBlocks(md) {
  if (!md || typeof md !== 'string') return []
  const lines = md.split('\n')
  const blocks = []
  let buffer = []

  const flushMd = () => {
    const text = buffer.join('\n').trim()
    if (text) blocks.push({ type: 'markdown', text })
    buffer = []
  }

  for (const raw of lines) {
    const line = raw.trim()
    const match = line.match(/^!?\[(map2d|map3d|globe)\]\(([^)]+)\)$/i)
    if (match) {
      flushMd()
      blocks.push(parseMapEmbedDescriptor(match[1], match[2]))
      continue
    }
    buffer.push(raw)
  }

  flushMd()
  return blocks
}

export function resolveMapFromTarget(target, mapsList = []) {
  if (!target || !Array.isArray(mapsList) || mapsList.length === 0) return null
  const clean = target.trim().replace(/\/+$/, '')

  const urlMatch = clean.match(/\/(?:notes|maps|map)\/([^/?#]+)$/i)
  const key = (urlMatch ? urlMatch[1] : clean).trim().toLowerCase()

  return (
    mapsList.find(
      (m) =>
        String(m.id || '').toLowerCase() === key ||
        String(m.noteId || '').toLowerCase() === key ||
        String(m.slug || '').toLowerCase() === key ||
        String(m.title || '').toLowerCase() === key
    ) || null
  )
}

export function parseTerritoryNote(note, notesIndex = []) {
  const parsed = extractJsonFromMarkdown(note?.content_md) || {}
  const liveLinked =
    (parsed.linkedNote?.id != null &&
      notesIndex.find((n) => String(n.id) === String(parsed.linkedNote.id))) ||
    notesIndex.find(
      (n) =>
        String(n.id) === String(note?.resumen) ||
        n.slug === note?.resumen ||
        n.title?.toLowerCase() === note?.resumen?.toLowerCase()
    ) ||
    parsed.linkedNote ||
    null

  return {
    id: String(note?.id ?? `local-${Math.random().toString(36).slice(2, 8)}`),
    noteId: note?.id ?? null,
    isPersisted: Boolean(note?.id && !String(note.id).startsWith('local-')),
    title: note?.title || 'Territorio',
    slug: note?.slug || 'territorio',
    categoria: note?.categoria || 'map',
    resumen: note?.resumen || liveLinked?.resumen || '',
    cover_image: note?.cover_image || '',
    mapSlug: parsed.mapSlug || 'mapa-treidad',
    linkedNote: liveLinked,
    style: {
      fillColor: parsed.style?.fillColor || '#D4A843',
      noFill: Boolean(parsed.style?.noFill),
      borderColor: parsed.style?.borderColor || '#F0D78C',
      borderWidth: parsed.style?.borderWidth ?? 2,
      fillOpacity: parsed.style?.fillOpacity ?? 0.26,
      hoverOpacity: parsed.style?.hoverOpacity ?? 0.54,
    },
    labelAnchor: parsed.labelAnchor || null,
    polygons: Array.isArray(parsed.polygons) ? parsed.polygons : [],
  }
}
