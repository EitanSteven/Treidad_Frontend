import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Eye, EyeOff, Feather, Globe, LogIn, LogOut, Plus, ShieldCheck } from 'lucide-react'
import HexFrame from '../components/HexFrame'
import ArtNouveauDivider from '../components/ArtNouveauDivider'
import { useAuth } from '../lib/authContext'

export default function LoginPage() {
  const { user, isAuthenticated, login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/notes'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const emailRef = useRef(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setError('Ingresa tu correo y contraseña para acceder al modo escritor.')
      emailRef.current?.focus()
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await login({ email: cleanEmail, password })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(
        err?.isWakeupError
          ? 'El servidor está despertando. Espera unos segundos e inténtalo nuevamente.'
          : err?.message || 'Credenciales inválidas.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 pb-24 pt-14">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="mt-2 mb-8 flex items-start gap-4">
          <HexFrame color="#D4A843" Icon={isAuthenticated ? ShieldCheck : Feather} size={64} />
          <div>
            <h1
              className="text-3xl text-text-primary sm:text-4xl"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              {isAuthenticated ? 'Sección de Escritor' : 'Acceso de Escritor'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {isAuthenticated
                ? 'Tu sesión está activa. Ya puedes crear, editar o eliminar entradas en todo el archivo.'
                : 'Inicia sesión con tu cuenta autorizada para crear nuevas notas, editar entradas y gestionar imágenes.'}
            </p>
          </div>
        </div>
      </motion.div>

      <ArtNouveauDivider />

      {isAuthenticated ? (
        <div className="mt-6 border border-gold/30 bg-deep/85 p-6 sm:p-8 hex-clip-lg space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Sesión verificada
              </span>
              <h2
                className="mt-1 text-2xl font-bold text-text-primary"
                style={{ fontFamily: 'var(--font-cinzel)' }}
              >
                {user?.username || 'Escritor de Treidad'}
              </h2>
              {user?.email && (
                <p className="mt-0.5 text-xs text-text-muted font-mono">{user.email}</p>
              )}
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[42px] items-center gap-2 border border-border-light bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary hover:border-ember/50 hover:text-ember transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold"
            >
              <LogOut size={14} aria-hidden="true" /> Cerrar sesión
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link
              to="/writer/new"
              className="flex items-center justify-center gap-2.5 bg-gold px-5 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
            >
              <Plus size={16} aria-hidden="true" /> Crear nueva nota
            </Link>
            <Link
              to="/notes"
              className="flex items-center justify-center gap-2.5 border border-gold/40 bg-surface px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.15em] text-gold hover:bg-elevated transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
            >
              <BookOpen size={16} aria-hidden="true" /> Explorar notas para editar
            </Link>
            <Link
              to="/maps"
              className="flex items-center justify-center gap-2.5 border border-cyan/45 bg-cyan/10 px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.15em] text-cyan hover:bg-cyan hover:text-void transition-colors hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
            >
              <Globe size={16} aria-hidden="true" /> Estudio de Mapas
            </Link>
          </div>
        </div>
      ) : (
        <form
          method="post"
          onSubmit={handleSubmit}
          aria-labelledby="writer-login-heading"
          className="mt-6 border border-gold/25 bg-deep/85 p-6 sm:p-8 hex-clip-lg space-y-5"
        >
          <h2
            id="writer-login-heading"
            className="text-lg font-semibold text-gold-light"
            style={{ fontFamily: 'var(--font-cinzel)' }}
          >
            Credenciales de acceso
          </h2>

          {error && (
            <div
              role="alert"
              className="border border-ember/50 bg-ember/10 px-4 py-3 text-sm text-ember"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="writer-email"
              className="text-xs font-semibold uppercase tracking-[0.15em] text-gold"
            >
              Correo electrónico <span aria-hidden="true">*</span>
            </label>
            <input
              ref={emailRef}
              id="writer-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="escritor@treidad.com"
              className="min-h-[48px] w-full border border-border-light bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="writer-password"
              className="text-xs font-semibold uppercase tracking-[0.15em] text-gold"
            >
              Contraseña <span aria-hidden="true">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="writer-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                enterKeyHint="done"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tu contraseña"
                className="min-h-[48px] w-full border border-border-light bg-surface py-2.5 pl-3.5 pr-12 text-base text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 flex min-h-[36px] min-w-[36px] items-center justify-center text-text-muted hover:text-gold transition-colors focus-visible:outline-2 focus-visible:outline-gold"
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-gold px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-void hover:brightness-110 transition-all hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2 disabled:opacity-60"
          >
            <LogIn size={16} aria-hidden="true" />
            {submitting ? 'Verificando acceso...' : 'Entrar al modo escritor'}
          </button>
        </form>
      )}
    </div>
  )
}
