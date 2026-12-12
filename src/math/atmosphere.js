import { clamp } from './projections.js'

export const NOISE_TYPES = {
  fbm: 0,
  turbulence: 1,
  ridged: 2,
  voronoi: 3,
}

export const DEFAULT_ATMOSPHERE_LAYER = {
  id: 'atmo-layer-1',
  name: 'Capa Térmica Base',
  enabled: true,
  noiseType: 'fbm',
  height: 0.045,
  noiseScale: 4.2,
  animSpeed: 0.65,
  intensity: 1.0,
  colorCool: '#4FE3D4',
  colorHot: '#FF7A45',
  densityDataUrl: '',
}

export const DEFAULT_ATMOSPHERE_CONFIG = { ...DEFAULT_ATMOSPHERE_LAYER }

export function createNextAtmosphereLayer(existingLayers = []) {
  const maxHeight = existingLayers.reduce(
    (max, layer) => Math.max(max, Number(layer?.height) || 0),
    0.01
  )
  const nextHeight = Math.min(0.35, Number((maxHeight + 0.035).toFixed(3)))
  const index = existingLayers.length + 1
  const paletteCycle = [
    { cool: '#4FE3D4', hot: '#FF7A45' },
    { cool: '#D4A843', hot: '#FF4E2A' },
    { cool: '#4FE3D4', hot: '#9B6BFF' },
  ]
  const pal = paletteCycle[(index - 1) % paletteCycle.length]

  return {
    id: `atmo-layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `Capa ${index}`,
    enabled: true,
    noiseType: index % 2 === 0 ? 'turbulence' : 'fbm',
    height: nextHeight,
    noiseScale: 4.5,
    animSpeed: 0.75,
    intensity: 0.95,
    colorCool: pal.cool,
    colorHot: pal.hot,
    densityDataUrl: '',
  }
}

export function normalToAtmoUV(normal) {
  const len = Math.hypot(normal[0], normal[1], normal[2]) || 1
  const x = normal[0] / len
  const y = clamp(normal[1] / len, -1, 1)
  const z = normal[2] / len

  const lon = Math.atan2(x, z)
  const lat = Math.asin(y)

  const u = lon / (Math.PI * 2) + 0.5
  const v = 0.5 - lat / Math.PI
  return [clamp(u, 0, 1), clamp(v, 0, 1)]
}

export function atmoUVToNormal(u, v) {
  const lon = (u - 0.5) * Math.PI * 2
  const lat = (0.5 - v) * Math.PI
  const cosLat = Math.cos(lat)
  return [cosLat * Math.sin(lon), Math.sin(lat), cosLat * Math.cos(lon)]
}

export function paintAtmosphereDab(
  canvas,
  atmoU,
  atmoV,
  { radiusNorm = 0.075, strength = 0.22, erase = false } = {}
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height

  const lat = (0.5 - atmoV) * Math.PI
  const cosLat = Math.max(Math.cos(lat), 0.22)

  const ry = Math.max(4, radiusNorm * h)
  const rx = Math.max(4, (radiusNorm * w * 0.5) / cosLat)

  const cy = atmoV * h
  const baseCx = atmoU * w

  ctx.save()
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'lighter'

  const offsets = [0]
  if (baseCx - rx < 0) offsets.push(w)
  if (baseCx + rx > w) offsets.push(-w)

  for (const offsetX of offsets) {
    const cx = baseCx + offsetX
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)

    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    const alpha = clamp(strength, 0.02, 1)
    if (erase) {
      grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`)
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${alpha * 0.45})`)
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    } else {
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`)
      grad.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.5})`)
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    }

    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

export function fillUniformAtmosphere(canvas, level = 0.42) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = `rgba(255, 255, 255, ${clamp(level, 0, 1)})`
  ctx.fillRect(0, 0, canvas.width, canvas.height)
}

export function clearAtmosphere(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
}

export function seedInitialAtmosphere(canvas) {
  clearAtmosphere(canvas)
  paintAtmosphereDab(canvas, 0.54, 0.48, { radiusNorm: 0.14, strength: 0.65 })
  paintAtmosphereDab(canvas, 0.48, 0.54, { radiusNorm: 0.11, strength: 0.45 })
  paintAtmosphereDab(canvas, 0.43, 0.46, { radiusNorm: 0.09, strength: 0.35 })
}

export function hydrateCanvasFromDataUrl(canvas, dataUrl, onDone) {
  if (!canvas || !dataUrl || typeof Image === 'undefined') return
  const img = new Image()
  img.onload = () => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    onDone?.()
  }
  img.src = dataUrl
}
