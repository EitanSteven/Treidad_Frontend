import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { BookOpen, Compass, Menu, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { CATEGORIES } from '../lib/mapping'
import TreidadLogo from './svg/TreidadLogo'

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-abyss/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 sm:py-3.5">
        <NavLink
          to="/"
          className="flex items-center gap-2.5 group rounded focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-4"
        >
          <TreidadLogo size={30} className="transition-transform duration-300 group-hover:scale-105" />
          <span
            className="text-lg font-bold tracking-[0.16em] text-text-primary"
            style={{ fontFamily: 'var(--font-cinzel)' }}
          >
            TREIDAD
          </span>
        </NavLink>

        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 text-sm font-semibold tracking-wide transition-colors duration-200 hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold ${
                isActive
                  ? 'bg-gold text-void'
                  : 'text-text-secondary hover:text-text-primary border border-border-light hover:border-gold/30'
              }`
            }
          >
            <Compass size={14} strokeWidth={2} />
            Inicio
          </NavLink>
          {CATEGORIES.map((c) => {
            const Icon = c.icon
            return (
              <NavLink
                key={c.key}
                to={c.route}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2 text-sm font-semibold tracking-wide transition-colors duration-200 hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold ${
                    isActive
                      ? 'bg-gold text-void'
                      : 'text-text-secondary hover:text-text-primary border border-border-light hover:border-gold/30'
                  }`
                }
              >
                <Icon size={14} strokeWidth={2} />
                {c.label}
              </NavLink>
            )
          })}
          <NavLink
            to="/notes"
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 text-sm font-semibold tracking-wide transition-colors duration-200 hex-clip-sm focus-visible:outline-2 focus-visible:outline-gold ${
                isActive
                  ? 'bg-gold text-void'
                  : 'text-text-secondary hover:text-text-primary border border-border-light hover:border-gold/30'
              }`
            }
          >
            <BookOpen size={14} strokeWidth={2} />
            Notas
          </NavLink>
        </nav>

        <button
          type="button"
          aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          className="md:hidden text-text-secondary hover:text-gold transition-colors p-2 rounded focus-visible:outline-2 focus-visible:outline-gold"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-nav"
            aria-label="Navegación móvil"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="md:hidden overflow-hidden border-t border-border/50 bg-abyss/95 backdrop-blur-md"
          >
            <div className="flex flex-col p-4 gap-2">
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 text-sm font-semibold tracking-wide transition-colors hex-clip-sm ${
                    isActive
                      ? 'bg-gold text-void'
                      : 'text-text-secondary hover:text-text-primary border border-border-light'
                  }`
                }
              >
                <Compass size={16} strokeWidth={2} />
                Inicio
              </NavLink>
              {CATEGORIES.map((c) => {
                const Icon = c.icon
                return (
                  <NavLink
                    key={c.key}
                    to={c.route}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 text-sm font-semibold tracking-wide transition-colors hex-clip-sm ${
                        isActive
                          ? 'bg-gold text-void'
                          : 'text-text-secondary hover:text-text-primary border border-border-light'
                      }`
                    }
                  >
                    <Icon size={16} strokeWidth={2} />
                    {c.label}
                  </NavLink>
                )
              })}
              <NavLink
                to="/notes"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 text-sm font-semibold tracking-wide transition-colors hex-clip-sm ${
                    isActive
                      ? 'bg-gold text-void'
                      : 'text-text-secondary hover:text-text-primary border border-border-light'
                  }`
                }
              >
                <BookOpen size={16} strokeWidth={2} />
                Notas
              </NavLink>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
