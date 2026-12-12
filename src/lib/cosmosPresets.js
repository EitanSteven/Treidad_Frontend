export function generateNebulaDataUrl(variant = 'treidad') {
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.fillStyle = '#050811'
  ctx.fillRect(0, 0, 1024, 512)

  const palettes = {
    treidad: [
      ['rgba(79, 227, 212, 0.28)', 280, 220, 260],
      ['rgba(212, 168, 67, 0.22)', 680, 290, 240],
      ['rgba(155, 107, 255, 0.24)', 510, 170, 280],
    ],
    void: [
      ['rgba(143, 168, 200, 0.24)', 420, 260, 320],
      ['rgba(79, 227, 212, 0.16)', 760, 180, 250],
    ],
  }

  for (const [color, x, y, r] of palettes[variant] || palettes.treidad) {
    const grad = ctx.createRadialGradient(x, y, 8, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, 'rgba(5, 8, 17, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 512)
  }

  const band = ctx.createLinearGradient(0, 420, 1024, 90)
  band.addColorStop(0, 'rgba(12, 17, 32, 0)')
  band.addColorStop(0.5, 'rgba(79, 227, 212, 0.12)')
  band.addColorStop(1, 'rgba(12, 17, 32, 0)')
  ctx.fillStyle = band
  ctx.fillRect(0, 0, 1024, 512)

  return canvas.toDataURL('image/png')
}
