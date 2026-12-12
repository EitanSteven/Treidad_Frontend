const DEG_TO_RAD = Math.PI / 180
const MAX_MERCATOR_LAT = 85 * DEG_TO_RAD
const MERCATOR_MAX_Y = Math.log(Math.tan(Math.PI / 4 + MAX_MERCATOR_LAT / 2))

export const PROJECTION_MODES = {
  'azimuthal-equal-area': 0,
  mercator: 1,
  equirectangular: 2,
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val))
}

export function getAnchorBasis(centerLonDeg = 0, centerLatDeg = 0) {
  const lon0 = centerLonDeg * DEG_TO_RAD
  const lat0 = centerLatDeg * DEG_TO_RAD

  const cosLat = Math.cos(lat0)
  const sinLat = Math.sin(lat0)
  const cosLon = Math.cos(lon0)
  const sinLon = Math.sin(lon0)

  const F = [cosLat * sinLon, sinLat, cosLat * cosLon]
  const E = [cosLon, 0, -sinLon]
  const N = [-sinLat * sinLon, cosLat, -sinLat * cosLon]

  return { E, N, F }
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function getEffectiveAspect(projection, imageAspect = 1, crop = { w: 1, h: 1 }) {
  const safeW = Math.max(crop?.w || 1, 0.01)
  const safeH = Math.max(crop?.h || 1, 0.01)
  const cropAspect = imageAspect * (safeW / safeH)
  return projection === 'equirectangular' ? cropAspect * 0.5 : cropAspect
}

export function spherePointToImageUV(point, config) {
  const {
    projection = 'azimuthal-equal-area',
    imageAspect = 1,
    transform = {},
  } = config

  const {
    centerLon = 0,
    centerLat = 0,
    scaleX = 1,
    scaleY = 1,
    rotationDeg = 0,
    crop = { x: 0, y: 0, w: 1, h: 1 },
  } = transform

  const len = Math.hypot(point[0], point[1], point[2]) || 1
  const p = [point[0] / len, point[1] / len, point[2] / len]

  const { E, N, F } = getAnchorBasis(centerLon, centerLat)
  const x1 = dot(p, E)
  const y1 = dot(p, N)
  const z1 = dot(p, F)

  const roll = rotationDeg * DEG_TO_RAD
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  const xr = x1 * cosR + y1 * sinR
  const yr = -x1 * sinR + y1 * cosR
  const zr = z1

  let px = 0
  let py = 0
  let valid = true

  if (projection === 'azimuthal-equal-area') {
    if (zr <= -0.9995) {
      valid = false
    } else {
      const k = Math.sqrt(2 / (1 + zr))
      px = (k * xr) / Math.SQRT2
      py = (k * yr) / Math.SQRT2
    }
  } else if (projection === 'mercator') {
    const dLon = Math.atan2(xr, zr)
    const dLat = Math.asin(clamp(yr, -1, 1))
    if (Math.abs(dLat) > MAX_MERCATOR_LAT) {
      valid = false
    } else {
      px = dLon / Math.PI
      py = Math.log(Math.tan(Math.PI / 4 + dLat / 2)) / Math.PI
    }
  } else {
    const dLon = Math.atan2(xr, zr)
    const dLat = Math.asin(clamp(yr, -1, 1))
    px = dLon / Math.PI
    py = dLat / (Math.PI * 0.5)
  }

  if (!valid) {
    return { u: -1, v: -1, localU: -1, localV: -1, inside: false }
  }

  const effAspect = getEffectiveAspect(projection, imageAspect, crop)
  const safeSx = Math.max(scaleX || 1, 0.05)
  const safeSy = Math.max(scaleY || 1, 0.05)

  const localU = 0.5 + (px / (effAspect * safeSx)) * 0.5
  const localV = 0.5 - (py / safeSy) * 0.5

  const inside = localU >= 0 && localU <= 1 && localV >= 0 && localV <= 1
  const u = (crop.x ?? 0) + localU * (crop.w ?? 1)
  const v = (crop.y ?? 0) + localV * (crop.h ?? 1)

  return { u, v, localU, localV, inside }
}

export function imageUVToSpherePoint(u, v, config, radius = 1) {
  const {
    projection = 'azimuthal-equal-area',
    imageAspect = 1,
    transform = {},
  } = config

  const {
    centerLon = 0,
    centerLat = 0,
    scaleX = 1,
    scaleY = 1,
    rotationDeg = 0,
    crop = { x: 0, y: 0, w: 1, h: 1 },
  } = transform

  const localU = (u - (crop.x ?? 0)) / Math.max(crop.w ?? 1, 0.01)
  const localV = (v - (crop.y ?? 0)) / Math.max(crop.h ?? 1, 0.01)

  const effAspect = getEffectiveAspect(projection, imageAspect, crop)
  const safeSx = Math.max(scaleX || 1, 0.05)
  const safeSy = Math.max(scaleY || 1, 0.05)

  const px = (localU - 0.5) * 2 * effAspect * safeSx
  const py = (0.5 - localV) * 2 * safeSy

  let xr = 0
  let yr = 0
  let zr = 1

  if (projection === 'azimuthal-equal-area') {
    const X = px * Math.SQRT2
    const Y = py * Math.SQRT2
    const rho2 = X * X + Y * Y
    if (rho2 >= 3.999) return null
    const factor = Math.sqrt(1 - rho2 / 4)
    xr = X * factor
    yr = Y * factor
    zr = 1 - rho2 / 2
  } else if (projection === 'mercator') {
    if (Math.abs(px) > 1.0001) return null
    const yMerc = py * Math.PI
    if (Math.abs(yMerc) > MERCATOR_MAX_Y) return null
    const dLon = px * Math.PI
    const dLat = 2 * Math.atan(Math.exp(yMerc)) - Math.PI / 2
    const cosLat = Math.cos(dLat)
    xr = cosLat * Math.sin(dLon)
    yr = Math.sin(dLat)
    zr = cosLat * Math.cos(dLon)
  } else {
    if (Math.abs(px) > 1.0001 || Math.abs(py) > 1.0001) return null
    const dLon = px * Math.PI
    const dLat = py * (Math.PI * 0.5)
    const cosLat = Math.cos(dLat)
    xr = cosLat * Math.sin(dLon)
    yr = Math.sin(dLat)
    zr = cosLat * Math.cos(dLon)
  }

  const roll = rotationDeg * DEG_TO_RAD
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  const x1 = xr * cosR - yr * sinR
  const y1 = xr * sinR + yr * cosR
  const z1 = zr

  const { E, N, F } = getAnchorBasis(centerLon, centerLat)
  return [
    (x1 * E[0] + y1 * N[0] + z1 * F[0]) * radius,
    (x1 * E[1] + y1 * N[1] + z1 * F[1]) * radius,
    (x1 * E[2] + y1 * N[2] + z1 * F[2]) * radius,
  ]
}

export function pointInRing(u, v, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const intersect =
      yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi || 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function pointInMultiPolygon(u, v, polygons) {
  if (!Array.isArray(polygons)) return false
  for (const ring of polygons) {
    if (pointInRing(u, v, ring)) return true
  }
  return false
}

export function findTerritoryAtUV(u, v, territories) {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return null
  for (let i = territories.length - 1; i >= 0; i -= 1) {
    const t = territories[i]
    if (pointInMultiPolygon(u, v, t.polygons)) {
      return t
    }
  }
  return null
}

export function computePolygonCentroid(ring) {
  if (!Array.isArray(ring) || ring.length === 0) return [0.5, 0.5]
  let sx = 0
  let sy = 0
  for (const [x, y] of ring) {
    sx += x
    sy += y
  }
  return [sx / ring.length, sy / ring.length]
}

export function hexToRgba(hex, alpha = 1) {
  const clean = (hex || '#D4A843').replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const r = parseInt(full.slice(0, 2), 16) || 0
  const g = parseInt(full.slice(2, 4), 16) || 0
  const b = parseInt(full.slice(4, 6), 16) || 0
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`
}

export function drawTerritoriesOverlayCanvas(
  canvas,
  territories,
  { hoveredId = null, selectedId = null, showTerritories = true } = {}
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  if (!showTerritories || !territories?.length) return

  for (const t of territories) {
    if (!t?.polygons?.length) continue
    const isHovered = t.id === hoveredId
    const isSelected = t.id === selectedId
    const style = t.style || {}
    const fillColor = style.fillColor || '#D4A843'
    const noFill = Boolean(style.noFill)
    const borderColor = style.borderColor || '#F0D78C'
    const rawBorderWidth = Number(style.borderWidth ?? 2)
    const fillOpacity = noFill
      ? 0
      : isHovered || isSelected
        ? (style.hoverOpacity ?? 0.52)
        : (style.fillOpacity ?? 0.24)

    ctx.beginPath()
    for (const ring of t.polygons) {
      if (!ring || ring.length < 3) continue
      ctx.moveTo(ring[0][0] * w, ring[0][1] * h)
      for (let i = 1; i < ring.length; i += 1) {
        ctx.lineTo(ring[i][0] * w, ring[i][1] * h)
      }
      ctx.closePath()
    }

    if (!noFill && fillOpacity > 0) {
      ctx.fillStyle = hexToRgba(fillColor, fillOpacity)
      ctx.fill()
    }

    if (rawBorderWidth > 0) {
      const scaledWidth = Math.max(1, rawBorderWidth * (w / 1000))
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.lineWidth = isHovered || isSelected ? scaledWidth * 1.25 : scaledWidth
      ctx.strokeStyle = hexToRgba(borderColor, isHovered || isSelected ? 1 : 0.92)
      ctx.stroke()
    }
  }
}
