import nspell from 'nspell'
import affUrl from '../assets/dictionaries/es.aff?url'
import dicUrl from '../assets/dictionaries/es.dic?url'

const CUSTOM_DICT_STORAGE_KEY = 'treidad_custom_dictionary_v1'

const BASE_LORE_TERMS = [
  'treidad',
  'wior',
  'aher',
  'whar',
  'acnil',
  'leim',
  'sylvar',
  'antimia',
  'thornel',
  'nyssavel',
  'ophiora',
  'vilmar',
  'sedafona',
  'ascende',
  'acostring',
  'obsidian',
  'markdown',
  'wikilink',
  'wikilinks',
  'map2d',
  'map3d',
  'nobg',
  'noatmo',
  'nobrechas',
  'lyca',
]

let spellInstance = null
let loadPromise = null
const checkCache = new Map()

function foldAccents(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function readStoredCustomWords() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_DICT_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((w) => typeof w === 'string' && w.trim()) : []
  } catch {
    return []
  }
}

function saveStoredCustomWords(words) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CUSTOM_DICT_STORAGE_KEY, JSON.stringify(words))
  } catch {
    // Ignorar errores de cuota/almacenamiento
  }
}

export function getCustomDictionaryWords() {
  return readStoredCustomWords()
}

export function addCustomDictionaryWord(word) {
  const clean = String(word || '').trim()
  if (!clean) return readStoredCustomWords()
  const existing = readStoredCustomWords()
  const lower = clean.toLowerCase()
  if (!existing.some((w) => w.toLowerCase() === lower)) {
    const next = [...existing, clean]
    saveStoredCustomWords(next)
    if (spellInstance) {
      spellInstance.add(clean)
      spellInstance.add(lower)
    }
    checkCache.clear()
    return next
  }
  return existing
}

export async function loadSpanishSpellchecker() {
  if (spellInstance) return spellInstance
  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    const [affRes, dicRes] = await Promise.all([fetch(affUrl), fetch(dicUrl)])
    if (!affRes.ok || !dicRes.ok) {
      throw new Error('No se pudo cargar el diccionario ortográfico en español.')
    }
    const [affText, dicText] = await Promise.all([affRes.text(), dicRes.text()])
    const instance = nspell(affText, dicText)

    for (const term of BASE_LORE_TERMS) {
      instance.add(term)
      instance.add(term.charAt(0).toUpperCase() + term.slice(1))
    }
    for (const custom of readStoredCustomWords()) {
      instance.add(custom)
      instance.add(custom.toLowerCase())
    }

    spellInstance = instance
    checkCache.clear()
    return instance
  })().catch((err) => {
    loadPromise = null
    throw err
  })

  return loadPromise
}

export function isSpellcheckerReady() {
  return Boolean(spellInstance)
}

export function buildLoreAllowedSet(notesIndex = []) {
  const set = new Set(BASE_LORE_TERMS)
  for (const w of readStoredCustomWords()) {
    set.add(w.toLowerCase())
  }
  for (const note of notesIndex || []) {
    if (note?.title) {
      const tokens = String(note.title).match(/\p{L}{2,}/gu) || []
      for (const tok of tokens) {
        set.add(tok.toLowerCase())
      }
    }
    if (note?.slug) {
      const slugParts = String(note.slug).split(/[^a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ]+/)
      for (const part of slugParts) {
        if (part.length >= 2) set.add(part.toLowerCase())
      }
    }
  }
  return set
}

