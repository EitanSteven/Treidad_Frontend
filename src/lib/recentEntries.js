const STORAGE_KEY = 'treidad_recent_entries'
export const MAX_RECENT_ENTRIES = 6

function sanitizeEntry(note) {
  return {
    id: note.id,
    slug: note.slug ?? null,
    title: note.title,
    categoria: note.categoria ?? null,
    resumen: note.resumen ?? null,
    nivel: note.nivel ?? null,
    cover_image: note.cover_image ?? null,
  }
}

export function getRecentEntries() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && item.id != null && item.title)
      .slice(0, MAX_RECENT_ENTRIES)
  } catch {
    return []
  }
}

export function recordRecentEntry(note) {
  if (typeof window === 'undefined') return []
  if (
    !note ||
    note.id == null ||
    !note.title ||
    note.categoria === 'test' ||
    note.categoria === 'map' ||
    note.categoria === 'map-config'
  ) {
    return getRecentEntries()
  }

  const nextEntry = sanitizeEntry(note)
  const existing = getRecentEntries().filter(
    (item) => String(item.id) !== String(nextEntry.id)
  )
  const updated = [nextEntry, ...existing].slice(0, MAX_RECENT_ENTRIES)

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignorar errores de almacenamiento (modo privado o cuota excedida)
  }

  return updated
}

export function removeRecentEntry(noteId) {
  if (typeof window === 'undefined' || noteId == null) return []
  const updated = getRecentEntries().filter((item) => String(item.id) !== String(noteId))
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignorar errores de almacenamiento
  }
  return updated
}
