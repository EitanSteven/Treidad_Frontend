import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchMagicById } from '../api/notes'

export default function MagicDetailPage() {
  const { id } = useParams()
  const { data: magic, loading, error } = useFetch(() => fetchMagicById(id), [id])

  return (
    <NoteDetailView
      note={magic}
      loading={loading}
      error={error}
      loadingText="Descifrando magia..."
      backTo="/magic"
      backLabel="Volver a Magia"
      badgeOverride="Magia"
    />
  )
}
