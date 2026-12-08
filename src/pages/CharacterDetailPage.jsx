import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchCharacterById } from '../api/notes'

export default function CharacterDetailPage() {
  const { id } = useParams()
  const { data: character, loading, error } = useFetch(() => fetchCharacterById(id), [id])

  return (
    <NoteDetailView
      note={character}
      loading={loading}
      error={error}
      loadingText="Invocando personaje..."
      backTo="/characters"
      backLabel="Volver a Personajes"
      badgeOverride="Personaje"
    />
  )
}
