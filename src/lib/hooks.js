import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { fetchAllNotes } from '../api/notes'

export function useFetch(fetchFn, deps = []) {
  const depsKey = JSON.stringify(deps)
  const fetchRef = useRef(fetchFn)
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    fetchRef.current = fetchFn
  })

  useEffect(() => {
    let cancelled = false
    fetchRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ key: depsKey, data, error: null })
      })
      .catch((err) => {
        if (!cancelled) setState({ key: depsKey, data: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [depsKey])

  const loading = state.key !== depsKey
  return {
    data: loading ? null : state.data,
    loading,
    error: loading ? null : state.error,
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
