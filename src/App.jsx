import { Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import AmbientBackground from './components/AmbientBackground'
import { AuthProvider } from './lib/auth'
import { useScrollToTop } from './lib/hooks'

import HomePage from './pages/HomePage'
import KingdomsPage from './pages/KingdomsPage'
import KingdomDetailPage from './pages/KingdomDetailPage'
import CharactersPage from './pages/CharactersPage'
import CharacterDetailPage from './pages/CharacterDetailPage'
import MagicPage from './pages/MagicPage'
import MagicDetailPage from './pages/MagicDetailPage'
import NotesPage from './pages/NotesPage'
import NoteDetailPage from './pages/NoteDetailPage'
import LoginPage from './pages/LoginPage'
import NoteEditorPage from './pages/NoteEditorPage'

function ScrollReset() {
  useScrollToTop()
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <MotionConfig reducedMotion="user">
        <div
          className="min-h-screen flex flex-col text-text-primary"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          <AmbientBackground />
          <ScrollReset />
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/kingdoms" element={<KingdomsPage />} />
              <Route path="/kingdoms/:slug" element={<KingdomDetailPage />} />
              <Route path="/characters" element={<CharactersPage />} />
              <Route path="/characters/:id" element={<CharacterDetailPage />} />
              <Route path="/magic" element={<MagicPage />} />
              <Route path="/magic/:id" element={<MagicDetailPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/notes/:id" element={<NoteDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/writer/new" element={<NoteEditorPage />} />
              <Route path="/writer/edit/:id" element={<NoteEditorPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </MotionConfig>
    </AuthProvider>
  )
}
