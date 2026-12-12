import { clamp } from './projections.js'
import { atmoUVToNormal, clearAtmosphere, paintAtmosphereDab } from './atmosphere.js'

const RAD_TO_DEG = 180 / Math.PI
const DEG_TO_RAD = Math.PI / 180

export function normalToLonLat(normal) {
  const len = Math.hypot(normal[0], normal[1], normal[2]) || 1
  const x = normal[0] / len
  const y = clamp(normal[1] / len, -1, 1)
  const z = normal[2] / len
  const lon = Math.atan2(x, z) * RAD_TO_DEG
  const lat = Math.asin(y) * RAD_TO_DEG
  return { lon, lat }
}

export function lonLatToNormal(lonDeg, latDeg) {
  const lon = lonDeg * DEG_TO_RAD
  const lat = clamp(latDeg, -89.9, 89.9) * DEG_TO_RAD
  const cosLat = Math.cos(lat)
  return [cosLat * Math.sin(lon), Math.sin(lat), cosLat * Math.cos(lon)]
}

export function collectPaintedZoneCells(canvas, threshold = 24) {
  if (!canvas) return []
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  const w = canvas.width
  const h = canvas.height
  const data = ctx.getImageData(0, 0, w, h).data
  const cells = []

  for (let y = 0; y < h; y += 2) {
    const v = (y + 0.5) / h
    const latWeight = Math.max(0.15, Math.cos((0.5 - v) * Math.PI))
    for (let x = 0; x < w; x += 2) {
      const alpha = data[(y * w + x) * 4 + 3]
      if (alpha >= threshold) {
        cells.push({
          atmoU: (x + 0.5) / w,
          atmoV: v,
          weight: (alpha / 255) * latWeight,
        })
      }
    }
  }
  return cells
}

export function sampleRandomBreachFromZone(
  cells,
  {
    minSize = 0.07,
    maxSize = 0.16,
    funnelHeight = 0.22,
    durationSec = 6.5,
  } = {},
  rand = Math.random
) {
  if (!Array.isArray(cells) || cells.length === 0) return null

  const picked = cells[Math.floor(rand() * cells.length)]
  const jitterU = clamp(picked.atmoU + (rand() - 0.5) * 0.008, 0, 1)
  const jitterV = clamp(picked.atmoV + (rand() - 0.5) * 0.008, 0.04, 0.96)
  const normal = atmoUVToNormal(jitterU, jitterV)
  const { lon, lat } = normalToLonLat(normal)

  const lo = Math.min(minSize, maxSize)
  const hi = Math.max(minSize, maxSize)
  const size = lo + rand() * (hi - lo)

  return {
    id: `breach-${Date.now()}-${Math.floor(rand() * 1e6)}`,
    lon,
    lat,
    size,
    funnelHeight,
    createdAt: Date.now(),
    durationSec: Math.max(1.5, durationSec),
    life: 0.05,
  }
}

export function seedInitialBreachZone(canvas) {
  if (!canvas) return
  clearAtmosphere(canvas)
  paintAtmosphereDab(canvas, 0.45, 0.48, { radiusNorm: 0.11, strength: 0.72 })
  paintAtmosphereDab(canvas, 0.52, 0.53, { radiusNorm: 0.09, strength: 0.65 })
}
