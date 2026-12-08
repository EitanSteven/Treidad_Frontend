import { useParams } from 'react-router-dom'
import NoteDetailView from '../components/NoteDetailView'
import { useFetch } from '../lib/hooks'
import { fetchNoteById } from '../api/notes'

export default function NoteDetailPage() {
  const { id } = useParams()
  const { data: note, loading, error } = useFetch(() => fetchNoteById(id), [id])

  return (
    <NoteDetailView
      note={note}
      loading={loading}
      error={error}
      loadingText="Cargando entrada..."
      backTo="/"
      backLabel="Volver al inicio"
    />
  )
}
