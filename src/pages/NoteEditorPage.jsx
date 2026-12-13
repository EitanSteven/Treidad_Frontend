import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Feather,
  Image as ImageIcon,
  Loader2,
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

const SECONDARY_ACTION_BTN =
  'inline-flex min-h-[40px] items-center gap-1.5 border border-border-light bg-surface px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-secondary hover:border-cyan/50 hover:text-cyan transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold'

const DELETE_ACTION_BTN =
  'inline-flex min-h-[40px] items-center gap-1.5 border border-ember/45 bg-ember/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-ember hover:bg-ember hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold'

const SAVE_ACTION_BTN =
  'inline-flex min-h-[40px] items-center gap-2 bg-gold px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60'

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
      resumen: '',
      cover_image: '',
      content_md: '',
    }
  }
  return {
    title: note.title || '',
    slug: note.slug || '',
    categoria: note.categoria || '',
    resumen: note.resumen || '',
    cover_image: note.cover_image || '',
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
    useFetch(() => (isEditMode ? fetchNoteById(id) : Promise.resolve(null)), [id, isEditMode])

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
  const [saveToast, setSaveToast] = useState(null)
  const [pendingDraft, setPendingDraft] = useState(() => readPendingDraft(draftKey, initialForm))
  const [imagePickerMode, setImagePickerMode] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Auto-ocultar la notificación Toast tras completar o fallar el guardado
  useEffect(() => {
    if (!saveToast || saveToast.type === 'saving') return undefined
    const timeoutMs = saveToast.type === 'error' ? 6000 : 3800
    const timer = window.setTimeout(() => {
      setSaveToast((curr) => (curr?.id === saveToast.id ? null : curr))
    }, timeoutMs)
    return () => window.clearTimeout(timer)
  }, [saveToast])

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
      const msg = 'Título, slug y categoría son obligatorios.'
      setSaveError(msg)
      setPropsOpen(true)
      setSaveToast({
        id: Date.now(),
        type: 'error',
        title: 'Faltan metadatos obligatorios',
        detail: msg,
      })
      return
    }

    setSaving(true)
    setSaveError('')
    setSaveNotice('')
    setSaveToast({
      id: Date.now(),
      type: 'saving',
      title: isEditMode ? 'Guardando cambios...' : 'Creando nota...',
      detail: cleanTitle,
    })

    const payload = {
      title: cleanTitle,
      slug: cleanSlug,
      categoria: cleanCategory,
      resumen: form.resumen.trim() || null,
      content_md: form.content_md,
      cover_image: form.cover_image.trim() || null,
    }

    try {
      if (isEditMode) {
        const updated = await updateNote(id, payload, token)
        try {
          window.localStorage.removeItem(draftKey)
        } catch {
          // Ignorar
        }
        const savedAt = new Date().toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
        setPendingDraft(null)
        setSaveNotice('Cambios guardados correctamente.')
        setSaveToast({
          id: Date.now(),
          type: 'success',
          title: 'Cambios guardados correctamente',
          detail: `${cleanTitle} · ${savedAt}`,
        })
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
      const errMsg = err?.message || 'No se pudo guardar la nota.'
      setSaveError(errMsg)
      setSaveToast({
        id: Date.now(),
        type: 'error',
        title: 'No se pudo guardar la nota',
        detail: errMsg,
      })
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

  const renderPrimaryActions = () => (
    <>
      {isEditMode && (
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className={DELETE_ACTION_BTN}
        >
          <Trash2 size={14} aria-hidden="true" /> Eliminar
        </button>
      )}
      <button
        type="button"
        disabled={saving}
        onClick={handleSave}
        className={SAVE_ACTION_BTN}
      >
        <Save size={15} aria-hidden="true" />
        {saving ? 'Guardando...' : isEditMode ? 'Guardar cambios' : 'Crear nota'}
      </button>
    </>
  )

  return (
    <div className="mx-auto w-[80%] px-4 sm:px-6 pb-24 pt-10 space-y-6">
      {/* Cabecera y barra de acciones */}
      <div className="space-y-4 border-b border-border/80 pb-4">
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {publishedRoute && (
              <Link target='_blank' to={publishedRoute} className={SECONDARY_ACTION_BTN}>
                <ExternalLink size={14} aria-hidden="true" /> Ver publicada
              </Link>
            )}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setImagePickerMode('browse')}
              className={SECONDARY_ACTION_BTN}
            >
              <ImageIcon size={14} aria-hidden="true" /> Galería
            </button>
            {renderPrimaryActions()}
          </div>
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
                setForm({
                  title: pendingDraft.title || '',
                  slug: pendingDraft.slug || '',
                  categoria: pendingDraft.categoria || '',
                  resumen: pendingDraft.resumen || '',
                  cover_image: pendingDraft.cover_image || '',
                  content_md: pendingDraft.content_md || '',
                })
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

            <div className="flex flex-col gap-1.5">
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

      {/* Acciones finales al pie del editor */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border/80 pt-4">
        {renderPrimaryActions()}
      </div>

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

      {/* Notificación Toast flotante visible incluso sobre el editor en pantalla completa */}
      <AnimatePresence>
        {saveToast && (
          <motion.div
            key={saveToast.id}
            role={saveToast.type === 'error' ? 'alert' : 'status'}
            aria-live={saveToast.type === 'error' ? 'assertive' : 'polite'}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`fixed bottom-12 right-5 z-[70] flex max-w-sm items-start gap-3 border px-4 py-3 shadow-2xl backdrop-blur-md hex-clip-sm ${
              saveToast.type === 'success'
                ? 'border-[#5EBD70]/65 bg-abyss/95 text-[#8BE39B]'
                : saveToast.type === 'error'
                  ? 'border-ember/65 bg-abyss/95 text-ember'
                  : 'border-gold/60 bg-abyss/95 text-gold-light'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {saveToast.type === 'success' ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : saveToast.type === 'error' ? (
                <AlertCircle size={18} aria-hidden="true" />
              ) : (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-[0.1em]">{saveToast.title}</p>
              {saveToast.detail && (
                <p className="truncate font-mono text-[11px] text-text-secondary">
                  {saveToast.detail}
                </p>
              )}
              {saveToast.type === 'success' && publishedRoute && (
                <Link
                  to={publishedRoute}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 pt-1 font-mono text-[11px] text-cyan hover:text-gold transition-colors"
                >
                  Ver publicada <ExternalLink size={11} aria-hidden="true" />
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSaveToast(null)}
              aria-label="Cerrar notificación"
              className="shrink-0 text-text-muted hover:text-text-primary transition-colors"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