function collectIgnoredRanges(text) {
  const ranges = []
  const addMatches = (regex) => {
    regex.lastIndex = 0
    let m
    while ((m = regex.exec(text)) !== null) {
      ranges.push([m.index, m.index + m[0].length])
      if (m[0].length === 0) regex.lastIndex += 1
    }
  }

  // Bloques de código y código inline
  addMatches(/```[\s\S]*?(?:```|$)/g)
  addMatches(/`[^`\n]+`/g)
  // Etiquetas de incrustación de mapas [map2d](...) / [map3d](...)
  addMatches(/!?\[(?:map2d|map3d|globe)\]\([^)\n]+\)/gi)
  // Imágenes Obsidian ![[...]]
  addMatches(/!\[\[[^\]]+\]\]/g)
  // Parte destino/URL de enlaces e imágenes Markdown: [label](url) -> ignorar solo (url)
  addMatches(/\]\([^)\n]+\)/g)
  // URLs sueltas, colores hex y etiquetas HTML
  addMatches(/https?:\/\/[^\s)]+/gi)
  addMatches(/#[0-9a-fA-F]{3,8}\b/g)
  addMatches(/<\/?[a-zA-Z][^>\n]*>/g)

  if (ranges.length <= 1) return ranges
  ranges.sort((a, b) => a[0] - b[0])
  const merged = [ranges[0]]
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1]
    const curr = ranges[i]
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1])
    } else {
      merged.push(curr)
    }
  }
  return merged
}

function isInsideRanges(start, end, ranges) {
  let lo = 0
  let hi = ranges.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const [rStart, rEnd] = ranges[mid]
    if (start >= rStart && end <= rEnd) return true
    if (start < rEnd && end > rStart) return true
    if (end <= rStart) hi = mid - 1
    else lo = mid + 1
  }
  return false
}

function isWordCorrect(word, loreAllowedSet) {
  if (!spellInstance || !word) return true
  if (word.length < 2) return true
  // Ignorar siglas en mayúsculas completas (e.g., HTML, CSS, RPG)
  if (word.length >= 2 && word === word.toUpperCase() && word !== word.toLowerCase()) {
    return true
  }

  const lower = word.toLowerCase()
  if (loreAllowedSet?.has(lower)) return true

  if (checkCache.has(word)) return checkCache.get(word)

  let ok = spellInstance.correct(word)
  if (!ok && word !== lower) {
    ok = spellInstance.correct(lower)
  }

  // Palabras compuestas con guion: válidas si todas las partes lo son
  if (!ok && word.includes('-')) {
    const parts = word.split('-').filter(Boolean)
    if (parts.length > 1 && parts.every((p) => isWordCorrect(p, loreAllowedSet))) {
      ok = true
    }
  }

  if (checkCache.size > 8000) checkCache.clear()
  checkCache.set(word, ok)
  return ok
}

/**
 * Returns misspelled spans `[{ word, start, end }]` in `text` without touching Markdown syntax/URLs.
 */
export function findSpellingErrors(text, loreAllowedSet) {
  if (!spellInstance || !text) return []
  const ignored = collectIgnoredRanges(text)
  const errors = []
  const wordRegex = /\p{L}+(?:['’-]\p{L}+)*/gu
  let match

  while ((match = wordRegex.exec(text)) !== null) {
    const word = match[0]
    const start = match.index
    const end = start + word.length
    if (isInsideRanges(start, end, ignored)) continue
    if (!isWordCorrect(word, loreAllowedSet)) {
      errors.push({ word, start, end })
    }
  }

  return errors
}

function applySourceCasing(suggestion, sourceWord) {
  if (!suggestion || !sourceWord) return suggestion
  if (sourceWord.length > 1 && sourceWord === sourceWord.toUpperCase() && sourceWord !== sourceWord.toLowerCase()) {
    return suggestion.toUpperCase()
  }
  const first = sourceWord.charAt(0)
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return suggestion.charAt(0).toUpperCase() + suggestion.slice(1)
  }
  return suggestion
}

/**
 * Generates ordered Spanish suggestions, prioritizing exact accent-folded matches.
 */
export function getSpellingSuggestions(word, limit = 7) {
  if (!spellInstance || !word) return []
  const rawSuggestions = spellInstance.suggest(word)
  const lower = word.toLowerCase()
  const lowerSuggestions = word !== lower ? spellInstance.suggest(lower) : []

  const combined = []
  const seen = new Set()
  for (const s of [...rawSuggestions, ...lowerSuggestions]) {
    const cased = applySourceCasing(s, word)
    const key = cased.toLowerCase()
    if (!seen.has(key) && cased !== word) {
      seen.add(key)
      combined.push(cased)
    }
  }

  const foldedSource = foldAccents(word)
  combined.sort((a, b) => {
    const aAccentMatch = foldAccents(a) === foldedSource ? 0 : 1
    const bAccentMatch = foldAccents(b) === foldedSource ? 0 : 1
    return aAccentMatch - bAccentMatch
  })

  return combined.slice(0, limit)
}
