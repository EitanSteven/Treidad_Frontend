import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { safeSetHTML } from '../lib/sanitize'

export default function MarkdownRenderer({ html }) {
  const articleRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const el = articleRef.current
    if (!el) return

    let cancelled = false

    safeSetHTML(el, html).then(() => {
      if (cancelled || !el) return
      // Oculta figuras cuyas imágenes aún no existan en Storage sin mostrar ícono roto
      el.querySelectorAll('img').forEach((img) => {
        img.addEventListener(
          'error',
          () => {
            const figure = img.closest('figure')
            if (figure) figure.style.display = 'none'
          },
          { once: true }
        )
      })
    })

    return () => {
      cancelled = true
    }
  }, [html])

  const handleClick = (e) => {
    const link = e.target.closest('a')
    if (!link) return
    const href = link.getAttribute('href')
    if (href && href.startsWith('/')) {
      e.preventDefault()
      navigate(href)
    }
  }

  return <article ref={articleRef} onClick={handleClick} className="lore-content" />
}
