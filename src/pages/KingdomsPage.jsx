import { motion } from 'framer-motion'
import { Landmark } from 'lucide-react'
import HexFrame from '../components/HexFrame'
import HexCard from '../components/HexCard'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useFetch } from '../lib/hooks'
import { fetchKingdoms } from '../api/notes'

export default function KingdomsPage() {
  const { data: kingdoms, loading, error, wakingUp, attempt, maxAttempts, countdown, retry } =
    useFetch(fetchKingdoms)

  if (loading) {
    return (
      <LoadingSpinner
        text="Cargando reinos..."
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
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="mt-2 mb-10 flex items-start gap-4">
          <HexFrame color="#E8B24D" Icon={Landmark} size={64} />
          <div>
            <h1
              className="text-3xl text-text-primary sm:text-4xl"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              Reinos
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
              Las tierras que se alzaron —o se agrietaron— alrededor de los Fragmentos Blancos del Bosque de las Deidades.
            </p>
          </div>
        </div>
      </motion.div>

      <ArtNouveauDivider />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mt-8">
        {kingdoms?.map((entry, i) => (
          <HexCard key={entry.id} entry={entry} index={i} priorityImage={i < 3} />
        ))}
      </div>
    </div>
  )
}
