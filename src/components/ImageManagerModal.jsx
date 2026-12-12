import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  FileCode2,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Link as LinkIcon,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { deleteImage, fetchImages, uploadImage } from '../api/notes'
import { useAuth } from '../lib/authContext'

function buildMarkdownSnippet(file) {
  const alt = (file?.name || 'imagen')
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  return `![${alt || 'imagen'}](${file.url})`
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

export default function ImageManagerModal({
  open,
  mode = 'browse',
  defaultFolder = 'general',
  onClose,
  onSelect,
  onUseAsCover,
}) {
  const dialogRef = useRef(null)
  const fileInputRef = useRef(null)
  const copyTimerRef = useRef(null)
  const { token, logout } = useAuth()

  const [folder, setFolder] = useState('')
  const [rootFolders, setRootFolders] = useState([])
  const [subFolders, setSubFolders] = useState([])
  const [files, setFiles] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [copiedNotice, setCopiedNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [confirmDeletePath, setConfirmDeletePath] = useState(null)
  const [deletingPath, setDeletingPath] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const [uploadFolder, setUploadFolder] = useState(defaultFolder || 'general')

  const loadFolder = useCallback(
    async (targetFolder) => {
      if (!token) return
      setLoading(true)
      setError('')
      try {
        if (!targetFolder) {
          const root = await fetchImages('', token)
          const topFolders = root?.folders || []
          setRootFolders(topFolders)
          setSubFolders([])

          const merged = [...(root?.files || [])]
          const seen = new Set(merged.map((f) => f.path))
          let queue = [...topFolders]

          for (let depth = 0; depth < 4 && queue.length > 0; depth++) {
            const batch = queue
            queue = []
            const results = await Promise.all(
              batch.map((dirPath) =>
                fetchImages(dirPath, token)
                  .then((res) => ({ dirPath, res }))
                  .catch(() => ({ dirPath, res: { files: [], folders: [] } }))
              )
            )
            for (const { dirPath, res } of results) {
              for (const file of res?.files || []) {
                if (!seen.has(file.path)) {
                  seen.add(file.path)
                  merged.push(file)
                }
              }
              for (const subDir of res?.folders || []) {
                queue.push(`${dirPath}/${subDir}`)
              }
            }
          }
          setFiles(merged)
        } else {
          const res = await fetchImages(targetFolder, token)
          setSubFolders(res?.folders || [])
          setFiles(res?.files || [])
        }
      } catch (err) {
        if (err?.status === 401) {
          logout()
          setError('Tu sesión expiró. Vuelve a iniciar sesión.')
        } else {
          setError(err?.message || 'No se pudieron cargar las imágenes.')
        }
      } finally {
        setLoading(false)
      }
    },
    [logout, token]
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      const initialBrowseFolder = mode === 'browse' ? '' : defaultFolder || ''
      setFolder(initialBrowseFolder)
      setUploadFolder(defaultFolder || 'general')
      setSelectedFile(null)
      setConfirmDeletePath(null)
      setDeletingPath(null)
      setCopiedNotice('')
      dialog.showModal()
      loadFolder(initialBrowseFolder)
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [defaultFolder, loadFolder, mode, open])

  // Fallback de light-dismiss para navegadores sin soporte de <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return

    let pressedOutside = false
    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect()
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
    }
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close()
      }
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const showCopyFeedback = (label) => {
    setCopiedNotice(label)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopiedNotice(''), 2500)
  }

  const handleCopy = async (file, format) => {
    if (!file?.url) return
    const text = format === 'markdown' ? buildMarkdownSnippet(file) : file.url
    try {
      await copyText(text)
      showCopyFeedback(
        format === 'markdown'
          ? `Markdown copiado: ${file.name}`
          : `Enlace crudo copiado: ${file.name}`
      )
    } catch {
      setError('No se pudo copiar al portapapeles.')
    }
  }

  const handleFolderOpen = (nextFolder) => {
    setFolder(nextFolder)
    setSelectedFile(null)
    setConfirmDeletePath(null)
    if (nextFolder) setUploadFolder(nextFolder)
    loadFolder(nextFolder)
  }

  const handleDeleteFile = async (file) => {
    if (!file?.path || !token || deletingPath) return
    setDeletingPath(file.path)
    setError('')
    try {
      await deleteImage(file.path, token)
      setFiles((prev) => prev.filter((item) => item.path !== file.path))
      if (selectedFile?.path === file.path) {
        setSelectedFile(null)
      }
      setConfirmDeletePath(null)
      showCopyFeedback(`Imagen eliminada: ${file.name}`)
    } catch (err) {
      if (err?.status === 401) {
        logout()
        setError('Tu sesión expiró. Vuelve a iniciar sesión.')
      } else {
        setError(err?.message || 'No se pudo eliminar la imagen.')
      }
    } finally {
      setDeletingPath(null)
    }
  }

  const handleUploadFiles = async (fileList) => {
    const file = fileList?.[0]
    if (!file || !token) return
    setUploading(true)
    setError('')
    try {
      const targetFolder = (uploadFolder || folder || 'general').trim()
      const uploaded = await uploadImage({ file, folder: targetFolder }, token)
      await loadFolder(folder)
      if (uploaded?.url) {
        const uploadedEntry = {
          url: uploaded.url,
          name: file.name,
          path: uploaded.path,
        }
        setSelectedFile(uploadedEntry)
        showCopyFeedback(`Imagen subida: ${file.name}`)
        if (mode !== 'browse') {
          onSelect?.({
            ...uploadedEntry,
            insertStyle: mode === 'markdown' ? 'url' : 'select',
          })
        }
      }
    } catch (err) {
      if (err?.status === 401) {
        logout()
        setError('Tu sesión expiró. Vuelve a iniciar sesión.')
      } else {
        setError(err?.message || 'No se pudo subir la imagen.')
      }
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const visibleFolders = folder ? subFolders : rootFolders

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="image-manager-title"
      onClose={() => onClose?.()}
      className="w-[70vw] max-w-[70vw]"
    >
      <div className="flex max-h-[70dvh] flex-col border border-gold/40 bg-deep shadow-2xl hex-clip-lg">
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <ImageIcon size={20} className="text-gold" aria-hidden="true" />
            <div>
              <h1
                id="image-manager-title"
                className="text-xl font-bold text-text-primary"
                style={{ fontFamily: 'var(--font-cinzel)' }}
              >
                {mode === 'cover'
                  ? 'Elegir imagen de portada'
                  : mode === 'gallery'
                    ? 'Agregar imagen a galería'
                    : mode === 'markdown'
                      ? 'Insertar o subir imagen'
                      : 'Galería de imágenes'}
              </h1>
              <p className="text-xs text-text-muted">
                Haz clic en una imagen para copiar su formato Markdown o su enlace crudo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar galería"
            className="inline-flex h-9 w-9 items-center justify-center border border-border-light bg-surface text-text-secondary hover:border-gold/50 hover:text-text-primary transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Subida de imagen */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              handleUploadFiles(e.dataTransfer?.files)
            }}
            className={`border-2 border-dashed p-4 transition-colors hex-clip ${
              dragOver ? 'border-gold bg-gold/10' : 'border-border-light bg-abyss/60'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1 space-y-1.5">
                <label
                  htmlFor="upload-folder-input"
                  className="block text-xs font-semibold uppercase tracking-[0.14em] text-gold"
                >
                  Carpeta de destino en Storage
                </label>
                <input
                  id="upload-folder-input"
                  name="uploadFolder"
                  type="text"
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  placeholder="ej: leim, acnil, general"
                  className="min-h-[40px] w-full max-w-xs border border-border-light bg-surface px-3 py-1.5 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
                <p className="text-xs text-text-muted">
                  Arrastra una imagen aquí o selecciónala (JPEG, PNG, WEBP, GIF · máx. 5 MB).
                </p>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  id="image-upload-file"
                  onChange={(e) => handleUploadFiles(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 bg-gold px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60"
                >
                  <Upload size={15} aria-hidden="true" />
                  {uploading ? 'Subiendo...' : 'Subir nueva imagen'}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="border border-ember/50 bg-ember/10 px-4 py-2.5 text-xs text-ember"
            >
              {error}
            </div>
          )}

          {/* Navegación por carpetas */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleFolderOpen('')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono transition-colors hex-clip-sm ${
                  folder === ''
                    ? 'bg-gold text-void font-bold'
                    : 'border border-border-light bg-surface text-text-secondary hover:border-gold/40 hover:text-text-primary'
                }`}
              >
                <FolderOpen size={13} aria-hidden="true" /> Todas
              </button>

              {visibleFolders.map((dir) => {
                const targetPath = folder ? `${folder}/${dir}` : dir
                const isActive = folder === targetPath
                return (
                  <button
                    key={targetPath}
                    type="button"
                    onClick={() => handleFolderOpen(targetPath)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono transition-colors hex-clip-sm ${
                      isActive
                        ? 'bg-gold text-void font-bold'
                        : 'border border-border-light bg-surface text-text-secondary hover:border-gold/50 hover:text-gold'
                    }`}
                  >
                    <Folder size={13} aria-hidden="true" />
                    {dir}
                  </button>
                )
              })}

              {folder && (
                <div className="flex flex-wrap items-center gap-1 text-xs font-mono text-cyan">
                  {folder.split('/').map((seg, idx, arr) => {
                    const segPath = arr.slice(0, idx + 1).join('/')
                    return (
                      <span key={segPath} className="inline-flex items-center gap-1">
                        <span className="text-text-muted">/</span>
                        <button
                          type="button"
                          onClick={() => handleFolderOpen(segPath)}
                          className="hover:text-gold underline-offset-2 hover:underline"
                        >
                          {seg}
                        </button>
                      </span>
                    )
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => loadFolder(folder)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-3 py-1.5 text-xs text-text-secondary hover:border-gold/40 hover:text-text-primary transition-colors hex-clip-sm"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              Actualizar
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-text-muted">
              Cargando imágenes de la galería...
            </div>
          ) : files.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {files.map((file) => {
                const isSelected = selectedFile?.path === file.path
                const isConfirmingDelete = confirmDeletePath === file.path
                const isDeleting = deletingPath === file.path
                return (
                  <div
                    key={file.path}
                    className={`group flex flex-col overflow-hidden border transition-colors hex-clip-sm ${
                      isSelected
                        ? 'border-gold bg-surface shadow-[0_0_20px_rgba(212,168,67,0.18)]'
                        : 'border-border-light bg-abyss/80 hover:border-gold/45'
                    }`}
                  >
                    <div className="relative flex flex-1 flex-col">
                      <button
                        type="button"
                        onClick={() => setSelectedFile(file)}
                        aria-pressed={isSelected}
                        className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-inset"
                      >
                        <div className="relative h-36 w-full bg-surface overflow-hidden">
                          <img
                            src={file.url}
                            alt={file.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {isSelected && (
                            <span className="absolute left-2 top-2 inline-flex h-6 w-6 items-center justify-center bg-gold text-void">
                              <Check size={14} aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div className="p-3 pb-2">
                          <p
                            className="truncate text-xs font-mono text-text-primary"
                            title={file.path}
                          >
                            {file.name}
                          </p>
                          <p className="truncate text-[11px] font-mono text-text-muted">
                            {file.path}
                          </p>
                        </div>
                      </button>

                      {/* Botón eliminar sobre la imagen */}
                      {!isConfirmingDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setConfirmDeletePath(file.path)
                          }}
                          aria-label={`Eliminar imagen ${file.name}`}
                          title="Eliminar imagen"
                          className="absolute right-2 top-2 z-10 inline-flex h-7 w-7 items-center justify-center border border-ember/55 bg-void/85 text-ember backdrop-blur-sm transition-colors hover:bg-ember hover:text-void focus-visible:outline-2 focus-visible:outline-gold"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      )}

                      {/* Confirmación inline sobre la miniatura */}
                      {isConfirmingDelete && (
                        <div
                          role="alertdialog"
                          aria-label={`Confirmar eliminación de ${file.name}`}
                          className="absolute inset-x-0 top-0 z-20 flex h-36 flex-col items-center justify-center gap-2.5 bg-void/90 p-3 text-center backdrop-blur-sm"
                        >
                          <p className="text-xs font-semibold text-text-primary">
                            ¿Eliminar <span className="text-ember">{file.name}</span>?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteFile(file)}
                              className="inline-flex items-center gap-1 border border-ember bg-ember px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-void hover:brightness-110 disabled:opacity-60"
                            >
                              <Trash2 size={11} aria-hidden="true" />
                              {isDeleting ? 'Borrando...' : 'Eliminar'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeletePath(null)}
                              className="border border-border-light bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:text-text-primary disabled:opacity-60"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="px-3 pb-3">
                      {/* Acciones directas según modo */}
                      {mode === 'markdown' ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onSelect?.({ ...file, insertStyle: 'url' })}
                            className="flex-1 bg-gold/15 border border-gold/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-gold hover:bg-gold hover:text-void transition-colors"
                          >
                            Insertar URL
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelect?.({ ...file, insertStyle: 'obsidian' })}
                            className="flex-1 bg-cyan/10 border border-cyan/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-cyan hover:bg-cyan hover:text-void transition-colors"
                          >
                            ![[Wikilink]]
                          </button>
                        </div>
                      ) : mode === 'cover' || mode === 'gallery' ? (
                        <button
                          type="button"
                          onClick={() => onSelect?.({ ...file, insertStyle: 'select' })}
                          className="w-full bg-gold/15 border border-gold/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:bg-gold hover:text-void transition-colors"
                        >
                          Usar esta imagen
                        </button>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(file)
                              handleCopy(file, 'markdown')
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1 border border-cyan/40 bg-cyan/10 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan hover:bg-cyan hover:text-void transition-colors"
                          >
                            <FileCode2 size={12} aria-hidden="true" /> Markdown
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(file)
                              handleCopy(file, 'raw')
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1 border border-gold/40 bg-gold/15 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-gold hover:bg-gold hover:text-void transition-colors"
                          >
                            <LinkIcon size={12} aria-hidden="true" /> URL cruda
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="border border-border bg-abyss/50 px-4 py-10 text-center text-sm text-text-muted">
              No hay imágenes en esta carpeta. Puedes subir una arriba.
            </div>
          )}
        </div>

        {/* Barra inferior para la imagen seleccionada (copiar Markdown / enlace crudo / usar como cover) */}
        {(selectedFile || copiedNotice) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-5 py-3">
            <div className="min-w-0 flex-1">
              {copiedNotice ? (
                <div
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-whar"
                >
                  <Check size={14} aria-hidden="true" /> {copiedNotice}
                </div>
              ) : selectedFile ? (
                <p className="truncate text-xs font-mono text-text-secondary">
                  Seleccionada: <span className="text-gold">{selectedFile.path}</span>
                </p>
              ) : null}
            </div>

            {selectedFile && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(selectedFile, 'markdown')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-cyan/45 bg-cyan/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-cyan hover:bg-cyan hover:text-void transition-colors hex-clip-sm"
                >
                  <Copy size={13} aria-hidden="true" /> Copiar Markdown
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(selectedFile, 'raw')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-gold/45 bg-gold/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-gold hover:bg-gold hover:text-void transition-colors hex-clip-sm"
                >
                  <LinkIcon size={13} aria-hidden="true" /> Copiar enlace crudo
                </button>
                {onUseAsCover && (
                  <button
                    type="button"
                    onClick={() => {
                      onUseAsCover(selectedFile.url)
                      showCopyFeedback(`Portada actualizada: ${selectedFile.name}`)
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 bg-gold px-3 py-1.5 text-xs font-bold uppercase tracking-[0.1em] text-void hover:brightness-110 transition-all hex-clip-sm"
                  >
                    Usar en cover
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}
