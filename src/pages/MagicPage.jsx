import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import HexFrame from '../components/HexFrame'
import HexCard from '../components/HexCard'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch } from '../lib/hooks'
import { fetchMagic } from '../api/notes'

export default function MagicPage() {
  const { data: magic, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } =
    useFetch(fetchMagic)

  if (loading) {
    return (
      <LoadingSpinner
        text="Descifrando magia..."
        wakingUp={wakingUp}
        countdown={countdown}
        attempt={attempt}
        maxAttempts={maxAttempts}
        onRetry={retry}
      />
    )
  }
  if (error) return <ErrorState error={error} onRetry={retry} />

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-14">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="mt-2 mb-10 flex items-start gap-4">
          <HexFrame color="#4FE3D4" Icon={Sparkles} size={64} />
          <div>
            <h1 className="text-3xl text-text-primary sm:text-4xl" style={{ fontFamily: 'var(--font-cinzel)' }}>
              Magia
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
              Los sistemas y escuelas que intentan poner reglas a la energia del Bosque de las Deidades.
            </p>
          </div>
        </div>
      </motion.div>

      <ArtNouveauDivider />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mt-8">
        {magic?.map((entry, i) => (
          <HexCard key={entry.id} entry={entry} index={i} />
        ))}
      </div>
    </div>
  )
}
