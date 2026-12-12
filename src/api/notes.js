import { API_BASE_URL } from '../config/api'

function createWakeupError(message) {
  const err = new Error(message || 'Failed to fetch')
  err.isWakeupError = true
  return err
}

async function request(path, options = {}) {
  const { method = 'GET', body, token, isFormData = false } = options
  const headers = {}

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  let res
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    })
  } catch (err) {
    throw createWakeupError(err?.message)
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw createWakeupError(`El servidor respondió con estado ${res.status}`)
  }

  const json = await res.json().catch(() => ({}))
  const isSuccess = json.success ?? json.succes
  if (!res.ok || !isSuccess) {
    const err = new Error(json.error || json.message || `Error ${res.status} al consultar la API`)
    err.status = res.status
    throw err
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

export function loginWriter({ email, password }) {
  return request('/users/login', {
    method: 'POST',
    body: { email, password },
  })
}

export function createNote(noteData, token) {
  return request('/notes/note', {
    method: 'POST',
    body: noteData,
    token,
  })
}

export function updateNote(noteId, noteData, token) {
  return request(`/notes/note/${noteId}`, {
    method: 'PUT',
    body: noteData,
    token,
  })
}

export function deleteNote(noteId, token) {
  return request(`/notes/note/${noteId}`, {
    method: 'DELETE',
    token,
  })
}

export function fetchImages(folder, token) {
  const query = folder ? `?folder=${encodeURIComponent(folder)}` : ''
  return request(`/images${query}`, { token })
}

export function uploadImage({ file, folder }, token) {
  const formData = new FormData()
  if (folder) {
    formData.append('folder', folder)
  }
  formData.append('image', file)
  return request('/images', {
    method: 'POST',
    body: formData,
    token,
    isFormData: true,
  })
}

export function deleteImage(path, token) {
  return request(`/images?path=${encodeURIComponent(path)}`, {
    method: 'DELETE',
    token,
  })
}
