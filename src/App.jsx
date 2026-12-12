import { lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import AmbientBackground from './components/AmbientBackground'
import LoadingSpinner from './components/LoadingSpinner'
import { AuthProvider } from './lib/auth'
import { AtlasProvider } from './lib/atlasStore'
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

const MapsPage = lazy(() => import('./pages/MapsPage'))

function ScrollReset() {
  useScrollToTop()
  return null
}

function AppShell() {
  const { pathname } = useLocation()
  const isFullViewportRoute = pathname === '/maps' || pathname.startsWith('/maps/')

  return (
    <div
      className={
        isFullViewportRoute
          ? 'h-dvh overflow-hidden flex flex-col text-text-primary'
          : 'min-h-screen flex flex-col text-text-primary'
      }
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <AmbientBackground />
      <ScrollReset />
      <Navbar />
      <main className={isFullViewportRoute ? 'flex-1 min-h-0 overflow-hidden' : 'flex-1'}>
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
          <Route
            path="/maps"
            element={
              <Suspense fallback={<LoadingSpinner text="Abriendo Atlas de Treidad..." />}>
                <MapsPage />
              </Suspense>
            }
          />
          <Route
            path="/maps/:slug"
            element={
              <Suspense fallback={<LoadingSpinner text="Abriendo mapa..." />}>
                <MapsPage />
              </Suspense>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/writer/new" element={<NoteEditorPage />} />
          <Route path="/writer/edit/:id" element={<NoteEditorPage />} />
        </Routes>
      </main>
      {!isFullViewportRoute && <Footer />}
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AtlasProvider>
        <MotionConfig reducedMotion="user">
          <AppShell />
        </MotionConfig>
      </AtlasProvider>
    </AuthProvider>
  )
}
