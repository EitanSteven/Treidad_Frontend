import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchMagicById } from '../api/notes'

export default function MagicDetailPage() {
  const { id } = useParams()
  const fetchState = useFetch(() => fetchMagicById(id), [id])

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
      loadingText="Descifrando magia..."
      backTo="/magic"
      backLabel="Volver a Magia"
      badgeOverride="Magia"
    />
  )
}
