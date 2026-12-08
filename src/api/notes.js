import { API_BASE_URL } from '../config/api'

function createWakeupError(message) {
  const err = new Error(message || 'Failed to fetch')
  err.isWakeupError = true
  return err
}

async function request(path) {
  let res
  try {
    res = await fetch(`${API_BASE_URL}${path}`)
  } catch (err) {
    throw createWakeupError(err?.message)
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw createWakeupError(`El servidor respondió con estado ${res.status}`)
  }

  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.success) {
    throw new Error(json.error || json.message || `Error ${res.status} al consultar la API`)
  }
  return json.data
}

function unwrapSingle(data) {
  return Array.isArray(data) ? (data[0] ?? null) : (data ?? null)
}

export function fetchAllNotes() {
  return request('/notes')
}

export function fetchNoteById(id) {
  return request(`/notes/note/${id}`).then(unwrapSingle)
}

export function fetchAsociatedNotes(slug) {
  return request(`/notes/asociated/${slug}`)
}

export function fetchKingdoms() {
  return request('/kingdoms')
}

export function fetchKingdomResources(slug, recourse) {
  return request(`/kingdoms/${slug}/${recourse}`)
}

export function fetchCharacters() {
  return request('/characters')
}

export function fetchCharacterById(id) {
  return request(`/characters/${id}`).then(unwrapSingle)
}

export function fetchMagic() {
  return request('/magic')
}

export function fetchMagicById(id) {
  return request(`/magic/${id}`).then(unwrapSingle)
}
