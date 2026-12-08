import { API_BASE_URL } from '../config/api'

async function request(path) {
  const res = await fetch(`${API_BASE_URL}${path}`)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.success) {
    throw new Error(json.error || json.message || `Error ${res.status} al consultar la API`)
  }
  return json.data
}

function unwrapSingle(data) {
  return Array.isArray(data) ? data[0] ?? null : data ?? null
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
