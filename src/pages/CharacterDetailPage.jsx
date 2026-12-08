import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchCharacterById } from '../api/notes'

export default function CharacterDetailPage() {
  const { id } = useParams()
  const fetchState = useFetch(() => fetchCharacterById(id), [id])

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
      loadingText="Invocando personaje..."
      backTo="/characters"
      backLabel="Volver a Personajes"
      badgeOverride="Personaje"
    />
  )
}
