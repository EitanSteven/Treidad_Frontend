import { useCallback, useRef, useState } from 'react'
import {
  createNote,
  deleteNote,
  fetchAllNotes,
  fetchNoteById,
  updateNote,
} from '../api/notes'
import { AtlasContext } from './atlasContext'
import {
  DEFAULT_2D_MAP_CONFIG,
  DEFAULT_MAP_CONFIG,
  parseMapConfigNote,
  parseTerritoryNote,
  serializeMapConfigNote,
  serializeTerritoryNote,
} from './mapSchema'

export function AtlasProvider({ children }) {
  const [maps, setMaps] = useState([DEFAULT_MAP_CONFIG, DEFAULT_2D_MAP_CONFIG])
  const [territories, setTerritories] = useState([])
  const [wikiNotes, setWikiNotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const inflightRef = useRef(null)
  const allSlugsRef = useRef(new Set())

  const ensureUniqueSlug = useCallback((candidateSlug) => {
    const base = (candidateSlug || 'nota-mapa').trim().toLowerCase()
    const taken = allSlugsRef.current
    if (!taken.has(base)) return base
    let counter = 2
    while (taken.has(`${base}-${counter}`)) {
      counter += 1
    }
    return `${base}-${counter}`
  }, [])

  const reload = useCallback(async () => {
    if (inflightRef.current) return inflightRef.current

    const promise = (async () => {
      setLoading(true)
      setError('')
      try {
        const allSummaries = (await fetchAllNotes()) || []
        allSlugsRef.current = new Set(allSummaries.map((n) => (n?.slug || '').toLowerCase()).filter(Boolean))
        const regularNotes = allSummaries.filter(
          (n) =>
            n &&
            n.categoria !== 'test' &&
            n.categoria !== 'map' &&
            n.categoria !== 'map-config'
        )
        const configSummaries = allSummaries.filter((n) => n?.categoria === 'map-config')
        const territorySummaries = allSummaries.filter((n) => n?.categoria === 'map')

        const [configFulls, territoryFulls] = await Promise.all([
          Promise.all(configSummaries.map((s) => fetchNoteById(s.id).catch(() => null))),
          Promise.all(territorySummaries.map((s) => fetchNoteById(s.id).catch(() => null))),
        ])

        const parsedMaps = configFulls.filter(Boolean).map(parseMapConfigNote).filter(Boolean)
        const parsedTerritories = territoryFulls
          .filter(Boolean)
          .map((n) => parseTerritoryNote(n, regularNotes))

        setWikiNotes(regularNotes)
        setMaps(parsedMaps.length > 0 ? parsedMaps : [DEFAULT_MAP_CONFIG, DEFAULT_2D_MAP_CONFIG])
        setTerritories(parsedTerritories)
        setLoaded(true)
      } catch (err) {
        setError(err?.message || 'No se pudo cargar el Atlas desde la API.')
      } finally {
        setLoading(false)
        inflightRef.current = null
      }
    })()

    inflightRef.current = promise
    return promise
  }, [])

  const ensureLoaded = useCallback(() => {
    if (!loaded && !inflightRef.current) {
      reload()
    }
  }, [loaded, reload])

  const upsertMapInState = useCallback((updater, targetSlug) => {
    setMaps((prev) =>
      prev.map((m) => {
        if (targetSlug && m.slug !== targetSlug) return m
        return typeof updater === 'function' ? updater(m) : { ...m, ...updater }
      })
    )
  }, [])

  const addLocalMap = useCallback((newMap) => {
    setMaps((prev) => [...prev, newMap])
  }, [])

  const removeLocalMap = useCallback((slug) => {
    setMaps((prev) => prev.filter((m) => m.slug !== slug))
    setTerritories((prev) => prev.filter((t) => (t.mapSlug || 'mapa-treidad') !== slug))
  }, [])

  const saveMapToApi = useCallback(
    async (mapConfig, runtime = {}, token) => {
      const payload = serializeMapConfigNote(mapConfig, runtime)
      const oldSlug = mapConfig.slug
      if (!mapConfig.noteId) {
        payload.slug = ensureUniqueSlug(payload.slug)
      }
      const savedNote = mapConfig.noteId
        ? await updateNote(mapConfig.noteId, payload, token)
        : await createNote(payload, token)

      if (savedNote?.slug) {
        allSlugsRef.current.add(String(savedNote.slug).toLowerCase())
      }

      const hydrated = parseMapConfigNote(savedNote) || {
        ...mapConfig,
        id: String(savedNote?.id || mapConfig.id),
        noteId: savedNote?.id || mapConfig.noteId,
        slug: savedNote?.slug || payload.slug,
        isPersisted: true,
      }

      setMaps((prev) => {
        const idx = prev.findIndex((m) => m.slug === oldSlug || (hydrated.noteId && m.noteId === hydrated.noteId))
        if (idx === -1) return [...prev, hydrated]
        const copy = [...prev]
        copy[idx] = hydrated
        return copy
      })
      return hydrated
    },
    [ensureUniqueSlug]
  )

  const deleteMapFromApi = useCallback(async (mapConfig, token) => {
    if (mapConfig?.noteId) {
      await deleteNote(mapConfig.noteId, token)
    }
    const targetSlug = mapConfig?.slug
    const childTerritories = territories.filter(
      (t) => (t.mapSlug || 'mapa-treidad') === targetSlug && t.noteId
    )
    await Promise.all(childTerritories.map((t) => deleteNote(t.noteId, token).catch(() => null)))
    removeLocalMap(targetSlug)
  }, [removeLocalMap, territories])

  const addLocalTerritory = useCallback((newTerr) => {
    setTerritories((prev) => [...prev, newTerr])
  }, [])

  const updateLocalTerritory = useCallback((id, patch) => {
    setTerritories((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  }, [])

  const saveTerritoryToApi = useCallback(
    async (territory, token) => {
      const payload = serializeTerritoryNote(territory)
      if (!territory.noteId) {
        payload.slug = ensureUniqueSlug(payload.slug)
      }
      const saved = territory.noteId
        ? await updateNote(territory.noteId, payload, token)
        : await createNote(payload, token)
      if (saved?.slug) {
        allSlugsRef.current.add(String(saved.slug).toLowerCase())
      }
      const parsed = parseTerritoryNote(saved, wikiNotes)
      setTerritories((prev) =>
        prev.map((t) => (t.id === territory.id || (parsed.noteId && t.noteId === parsed.noteId) ? parsed : t))
      )
      return parsed
    },
    [ensureUniqueSlug, wikiNotes]
  )

  const deleteTerritoryFromApi = useCallback(async (territory, token) => {
    if (territory?.noteId) {
      await deleteNote(territory.noteId, token)
    }
    setTerritories((prev) => prev.filter((t) => t.id !== territory.id))
  }, [])

  return (
    <AtlasContext.Provider
      value={{
        maps,
        territories,
        wikiNotes,
        loading,
        loaded,
        error,
        ensureLoaded,
        reload,
        upsertMapInState,
        addLocalMap,
        removeLocalMap,
        saveMapToApi,
        deleteMapFromApi,
        addLocalTerritory,
        updateLocalTerritory,
        saveTerritoryToApi,
        deleteTerritoryFromApi,
      }}
    >
      {children}
    </AtlasContext.Provider>
  )
}
