const ALLOWED_ELEMENTS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'strong',
  'em',
  'code',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'a',
  'figure',
  'img',
  'figcaption',
]

const ALLOWED_ATTRIBUTES = [
  'id',
  'href',
  'src',
  'alt',
  'class',
  'loading',
  'decoding',
  'target',
  'rel',
  'style',
]

let domPurifyPromise

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod)
  return domPurifyPromise
}

export async function safeSetHTML(el, html) {
  if (!el) return
  if ('setHTML' in Element.prototype) {
    el.setHTML(html, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRIBUTES,
      },
    })
    return
  }

  const DOMPurify = await loadDOMPurify()
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  })
}
