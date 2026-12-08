import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchNoteById } from '../api/notes'

export default function NoteDetailPage() {
  const { id } = useParams()
  const fetchState = useFetch(() => fetchNoteById(id), [id])

  return (
    <NoteDetailView
      note={fetchState.data}
      loading={fetchState.loading}
      error={fetchState.error}
      wakingUp={fetchState.wakingUp}
      countdown={fetchState.countdown}
      attempt={fetchState.attempt}
      maxAttempts={fetchState.maxAttempts}
      onRetry={fetchState.retry}
      loadingText="Cargando entrada..."
      backTo="/"
      backLabel="Volver al inicio"
    />
  )
}
