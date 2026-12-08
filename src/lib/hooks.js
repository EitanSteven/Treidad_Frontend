import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { fetchAllNotes } from '../api/notes'

const MAX_WAKEUP_ATTEMPTS = 3
const WAKEUP_WAIT_SECONDS = 30
const LOADER_CYCLE_MS = 3400

// Registra las secciones ya cargadas en la sesión actual para poder saltar la espera en visitas posteriores
const loadedSections = new Set()

export function useFetch(fetchFn, deps = [], { minLoader = true } = {}) {
  const { pathname } = useLocation()
  const depsKey = JSON.stringify(deps)
  const fetchRef = useRef(fetchFn)
  const [manualTrigger, setManualTrigger] = useState(0)

  const [state, setState] = useState({
    key: null,
    data: null,
    error: null,
    wakingUp: false,
    attempt: 1,
    countdown: 0,
  })

  useEffect(() => {
    fetchRef.current = fetchFn
  })

  useEffect(() => {
    let cancelled = false
    let timerId = null
    let tickId = null
    let minCycleTimer = null
    const currentKey = `${pathname}::${depsKey}::${manualTrigger}`
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const shouldPlayFullLoader = minLoader && !loadedSections.has(pathname) && !prefersReduced
    const minWaitPromise = shouldPlayFullLoader
      ? new Promise((resolve) => {
          minCycleTimer = setTimeout(resolve, LOADER_CYCLE_MS)
        })
      : Promise.resolve()

    const runAttempt = (attemptNum) => {
      if (cancelled) return

      const fetchPromise = fetchRef.current()
      const awaited = attemptNum === 1 ? Promise.all([fetchPromise, minWaitPromise]) : fetchPromise

      awaited
        .then((result) => {
          const data = attemptNum === 1 ? result[0] : result
          if (!cancelled) {
            if (minLoader) loadedSections.add(pathname)
            setState({
              key: currentKey,
              data,
              error: null,
              wakingUp: false,
              attempt: attemptNum,
              countdown: 0,
            })
          }
        })
        .catch((err) => {
          if (cancelled) return

          if (err?.isWakeupError && attemptNum < MAX_WAKEUP_ATTEMPTS) {
            let remaining = WAKEUP_WAIT_SECONDS
            setState({
              key: null,
              data: null,
              error: null,
              wakingUp: true,
              attempt: attemptNum,
              countdown: remaining,
            })

            tickId = setInterval(() => {
              if (cancelled) return
              remaining -= 1
              setState((prev) => ({
                ...prev,
                countdown: Math.max(0, remaining),
              }))
              if (remaining <= 0 && tickId) {
                clearInterval(tickId)
                tickId = null
              }
            }, 1000)

            timerId = setTimeout(() => {
              if (tickId) {
                clearInterval(tickId)
                tickId = null
              }
              if (!cancelled) {
                const nextAttempt = attemptNum + 1
                setState((prev) => ({
                  ...prev,
                  wakingUp: true,
                  attempt: nextAttempt,
                  countdown: 0,
                }))
                runAttempt(nextAttempt)
              }
            }, WAKEUP_WAIT_SECONDS * 1000)
          } else {
            setState({
              key: currentKey,
              data: null,
              error:
                err?.isWakeupError && attemptNum >= MAX_WAKEUP_ATTEMPTS
                  ? 'No se pudo conectar con el servidor después de 3 intentos.'
                  : err.message,
              wakingUp: false,
              attempt: attemptNum,
              countdown: 0,
            })
          }
        })
    }

    runAttempt(1)

    return () => {
      cancelled = true
      if (timerId) clearTimeout(timerId)
      if (tickId) clearInterval(tickId)
      if (minCycleTimer) clearTimeout(minCycleTimer)
    }
  }, [pathname, depsKey, manualTrigger, minLoader])

  const currentKey = `${pathname}::${depsKey}::${manualTrigger}`
  const loading = state.key !== currentKey

  const retry = useCallback(() => {
    setManualTrigger((n) => n + 1)
  }, [])

  return {
    data: loading ? null : state.data,
    loading,
    error: loading ? null : state.error,
    wakingUp: loading && state.wakingUp,
    attempt: state.attempt,
    maxAttempts: MAX_WAKEUP_ATTEMPTS,
    countdown: state.countdown,
    retry,
  }
}

export function useScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
}

export function useNotesIndex() {
  const [notes, setNotes] = useState([])
  useEffect(() => {
    fetchAllNotes()
      .then(setNotes)
      .catch(() => {})
  }, [])
  return notes
}
