import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Feather,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import ObsidianEditor from '../components/ObsidianEditor'
import ImageManagerModal from '../components/ImageManagerModal'
import DeleteNoteDialog from '../components/DeleteNoteDialog'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { createNote, fetchNoteById, updateNote } from '../api/notes'
import { useAuth } from '../lib/authContext'
import { useFetch, useNotesIndex } from '../lib/hooks'
import { getRouteForEntry } from '../lib/mapping'

const CATEGORY_SUGGESTIONS = [
  'reino',
  'personaje-acnil',
  'personaje-leim',
  'personaje-sylvar',
  'personaje-antimia',
  'personaje-thornel',
  'treidad-personaje',
  'magia',
  'objeto-leim',
  'lugar-acnil',
  'fragmento',
  'fauna',
  'escena',
]

function slugify(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

function buildInitialForm(note) {
  if (!note) {
    return {
      title: '',
      slug: '',
      categoria: '',
      nivel: '',
      resumen: '',
      cover_image: '',
      images: [],
      content_md: '',
    }
  }
  return {
    title: note.title || '',
    slug: note.slug || '',
    categoria: note.categoria || '',
    nivel: note.nivel || '',
    resumen: note.resumen || '',
    cover_image: note.cover_image || '',
    images: Array.isArray(note.images) ? note.images : [],
    content_md: note.content_md || '',
  }
}

function readPendingDraft(draftKey, initial) {
  try {
    const rawDraft = window.localStorage.getItem(draftKey)
    if (!rawDraft) return null
    const parsed = JSON.parse(rawDraft)
    if (parsed && (parsed.title !== initial.title || parsed.content_md !== initial.content_md)) {
      return parsed
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
  return null
}

export default function NoteEditorPage() {
  const { id } = useParams()
  const isEditMode = Boolean(id)
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const notesIndex = useNotesIndex()

  const { data: fetchedNote, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } =
    useFetch(() => (isEditMode ? fetchNoteById(id) : Promise.resolve(null)), [id, isEditMode], {
      minLoader: false,
    })

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (isEditMode && loading) {
    return (
      <LoadingSpinner
        text="Abriendo nota en el editor..."
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }

  if (isEditMode && error) {
    return <ErrorState error={error} onRetry={retry} />
  }

  if (isEditMode && !fetchedNote) {
    return <div className="py-32 text-center text-text-muted">Nota no encontrada.</div>
  }

  return (
    <NoteEditorWorkspace
      key={`${id || 'new'}::${fetchedNote?.updated_at || ''}`}
      id={id}
      isEditMode={isEditMode}
      fetchedNote={fetchedNote}
      notesIndex={notesIndex}
    />
  )
}

function NoteEditorWorkspace({ id, isEditMode, fetchedNote, notesIndex }) {
  const { token, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const draftKey = `treidad_draft_${id || 'new'}`
  const initialForm = useMemo(() => buildInitialForm(fetchedNote), [fetchedNote])

  const [form, setForm] = useState(initialForm)
  const [slugTouched, setSlugTouched] = useState(isEditMode)
  const [propsOpen, setPropsOpen] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [pendingDraft, setPendingDraft] = useState(() => readPendingDraft(draftKey, initialForm))
  const [imagePickerMode, setImagePickerMode] = useState(null)
  const [galleryUrlInput, setGalleryUrlInput] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Guardado automático de borrador local
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (form.title || form.content_md || form.resumen) {
          window.localStorage.setItem(draftKey, JSON.stringify(form))
        }
      } catch {
        // Ignorar errores de almacenamiento
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [draftKey, form])

  const previewNote = useMemo(
    () => ({
      ...fetchedNote,
      ...form,
    }),
    [fetchedNote, form]
  )

  const publishedRoute = useMemo(
    () => (isEditMode && fetchedNote ? getRouteForEntry(previewNote) : null),
    [fetchedNote, isEditMode, previewNote]
  )

  const handleSave = useCallback(async () => {
    if (saving || !token) return
    const cleanTitle = form.title.trim()
    const cleanSlug = (form.slug.trim() || slugify(cleanTitle)).trim()
    const cleanCategory = form.categoria.trim()

    if (!cleanTitle || !cleanSlug || !cleanCategory) {
      setSaveError('Título, slug y categoría son obligatorios.')
      setPropsOpen(true)
      return
    }

    setSaving(true)
    setSaveError('')
    setSaveNotice('')

    const payload = {
      title: cleanTitle,
      slug: cleanSlug,
      categoria: cleanCategory,
      nivel: form.nivel.trim() || null,
      resumen: form.resumen.trim() || null,
      content_md: form.content_md,
      cover_image: form.cover_image.trim() || null,
      images: form.images.filter(Boolean),
    }

    try {
      if (isEditMode) {
        const updated = await updateNote(id, payload, token)
        try {
          window.localStorage.removeItem(draftKey)
        } catch {
          // Ignorar
        }
        setPendingDraft(null)
        setSaveNotice('Cambios guardados correctamente.')
        if (updated) {
          setForm((prev) => ({
            ...prev,
            slug: updated.slug ?? prev.slug,
          }))
        }
      } else {
        const created = await createNote(payload, token)
        try {
          window.localStorage.removeItem(draftKey)
        } catch {
          // Ignorar
        }
        const route = getRouteForEntry(created)
        navigate(route || '/notes', { replace: true })
      }
    } catch (err) {
      if (err?.status === 401) {
        logout()
        navigate('/login', {
          replace: true,
          state: { from: location.pathname },
        })
        return
      }
      setSaveError(err?.message || 'No se pudo guardar la nota.')
    } finally {
      setSaving(false)
    }
  }, [draftKey, form, id, isEditMode, location.pathname, logout, navigate, saving, token])

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'title' && !slugTouched) {
        next.slug = slugify(value)
      }
      return next
    })
  }

  const addGalleryUrl = (url) => {
    const clean = (url || '').trim()
    if (!clean) return
    setForm((prev) => ({
      ...prev,
      images: prev.images.includes(clean) ? prev.images : [...prev.images, clean],
    }))
    setGalleryUrlInput('')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-24 pt-10 space-y-6">
      {/* Barra superior de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(publishedRoute || '/notes')}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted hover:text-gold transition-colors focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {publishedRoute ? 'Volver a la nota' : 'Volver a Notas'}
          </button>
          <span className="text-border-light" aria-hidden="true">
            |
          </span>
          <div className="flex items-center gap-2">
            <Feather size={16} className="text-gold" aria-hidden="true" />
            <h1
              className="text-xl sm:text-2xl font-bold text-text-primary"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              {isEditMode ? `Editando: ${form.title || 'Nota'}` : 'Nueva Nota'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setImagePickerMode('browse')}
            className="inline-flex min-h-[40px] items-center gap-1.5 border border-cyan/45 bg-surface px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-cyan hover:bg-cyan hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
          >
            <ImageIcon size={14} aria-hidden="true" /> Galería
          </button>
          {publishedRoute && (
            <Link
              to={publishedRoute}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-border-light bg-surface px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-secondary hover:border-cyan/50 hover:text-cyan transition-colors hex-clip-sm"
            >
              <ExternalLink size={14} aria-hidden="true" /> Ver publicada
            </Link>
          )}
          {isEditMode && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-ember/45 bg-ember/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-ember hover:bg-ember hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
            >
              <Trash2 size={14} aria-hidden="true" /> Eliminar
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex min-h-[40px] items-center gap-2 bg-gold px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60"
          >
            <Save size={15} aria-hidden="true" />
            {saving ? 'Guardando...' : isEditMode ? 'Guardar cambios' : 'Crear nota'}
          </button>
        </div>
      </div>

      {/* Avisos de estado / borrador */}
      {pendingDraft && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-cyan/40 bg-cyan/10 px-4 py-3 text-xs text-text-primary"
        >
          <span>Se encontró un borrador local sin guardar para esta nota.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setForm(pendingDraft)
                setPendingDraft(null)
              }}
              className="bg-cyan px-3 py-1.5 font-bold uppercase tracking-[0.12em] text-void"
            >
              Restaurar borrador
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingDraft(null)
                try {
                  window.localStorage.removeItem(draftKey)
                } catch {
                  // Ignorar
                }
              }}
              className="border border-border-light bg-surface px-3 py-1.5 text-text-secondary hover:text-text-primary"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="border border-ember/50 bg-ember/10 px-4 py-3 text-sm text-ember"
        >
          {saveError}
        </div>
      )}

      {saveNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-whar/45 bg-whar/10 px-4 py-3 text-sm text-whar"
        >
          <span>{saveNotice}</span>
          {publishedRoute && (
            <Link to={publishedRoute} className="text-xs font-bold uppercase underline">
              Abrir vista de lectura →
            </Link>
          )}
        </div>
      )}

      {/* Propiedades / Frontmatter estilo Obsidian */}
      <section className="border border-border bg-deep/85 hex-clip">
        <button
          type="button"
          aria-expanded={propsOpen}
          aria-controls="note-properties-panel"
          onClick={() => setPropsOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.16em] text-gold hover:bg-surface/60 transition-colors"
        >
          <span>Propiedades de la nota (Metadatos)</span>
          {propsOpen ? (
            <ChevronUp size={16} aria-hidden="true" />
          ) : (
            <ChevronDown size={16} aria-hidden="true" />
          )}
        </button>

        {propsOpen && (
          <div id="note-properties-panel" className="border-t border-border p-4 sm:p-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5 lg:col-span-2">
                <label
                  htmlFor="note-title"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Título <span aria-hidden="true">*</span>
                </label>
                <input
                  id="note-title"
                  name="title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="Ej: Reino de Leim"
                  className="min-h-[42px] border border-border-light bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="note-slug"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Slug <span aria-hidden="true">*</span>
                </label>
                <input
                  id="note-slug"
                  name="slug"
                  type="text"
                  required
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    updateField('slug', e.target.value)
                  }}
                  placeholder="ej: leim"
                  className="min-h-[42px] border border-border-light bg-surface px-3 py-2 font-mono text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="note-categoria"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Categoría <span aria-hidden="true">*</span>
                </label>
                <input
                  id="note-categoria"
                  name="categoria"
                  type="text"
                  list="categoria-presets"
                  required
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.categoria}
                  onChange={(e) => updateField('categoria', e.target.value)}
                  placeholder="ej: personaje-leim"
                  className="min-h-[42px] border border-border-light bg-surface px-3 py-2 font-mono text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
                <datalist id="categoria-presets">
                  {CATEGORY_SUGGESTIONS.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="note-nivel"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Nivel / Rango (opcional)
                </label>
                <input
                  id="note-nivel"
                  name="nivel"
                  type="text"
                  value={form.nivel}
                  onChange={(e) => updateField('nivel', e.target.value)}
                  placeholder="ej: Nivel IV"
                  className="min-h-[42px] border border-border-light bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="note-cover"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Imagen de portada (URL)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="note-cover"
                    name="cover_image"
                    type="url"
                    value={form.cover_image}
                    onChange={(e) => updateField('cover_image', e.target.value)}
                    placeholder="https://..."
                    className="min-h-[42px] flex-1 border border-border-light bg-surface px-3 py-2 font-mono text-xs text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                  />
                  <button
                    type="button"
                    onClick={() => setImagePickerMode('cover')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 border border-gold/40 bg-gold/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:bg-gold hover:text-void transition-colors"
                  >
                    <ImageIcon size={14} aria-hidden="true" /> Elegir / Subir
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="note-resumen"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Resumen breve
                </label>
                <textarea
                  id="note-resumen"
                  name="resumen"
                  rows={2}
                  value={form.resumen}
                  onChange={(e) => updateField('resumen', e.target.value)}
                  placeholder="Descripción corta que aparece en las tarjetas y cabecera."
                  className="w-full border border-border-light bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              {form.cover_image && (
                <div className="relative h-24 w-44 overflow-hidden border border-gold/30 bg-surface">
                  <img
                    src={form.cover_image}
                    alt="Vista previa de portada"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Quitar portada"
                    onClick={() => updateField('cover_image', '')}
                    className="absolute right-1 top-1 bg-abyss/85 p-1 text-text-secondary hover:text-ember"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Galería extra */}
            <div className="space-y-2 border-t border-border/70 pt-3">
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                Galería adicional ({form.images.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  aria-label="URL de imagen para galería"
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="Pegar URL de imagen para galería..."
                  className="min-h-[38px] flex-1 min-w-[220px] border border-border-light bg-surface px-3 py-1.5 font-mono text-xs text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
                <button
                  type="button"
                  onClick={() => addGalleryUrl(galleryUrlInput)}
                  className="inline-flex min-h-[38px] items-center gap-1 border border-border-light bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary hover:border-gold/40 hover:text-text-primary"
                >
                  <Plus size={14} aria-hidden="true" /> Añadir URL
                </button>
                <button
                  type="button"
                  onClick={() => setImagePickerMode('gallery')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 border border-cyan/40 bg-cyan/10 px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-void transition-colors"
                >
                  <ImageIcon size={14} aria-hidden="true" /> Subir / Explorar Storage
                </button>
              </div>
              {form.images.length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {form.images.map((url) => (
                    <div
                      key={url}
                      className="relative h-16 w-24 overflow-hidden border border-border-light bg-surface"
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label="Quitar imagen de galería"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            images: prev.images.filter((item) => item !== url),
                          }))
                        }
                        className="absolute right-0.5 top-0.5 bg-abyss/85 p-0.5 text-text-secondary hover:text-ember"
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Editor Markdown estilo Obsidian */}
      <ObsidianEditor
        value={form.content_md}
        onChange={(nextMd) => updateField('content_md', nextMd)}
        note={previewNote}
        notesIndex={notesIndex}
        onSaveShortcut={handleSave}
      />

      <ImageManagerModal
        open={Boolean(imagePickerMode)}
        mode={imagePickerMode || 'browse'}
        defaultFolder={form.slug || 'general'}
        onClose={() => setImagePickerMode(null)}
        onUseAsCover={(url) => updateField('cover_image', url)}
        onSelect={(img) => {
          const modeUsed = imagePickerMode
          if (modeUsed === 'browse') return
          setImagePickerMode(null)
          if (!img?.url) return
          if (modeUsed === 'cover') {
            updateField('cover_image', img.url)
          } else if (modeUsed === 'gallery') {
            addGalleryUrl(img.url)
          }
        }}
      />

      <DeleteNoteDialog
        open={deleteOpen}
        note={previewNote}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false)
          try {
            window.localStorage.removeItem(draftKey)
          } catch {
            // Ignorar
          }
          navigate('/notes', { replace: true })
        }}
      />
    </div>
  )
}
