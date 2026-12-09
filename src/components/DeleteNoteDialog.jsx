import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Trash2, X } from 'lucide-react'
import { deleteNote } from '../api/notes'
import { useAuth } from '../lib/authContext'
import { removeRecentEntry } from '../lib/recentEntries'

export default function DeleteNoteDialog({
  open,
  note,
  onClose,
  onDeleted,
}) {
  const dialogRef = useRef(null)
  const { token, logout } = useAuth()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setError('')
      setDeleting(false)
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const handleClose = () => {
    if (deleting) return
    onClose?.()
  }

  const handleConfirmDelete = async () => {
    if (!note?.id || !token || deleting) return
    setDeleting(true)
    setError('')
    try {
      await deleteNote(note.id, token)
      removeRecentEntry(note.id)
      onDeleted?.(note)
    } catch (err) {
      if (err?.status === 401) {
        logout()
        setError('Tu sesión expiró. Inicia sesión nuevamente para eliminar notas.')
      } else {
        setError(err?.message || 'No se pudo eliminar la nota.')
      }
      setDeleting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-note-dialog-title"
      onCancel={(e) => {
        if (deleting) {
          e.preventDefault()
          return
        }
        onClose?.()
      }}
      className="w-full max-w-md"
    >
      <div className="border border-ember/45 bg-deep p-6 shadow-2xl hex-clip-lg space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-ember/45 bg-ember/15 text-ember hex-clip-sm">
              <AlertTriangle size={20} aria-hidden="true" />
            </span>
            <h1
              id="delete-note-dialog-title"
              className="text-xl font-bold text-text-primary"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              Eliminar nota
            </h1>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={deleting}
            aria-label="Cerrar diálogo"
            className="p-1.5 text-text-muted hover:text-text-primary transition-colors focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-text-secondary">
          ¿Seguro que deseas eliminar{' '}
          <strong className="text-text-primary font-semibold">
            «{note?.title || 'esta nota'}»
          </strong>
          ? Esta acción es permanente y no se puede deshacer.
        </p>

        {error && (
          <div
            role="alert"
            className="border border-ember/50 bg-ember/10 px-3.5 py-2.5 text-xs text-ember"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            autoFocus
            disabled={deleting}
            onClick={handleClose}
            className="min-h-[42px] border border-border-light bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary hover:border-gold/40 hover:bg-elevated hover:text-text-primary transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="inline-flex min-h-[42px] items-center gap-2 bg-ember px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60"
          >
            <Trash2 size={14} aria-hidden="true" />
            {deleting ? 'Eliminando...' : 'Eliminar definitivamente'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
