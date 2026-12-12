import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Crop,
  Crosshair,
  Eraser,
  Hand,
  Hexagon,
  Magnet,
  Maximize2,
  MousePointer2,
  PenTool,
  Pipette,
  RotateCcw,
  SprayCan,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  clamp,
  computePolygonCentroid,
  findTerritoryAtUV,
  hexToRgba,
  imageUVToSpherePoint,
  pointInRing,
  spherePointToImageUV,
} from '../../math/projections'
import { normalToAtmoUV, paintAtmosphereDab } from '../../math/atmosphere'
import { lonLatToNormal, normalToLonLat } from '../../math/balances'

function parseHexRgb(hex) {
  const clean = (hex || '#4FE3D4').replace('#', '').padEnd(6, '0').slice(0, 6)
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ]
}

const TOOLS = [
  { id: 'explore', label: 'Explorar', Icon: MousePointer2 },
  { id: 'pan', label: 'Mover', Icon: Hand },
  { id: 'draw', label: 'Pintar territorio', Icon: PenTool },
  { id: 'edit', label: 'Editar vértices', Icon: Hexagon },
  { id: 'aerosol', label: 'Aerosol calor', Icon: SprayCan },
  { id: 'eraser', label: 'Enfriar atmósfera', Icon: Eraser },
  { id: 'eyedropper', label: 'Pickear color', Icon: Pipette },
  { id: 'crop', label: 'Recorte', Icon: Crop },
]

const TOOLS_3D = [
  { id: 'explore', label: 'Explorar', Icon: MousePointer2 },
  { id: 'pan', label: 'Mover', Icon: Hand },
  { id: 'draw', label: 'Pintar territorio', Icon: PenTool },
  { id: 'edit', label: 'Editar vértices', Icon: Hexagon },
  { id: 'delete-polygon', label: 'Borrar polígono', Icon: Trash2 },
  { id: 'aerosol', label: 'Aerosol calor', Icon: SprayCan },
  { id: 'eraser', label: 'Enfriar atmósfera', Icon: Eraser },
  { id: 'eyedropper', label: 'Pickear color', Icon: Pipette },
  { id: 'crop', label: 'Recorte', Icon: Crop },
]

const TOOLS_2D_ONLY = TOOLS_3D.filter((t) =>
  ['explore', 'pan', 'draw', 'edit', 'delete-polygon'].includes(t.id)
)

export default function FlatMap2D({
  config,
  exclusive2D = false,
  editorMode = true,
  showBackground = true,
  onUpdateCrop,
  onPickFillColor,
  territories,
  showTerritories,
  showLabels,
  showAtmosphere = true,
  showBalances = true,
  selectedId,
  hoveredId,
  interactionMode = 'navigate',
  onSetInteractionMode,
  brush,
  zoneBrush,
  activeAtmosphereLayerId,
  atmosphereCanvasesRef,
  atmosphereVersion,
  onAtmosphereDirty,
  breachZoneCanvasRef,
  breachZoneVersion,
  onBreachZoneDirty,
  onPlaceFixedBalance,
  requestedTool = null,
  onRequestedToolHandled,
  onMapTextureReady,
  onHoverTerritory,
  onSelectTerritory,
  onUpdateTerritoryPolygons,
}) {
  const viewportRef = useRef(null)
  const samplerCanvasRef = useRef(null)
  const samplerCtxRef = useRef(null)
  const heatPreviewRef = useRef(null)
  const dragStateRef = useRef(null)
  const readyCbRef = useRef(onMapTextureReady)
  readyCbRef.current = onMapTextureReady

  const [imgSize, setImgSize] = useState({ width: 1600, height: 1000 })
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 })
  const [tool, setTool] = useState('explore')
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [draftPoints, setDraftPoints] = useState([])
  const [cursorUV, setCursorUV] = useState(null)
  const [hoveredRingIdx, setHoveredRingIdx] = useState(null)
  const [eyedropperInfo, setEyedropperInfo] = useState({ hex: null, error: '' })

  useEffect(() => {
    if (!requestedTool) return
    setTool(requestedTool)
    if (requestedTool !== 'draw') setDraftPoints([])
    onRequestedToolHandled?.()
  }, [onRequestedToolHandled, requestedTool])

  // Sync 2D tool when user toggles Aerosol / Breach Zone / Place Balance from sidebar
  useEffect(() => {
    if (interactionMode === 'atmo-add') setTool('aerosol')
    else if (interactionMode === 'atmo-erase') setTool('eraser')
    else if (interactionMode === 'breach-add') setTool('breach-add')
    else if (interactionMode === 'breach-erase') setTool('breach-erase')
    else if (interactionMode === 'place-balance') setTool('place-balance')
    else if (
      tool === 'aerosol' ||
      tool === 'eraser' ||
      tool === 'breach-add' ||
      tool === 'breach-erase' ||
      tool === 'place-balance'
    ) {
      setTool('explore')
    }
  }, [interactionMode])

  const imageAspect = (imgSize.width || 1600) / (imgSize.height || 1000)
  const fullConfig = useMemo(() => ({ ...config, imageAspect }), [config, imageAspect])
  const activeLayer = useMemo(
    () =>
      (config.atmosphereLayers || []).find((l) => l.id === activeAtmosphereLayerId) ||
      null,
    [activeAtmosphereLayerId, config.atmosphereLayers]
  )

  const activeTool = editorMode ? tool : 'explore'
  const visibleTools = exclusive2D ? TOOLS_2D_ONLY : TOOLS_3D

  // Precompute 2D image (u,v) -> equirectangular atmosphere/zone pixel LUT synchronously
  const lutInfo = useMemo(() => {
    if (exclusive2D || !editorMode) return null
    const lw = 320
    const lh = 200
    const sw = 512
    const sh = 256
    const lut = new Int32Array(lw * lh)
    const cropBox = config.transform?.crop || { x: 0, y: 0, w: 1, h: 1 }

    for (let y = 0; y < lh; y += 1) {
      const v = (y + 0.5) / lh
      for (let x = 0; x < lw; x += 1) {
        const u = (x + 0.5) / lw
        const inCrop =
          u >= cropBox.x &&
          u <= cropBox.x + cropBox.w &&
          v >= cropBox.y &&
          v <= cropBox.y + cropBox.h
        if (!inCrop) {
          lut[y * lw + x] = -1
          continue
        }
        const pt = imageUVToSpherePoint(u, v, fullConfig, 1)
        if (!pt) {
          lut[y * lw + x] = -1
          continue
        }
        const [au, av] = normalToAtmoUV(pt)
        const ax = clamp(Math.floor(au * sw), 0, sw - 1)
        const ay = clamp(Math.floor(av * sh), 0, sh - 1)
        lut[y * lw + x] = ay * sw + ax
      }
    }
    return { lut, lw, lh, sw, sh }
  }, [config.projection, config.transform, editorMode, exclusive2D, fullConfig])

  // Render 2D thermal + breach zone overlay
  useEffect(() => {
    const preview = heatPreviewRef.current
    if (!preview || !lutInfo) return
    if (preview.width !== lutInfo.lw) preview.width = lutInfo.lw
    if (preview.height !== lutInfo.lh) preview.height = lutInfo.lh
    const pCtx = preview.getContext('2d')
    if (!pCtx) return

    const atmoSrc = atmosphereCanvasesRef?.current?.[activeAtmosphereLayerId]
    const zoneSrc = breachZoneCanvasRef?.current
    const showAtmo = Boolean(showAtmosphere && activeLayer?.enabled && atmoSrc)
    const showZone = Boolean(
      showBalances &&
        (config.balances?.occasional?.showZoneOverlay ||
          interactionMode === 'breach-add' ||
          interactionMode === 'breach-erase') &&
        zoneSrc
    )

    if (!showAtmo && !showZone) {
      pCtx.clearRect(0, 0, preview.width, preview.height)
      return
    }

    const atmoPixels = showAtmo
      ? atmoSrc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, atmoSrc.width, atmoSrc.height).data
      : null
    const zonePixels = showZone
      ? zoneSrc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, zoneSrc.width, zoneSrc.height).data
      : null

    const outImg = pCtx.createImageData(lutInfo.lw, lutInfo.lh)
    const out = outImg.data
    const [r1, g1, b1] = parseHexRgb(activeLayer?.colorCool)
    const [r2, g2, b2] = parseHexRgb(activeLayer?.colorHot)
    const intensity = activeLayer?.intensity ?? 1

    for (let i = 0; i < lutInfo.lut.length; i += 1) {
      const idx = lutInfo.lut[i]
      if (idx < 0) continue
      const o = i * 4
      let rr = 0
      let gg = 0
      let bb = 0
      let aa = 0

      if (atmoPixels) {
        const dens = (atmoPixels[idx * 4 + 3] / 255) * intensity
        if (dens > 0.01) {
          const t = clamp(dens, 0, 1)
          rr = Math.round(r1 + (r2 - r1) * t)
          gg = Math.round(g1 + (g2 - g1) * t)
          bb = Math.round(b1 + (b2 - b1) * t)
          aa = Math.round(clamp(t * 175, 0, 200))
        }
      }

      if (zonePixels) {
        const zDens = zonePixels[idx * 4 + 3] / 255
        if (zDens > 0.03) {
          const edge = zDens < 0.28 ? 0.55 : 0
          const za = clamp(zDens * 0.72 + edge, 0.28, 0.88)
          rr = Math.round(rr * (1 - za) + 192 * za)
          gg = Math.round(gg * (1 - za) + 132 * za)
          bb = Math.round(bb * (1 - za) + 252 * za)
          aa = Math.max(aa, Math.round(za * 235))
        }
      }

      out[o] = rr
      out[o + 1] = gg
      out[o + 2] = bb
      out[o + 3] = aa
    }
    pCtx.putImageData(outImg, 0, 0)
  }, [
    activeAtmosphereLayerId,
    activeLayer?.colorCool,
    activeLayer?.colorHot,
    activeLayer?.enabled,
    activeLayer?.intensity,
    atmosphereCanvasesRef,
    atmosphereVersion,
    breachZoneCanvasRef,
    breachZoneVersion,
    config.balances?.occasional?.showZoneOverlay,
    interactionMode,
    lutInfo,
    showAtmosphere,
    showBalances,
  ])

  const selectedTerritory = useMemo(
    () => territories.find((t) => t.id === selectedId) || null,
    [selectedId, territories]
  )

  const crop = config.transform?.crop || { x: 0, y: 0, w: 1, h: 1 }

  const fitToScreen = useCallback((w = imgSize.width, h = imgSize.height) => {
    const el = viewportRef.current
    if (!el || !w || !h) return
    const rect = el.getBoundingClientRect()
    const pad = 36
    const sx = (rect.width - pad * 2) / w
    const sy = (rect.height - pad * 2) / h
    const scale = Math.max(0.15, Math.min(sx, sy))
    setView({
      scale,
      x: (rect.width - w * scale) / 2,
      y: (rect.height - h * scale) / 2,
    })
  }, [imgSize.height, imgSize.width])

  useEffect(() => {
    const onResize = () => fitToScreen()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [fitToScreen])

  // Load source image into hidden canvas for eyedropper pixel sampling
  useEffect(() => {
    if (!config.mapImageUrl) {
      readyCbRef.current?.(true)
      return undefined
    }
    let cancelled = false
    readyCbRef.current?.(false)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      const w = img.naturalWidth || 1600
      const h = img.naturalHeight || 1000
      setImgSize({ width: w, height: h })

      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0, w, h)
      samplerCanvasRef.current = c
      samplerCtxRef.current = ctx
      setEyedropperInfo({ hex: null, error: '' })
      readyCbRef.current?.(true)
      requestAnimationFrame(() => fitToScreen(w, h))
    }
    img.onerror = () => {
      if (!cancelled) readyCbRef.current?.(true)
    }
    img.src = config.mapImageUrl
    return () => {
      cancelled = true
    }
  }, [config.mapImageUrl, fitToScreen])

  useEffect(() => {
    if (!editorMode) return undefined
    const onKeyDown = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        setTool('explore')
        setDraftPoints([])
        onSetInteractionMode?.('navigate')
        return
      }
      if (activeTool === 'draw') {
        if (e.key === 'Backspace') {
          e.preventDefault()
          setDraftPoints((prev) => prev.slice(0, -1))
        } else if (e.key === 'Escape') {
          e.preventDefault()
          setDraftPoints([])
        } else if (e.key === 'Enter' && draftPoints.length >= 3) {
          e.preventDefault()
          commitDraftPolygon(draftPoints)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  })

  const clientToImageUV = (clientX, clientY) => {
    const el = viewportRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    const imgX = (clientX - rect.left - view.x) / view.scale
    const imgY = (clientY - rect.top - view.y) / view.scale
    return {
      u: clamp(imgX / imgSize.width, 0, 1),
      v: clamp(imgY / imgSize.height, 0, 1),
      rawInside: imgX >= 0 && imgX <= imgSize.width && imgY >= 0 && imgY <= imgSize.height,
    }
  }

  const applySnapUV = (u, v) => {
    if (!snapEnabled) return [u, v]
    const thresholdPx = 10
    let bestDist = Infinity
    let best = [u, v]
    for (const t of territories) {
      for (const ring of t.polygons || []) {
        for (const [vx, vy] of ring) {
          const dx = (vx - u) * imgSize.width * view.scale
          const dy = (vy - v) * imgSize.height * view.scale
          const dist = Math.hypot(dx, dy)
          if (dist < thresholdPx && dist < bestDist) {
            bestDist = dist
            best = [vx, vy]
          }
        }
      }
    }
    return best
  }

  const sampleColorAtUV = (u, v) => {
    const ctx = samplerCtxRef.current
    if (!ctx) return null
    const px = clamp(Math.floor(u * imgSize.width), 0, imgSize.width - 1)
    const py = clamp(Math.floor(v * imgSize.height), 0, imgSize.height - 1)
    try {
      const data = ctx.getImageData(px, py, 1, 1).data
      const hex = `#${[data[0], data[1], data[2]]
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()}`
      setEyedropperInfo({ hex, error: '' })
      return hex
    } catch {
      setEyedropperInfo({
        hex: null,
        error: 'El origen de esta imagen bloquea lectura de píxeles (CORS).',
      })
      return null
    }
  }

  const commitDraftPolygon = (pts) => {
    if (!selectedTerritory || pts.length < 3) return
    const nextPolygons = [...(selectedTerritory.polygons || []), pts]
    onUpdateTerritoryPolygons(selectedTerritory.id, nextPolygons)
    setDraftPoints([])
  }

  const zoomAt = (factor, clientX, clientY) => {
    const el = viewportRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = clientX ?? rect.left + rect.width / 2
    const cy = clientY ?? rect.top + rect.height / 2
    const px = cx - rect.left
    const py = cy - rect.top

    setView((prev) => {
      const nextScale = clamp(prev.scale * factor, 0.2, 24)
      const ratio = nextScale / prev.scale
      return {
        scale: nextScale,
        x: px - (px - prev.x) * ratio,
        y: py - (py - prev.y) * ratio,
      }
    })
  }

  const handleWheel = (e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16
    zoomAt(factor, e.clientX, e.clientY)
  }

  const handlePointerDown = (e) => {
    const uv = clientToImageUV(e.clientX, e.clientY)
    if (!uv) return

    // Middle click or Pan tool -> pan viewport
    if (e.button === 1 || activeTool === 'pan') {
      e.preventDefault()
      dragStateRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: view.x,
        origY: view.y,
      }
      e.currentTarget.setPointerCapture?.(e.pointerId)
      return
    }

    if (activeTool === 'eyedropper' && e.button === 0) {
      const hex = sampleColorAtUV(uv.u, uv.v)
      if (hex) {
        onPickFillColor?.(hex)
      }
      return
    }

    if (activeTool === 'place-balance' && e.button === 0) {
      const pt = imageUVToSpherePoint(uv.u, uv.v, fullConfig, 1)
      if (pt) {
        const { lon, lat } = normalToLonLat(pt)
        onPlaceFixedBalance?.({ lon: Math.round(lon), lat: Math.round(lat) })
      }
      return
    }

    if ((activeTool === 'aerosol' || activeTool === 'eraser') && e.button === 0) {
      const pt = imageUVToSpherePoint(uv.u, uv.v, fullConfig, 1)
      const canvas = atmosphereCanvasesRef?.current?.[activeAtmosphereLayerId]
      if (pt && canvas) {
        const [au, av] = normalToAtmoUV(pt)
        paintAtmosphereDab(canvas, au, av, {
          radiusNorm: brush?.radius ?? 0.075,
          strength: brush?.strength ?? 0.22,
          erase: activeTool === 'eraser',
        })
        onAtmosphereDirty?.()
      }
      dragStateRef.current = { type: 'atmosphere-spray', erase: activeTool === 'eraser' }
      e.currentTarget.setPointerCapture?.(e.pointerId)
      return
    }

    if ((activeTool === 'breach-add' || activeTool === 'breach-erase') && e.button === 0) {
      const pt = imageUVToSpherePoint(uv.u, uv.v, fullConfig, 1)
      const zCanvas = breachZoneCanvasRef?.current
      if (pt && zCanvas) {
        const [au, av] = normalToAtmoUV(pt)
        paintAtmosphereDab(zCanvas, au, av, {
          radiusNorm: zoneBrush?.radius ?? 0.09,
          strength: 0.28,
          erase: activeTool === 'breach-erase',
        })
        onBreachZoneDirty?.()
      }
      dragStateRef.current = { type: 'breach-spray', erase: activeTool === 'breach-erase' }
      e.currentTarget.setPointerCapture?.(e.pointerId)
      return
    }

    if (activeTool === 'delete-polygon' && e.button === 0 && selectedTerritory) {
      const polys = selectedTerritory.polygons || []
      let hitIdx = -1
      for (let i = polys.length - 1; i >= 0; i -= 1) {
        if (pointInRing(uv.u, uv.v, polys[i])) {
          hitIdx = i
          break
        }
      }
      if (hitIdx >= 0) {
        deletePolygonRing(hitIdx)
      }
      return
    }

    if (activeTool === 'draw' && e.button === 0 && selectedTerritory) {
      const [su, sv] = applySnapUV(uv.u, uv.v)
      if (draftPoints.length >= 3) {
        const [firstU, firstV] = draftPoints[0]
        const distFirstPx = Math.hypot(
          (su - firstU) * imgSize.width * view.scale,
          (sv - firstV) * imgSize.height * view.scale
        )
        if (distFirstPx < 12) {
          commitDraftPolygon(draftPoints)
          return
        }
      }
      setDraftPoints((prev) => [...prev, [Number(su.toFixed(4)), Number(sv.toFixed(4))]])
      return
    }

    if (activeTool === 'explore' && e.button === 0) {
      dragStateRef.current = {
        type: 'explore-maybe-pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: view.x,
        origY: view.y,
        moved: false,
      }
    }
  }

  const handlePointerMove = (e) => {
    const uv = clientToImageUV(e.clientX, e.clientY)
    if (uv) setCursorUV(uv)

    const drag = dragStateRef.current
    if (drag) {
      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      if (drag.type === 'pan') {
        setView((prev) => ({ ...prev, x: drag.origX + dx, y: drag.origY + dy }))
        return
      }
      if (drag.type === 'atmosphere-spray' && uv) {
        const pt = imageUVToSpherePoint(uv.u, uv.v, fullConfig, 1)
        const canvas = atmosphereCanvasesRef?.current?.[activeAtmosphereLayerId]
        if (pt && canvas) {
          const [au, av] = normalToAtmoUV(pt)
          paintAtmosphereDab(canvas, au, av, {
            radiusNorm: brush?.radius ?? 0.075,
            strength: (brush?.strength ?? 0.22) * 0.55,
            erase: drag.erase,
          })
          onAtmosphereDirty?.()
        }
        return
      }
      if (drag.type === 'breach-spray' && uv) {
        const pt = imageUVToSpherePoint(uv.u, uv.v, fullConfig, 1)
        const zCanvas = breachZoneCanvasRef?.current
        if (pt && zCanvas) {
          const [au, av] = normalToAtmoUV(pt)
          paintAtmosphereDab(zCanvas, au, av, {
            radiusNorm: zoneBrush?.radius ?? 0.09,
            strength: 0.16,
            erase: drag.erase,
          })
          onBreachZoneDirty?.()
        }
        return
      }
      if (drag.type === 'explore-maybe-pan') {
        if (Math.hypot(dx, dy) > 4) {
          drag.moved = true
          setView((prev) => ({ ...prev, x: drag.origX + dx, y: drag.origY + dy }))
          onHoverTerritory?.(null, null, null)
        }
        return
      }
      if (drag.type === 'vertex' && uv && selectedTerritory) {
        const [su, sv] = applySnapUV(uv.u, uv.v)
        const nextPolys = selectedTerritory.polygons.map((ring, rIdx) =>
          rIdx === drag.ringIdx
            ? ring.map((pt, pIdx) =>
                pIdx === drag.pointIdx ? [Number(su.toFixed(4)), Number(sv.toFixed(4))] : pt
              )
            : ring
        )
        onUpdateTerritoryPolygons(selectedTerritory.id, nextPolys)
        return
      }
      if (drag.type === 'crop-handle' && uv) {
        const c = drag.origCrop
        const right = c.x + c.w
        const bottom = c.y + c.h
        let nx = c.x
        let ny = c.y
        let nw = c.w
        let nh = c.h

        if (drag.handle.includes('w')) {
          nx = clamp(uv.u, 0, right - 0.08)
          nw = right - nx
        }
        if (drag.handle.includes('e')) {
          nw = clamp(uv.u - c.x, 0.08, 1 - c.x)
        }
        if (drag.handle.includes('n')) {
          ny = clamp(uv.v, 0, bottom - 0.08)
          nh = bottom - ny
        }
        if (drag.handle.includes('s')) {
          nh = clamp(uv.v - c.y, 0.08, 1 - c.y)
        }
        if (drag.handle === 'move') {
          const du = (dx / (imgSize.width * view.scale))
          const dv = (dy / (imgSize.height * view.scale))
          nx = clamp(c.x + du, 0, 1 - c.w)
          ny = clamp(c.y + dv, 0, 1 - c.h)
        }

        onUpdateCrop?.({
          x: Number(nx.toFixed(3)),
          y: Number(ny.toFixed(3)),
          w: Number(nw.toFixed(3)),
          h: Number(nh.toFixed(3)),
        })
        return
      }
    }

    if (!uv) return
    if (tool === 'eyedropper' && uv.rawInside) {
      sampleColorAtUV(uv.u, uv.v)
    }
    if (activeTool === 'delete-polygon' && uv.rawInside && selectedTerritory) {
      const polys = selectedTerritory.polygons || []
      let hitIdx = null
      for (let i = polys.length - 1; i >= 0; i -= 1) {
        if (pointInRing(uv.u, uv.v, polys[i])) {
          hitIdx = i
          break
        }
      }
      setHoveredRingIdx(hitIdx)
      onHoverTerritory?.(null, null, uv)
      return
    }
    if (hoveredRingIdx !== null) {
      setHoveredRingIdx(null)
    }
    if (tool === 'explore' && uv.rawInside && showTerritories) {
      const hit = findTerritoryAtUV(uv.u, uv.v, territories)
      onHoverTerritory?.(hit, { x: e.clientX, y: e.clientY }, { u: uv.u, v: uv.v })
    } else if (tool !== 'explore') {
      onHoverTerritory?.(null, null, uv)
    }
  }

  const handlePointerUp = (e) => {
    const drag = dragStateRef.current
    dragStateRef.current = null
    if (drag?.type === 'explore-maybe-pan' && !drag.moved) {
      const uv = clientToImageUV(e.clientX, e.clientY)
      if (uv?.rawInside) {
        const hit = findTerritoryAtUV(uv.u, uv.v, territories)
        if (hit) onSelectTerritory?.(hit)
      }
    }
  }

  const insertMidpointVertex = (ringIdx, afterIdx, pt) => {
    if (!selectedTerritory) return
    const nextPolys = selectedTerritory.polygons.map((ring, rIdx) => {
      if (rIdx !== ringIdx) return ring
      const copy = [...ring]
      copy.splice(afterIdx + 1, 0, [Number(pt[0].toFixed(4)), Number(pt[1].toFixed(4))])
      return copy
    })
    onUpdateTerritoryPolygons(selectedTerritory.id, nextPolys)
  }

  const deleteVertex = (ringIdx, pointIdx) => {
    if (!selectedTerritory) return
    const nextPolys = selectedTerritory.polygons
      .map((ring, rIdx) => {
        if (rIdx !== ringIdx) return ring
        return ring.filter((_, pIdx) => pIdx !== pointIdx)
      })
      .filter((ring) => ring.length >= 3)
    onUpdateTerritoryPolygons(selectedTerritory.id, nextPolys)
  }

  const deletePolygonRing = (ringIdx) => {
    if (!selectedTerritory) return
    const nextPolys = (selectedTerritory.polygons || []).filter((_, rIdx) => rIdx !== ringIdx)
    setHoveredRingIdx(null)
    onUpdateTerritoryPolygons(selectedTerritory.id, nextPolys)
  }

  const zoomPercent = Math.round(view.scale * 100)
  const vertexRadius = Math.max(4, 5.5 / view.scale)

  return (
    <div
      className={`relative h-full w-full overflow-hidden select-none ${
        showBackground ? 'bg-void' : 'bg-transparent'
      }`}
    >
      {/* Floating 2D Tools Bar + Active Help Hint (Editor only) */}
      {editorMode && (
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-col items-start gap-1.5">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 border border-border-light bg-surface/92 px-2 py-1.5 backdrop-blur-md shadow-xl hex-clip-sm">
          {visibleTools.map(({ id, label, Icon }) => {
            const active = activeTool === id
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={active}
                onClick={() => {
                  setTool(id)
                  setHoveredRingIdx(null)
                  if (id !== 'draw') setDraftPoints([])
                  if (onSetInteractionMode) {
                    if (id === 'aerosol') onSetInteractionMode('atmo-add')
                    else if (id === 'eraser') onSetInteractionMode('atmo-erase')
                    else if (interactionMode !== 'navigate') onSetInteractionMode('navigate')
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-gold text-void'
                    : 'text-text-secondary hover:bg-elevated hover:text-text-primary'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                <span className="hidden xl:inline">{label}</span>
              </button>
            )
          })}

          <span className="mx-1 h-5 w-px bg-border-light" aria-hidden="true" />

          <button
            type="button"
            title="Snap magnético a vértices cercanos"
            aria-pressed={snapEnabled}
            onClick={() => setSnapEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold transition-colors ${
              snapEnabled ? 'text-cyan bg-cyan/15' : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <Magnet size={14} aria-hidden="true" />
            <span className="hidden md:inline">Snap</span>
          </button>

          {activeTool === 'draw' && (
            <>
              <span className="mx-1 h-5 w-px bg-border-light" aria-hidden="true" />
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-text-secondary hover:text-gold disabled:opacity-40"
                title="Deshacer último vértice (Backspace)"
              >
                <Undo2 size={14} /> Deshacer
              </button>
              <button
                type="button"
                disabled={draftPoints.length < 3 || !selectedTerritory}
                onClick={() => commitDraftPolygon(draftPoints)}
                className="inline-flex items-center gap-1 bg-whar/90 px-2.5 py-1 text-xs font-bold text-void hover:brightness-110 disabled:opacity-40"
              >
                <Check size={14} /> Cerrar anillo ({draftPoints.length})
              </button>
              {draftPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftPoints([])}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-ember hover:bg-ember/15"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </>
          )}
          </div>

          {(activeTool === 'edit' ||
            activeTool === 'crop' ||
            activeTool === 'draw' ||
            activeTool === 'delete-polygon') && (
            <div className="border border-border-light bg-abyss/88 px-3 py-1.5 text-[11px] font-mono text-text-secondary backdrop-blur-sm">
              {activeTool === 'draw' &&
                `Dibujando en "${selectedTerritory?.title || '—'}": click añade vértice · Enter/doble click cierra · Espacio = Explorar`}
              {activeTool === 'edit' &&
                `Editando "${selectedTerritory?.title || '—'}": arrastra nodos · click (+) inserta · click derecho elimina · Espacio = Explorar`}
              {activeTool === 'delete-polygon' &&
                `Borrando en "${selectedTerritory?.title || '—'}": click en un polígono o su ✕ para quitarlo · Espacio = Explorar`}
              {activeTool === 'crop' &&
                'Arrastra bordes o esquinas doradas para recortar · Espacio = Explorar'}
            </div>
          )}
        </div>
      )}

      {/* Bottom-right Zoom + Coordinate Readout (leaves bottom-left free for floating modal buttons) */}
      <div className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-2 border border-border-light bg-surface/92 px-2.5 py-1.5 text-xs font-mono text-text-secondary backdrop-blur-md hex-clip-sm">
        <button
          type="button"
          aria-label="Alejar"
          onClick={() => zoomAt(1 / 1.3)}
          className="p-1 hover:text-gold"
        >
          <ZoomOut size={14} />
        </button>
        <span className="min-w-[46px] text-center text-text-primary">{zoomPercent}%</span>
        <button
          type="button"
          aria-label="Acercar"
          onClick={() => zoomAt(1.3)}
          className="p-1 hover:text-gold"
        >
          <ZoomIn size={14} />
        </button>
        <button
          type="button"
          title="Encuadrar mapa"
          onClick={() => fitToScreen()}
          className="p-1 hover:text-cyan"
        >
          <Maximize2 size={13} />
        </button>

        {editorMode && cursorUV && (
          <span className="border-l border-border-light pl-2 text-[11px] text-text-muted">
            u:{cursorUV.u.toFixed(4)} v:{cursorUV.v.toFixed(4)}
          </span>
        )}

        {editorMode && activeTool === 'eyedropper' && (
          <span className="flex items-center gap-1.5 border-l border-border-light pl-2 text-[11px]">
            {eyedropperInfo.hex ? (
              <>
                <span
                  className="inline-block h-3.5 w-3.5 border border-white/50"
                  style={{ backgroundColor: eyedropperInfo.hex }}
                />
                <span className="text-gold-light">{eyedropperInfo.hex} (click para rellenar)</span>
              </>
            ) : (
              <span className="text-ember">{eyedropperInfo.error || 'Mueve sobre la imagen...'}</span>
            )}
          </span>
        )}

        {(editorMode && (activeTool === 'draw' || activeTool === 'delete-polygon') && !selectedTerritory) && (
          <span className="border-l border-border-light pl-2 text-ember">
            Selecciona o crea un territorio en el panel derecho.
          </span>
        )}
      </div>

      {/* Interactive Pan/Zoom Canvas */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => {
          if (activeTool === 'draw' && draftPoints.length >= 3) {
            commitDraftPolygon(draftPoints)
          }
        }}
        onContextMenu={(e) => {
          if (activeTool === 'edit') e.preventDefault()
        }}
        className={`h-full w-full ${
          activeTool === 'pan'
            ? 'cursor-grab active:cursor-grabbing'
            : activeTool === 'draw' ||
                activeTool === 'eyedropper' ||
                activeTool === 'aerosol' ||
                activeTool === 'eraser' ||
                activeTool === 'breach-add' ||
                activeTool === 'breach-erase' ||
                activeTool === 'place-balance'
              ? 'cursor-crosshair'
              : activeTool === 'delete-polygon'
                ? hoveredRingIdx !== null
                  ? 'cursor-pointer'
                  : 'cursor-crosshair'
                : hoveredId && activeTool === 'explore'
                  ? 'cursor-pointer'
                  : 'cursor-default'
        }`}
      >
        <div
          style={{
            width: imgSize.width,
            height: imgSize.height,
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            transformOrigin: '0 0',
          }}
          className="relative"
        >
          <img
            src={config.mapImageUrl}
            alt={config.title || 'Mapa de Treidad'}
            draggable={false}
            className="block h-full w-full pointer-events-none"
          />

          {/* Live Atmosphere Thermal Layer Overlay in 2D (3D Globe Editor only) */}
          {!exclusive2D && editorMode && (
            <canvas
              ref={heatPreviewRef}
              width={320}
              height={200}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}

          {/* SVG Vector Layer for Territories, Vertices & Crop Frame */}
          <svg
            viewBox={`0 0 ${imgSize.width} ${imgSize.height}`}
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            {/* Crop dimming overlay (3D Globe Editor only) */}
            {!exclusive2D &&
              editorMode &&
              (activeTool === 'crop' || crop.x > 0 || crop.y > 0 || crop.w < 1 || crop.h < 1) && (
              <g pointerEvents={activeTool === 'crop' ? 'auto' : 'none'}>
                <path
                  fill="rgba(6, 10, 18, 0.56)"
                  fillRule="evenodd"
                  d={`M 0 0 H ${imgSize.width} V ${imgSize.height} H 0 Z M ${crop.x * imgSize.width} ${crop.y * imgSize.height} H ${(crop.x + crop.w) * imgSize.width} V ${(crop.y + crop.h) * imgSize.height} H ${crop.x * imgSize.width} Z`}
                />
                <rect
                  x={crop.x * imgSize.width}
                  y={crop.y * imgSize.height}
                  width={crop.w * imgSize.width}
                  height={crop.h * imgSize.height}
                  fill="transparent"
                  stroke="#D4A843"
                  strokeDasharray="6 4"
                  strokeWidth={activeTool === 'crop' ? 2 : 1}
                  vectorEffect="non-scaling-stroke"
                  className={activeTool === 'crop' ? 'cursor-move' : ''}
                  onPointerDown={(e) => {
                    if (activeTool !== 'crop') return
                    e.stopPropagation()
                    dragStateRef.current = {
                      type: 'crop-handle',
                      handle: 'move',
                      startX: e.clientX,
                      startY: e.clientY,
                      origCrop: { ...crop },
                    }
                  }}
                />
                {activeTool === 'crop' &&
                  [
                    { id: 'nw', x: crop.x, y: crop.y, cursor: 'nwse-resize' },
                    { id: 'ne', x: crop.x + crop.w, y: crop.y, cursor: 'nesw-resize' },
                    { id: 'sw', x: crop.x, y: crop.y + crop.h, cursor: 'nesw-resize' },
                    { id: 'se', x: crop.x + crop.w, y: crop.y + crop.h, cursor: 'nwse-resize' },
                    { id: 'n', x: crop.x + crop.w / 2, y: crop.y, cursor: 'ns-resize' },
                    { id: 's', x: crop.x + crop.w / 2, y: crop.y + crop.h, cursor: 'ns-resize' },
                    { id: 'w', x: crop.x, y: crop.y + crop.h / 2, cursor: 'ew-resize' },
                    { id: 'e', x: crop.x + crop.w, y: crop.y + crop.h / 2, cursor: 'ew-resize' },
                  ].map((h) => (
                    <rect
                      key={h.id}
                      x={h.x * imgSize.width - vertexRadius * 1.4}
                      y={h.y * imgSize.height - vertexRadius * 1.4}
                      width={vertexRadius * 2.8}
                      height={vertexRadius * 2.8}
                      fill="#F0D78C"
                      stroke="#060A12"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                      style={{ cursor: h.cursor }}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        dragStateRef.current = {
                          type: 'crop-handle',
                          handle: h.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origCrop: { ...crop },
                        }
                      }}
                    />
                  ))}
              </g>
            )}

            {/* Fixed Balances Markers on 2D Map (3D Globe Editor only) */}
            {!exclusive2D &&
              editorMode &&
              showBalances &&
              (config.balances?.fixed || []).map((b) => {
              const norm = lonLatToNormal(b.lon, b.lat)
              const res = spherePointToImageUV(norm, fullConfig)
              if (!res.inside) return null
              const cx = res.u * imgSize.width
              const cy = res.v * imgSize.height
              const rPx = Math.max(12, b.size * imgSize.width * 0.22)
              return (
                <g key={b.id} pointerEvents="none">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={rPx}
                    fill="rgba(8, 10, 22, 0.58)"
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={Math.max(3, rPx * 0.2)}
                    fill="#FFFFFF"
                  />
                </g>
              )
            })}

            {/* Existing Territory Polygons */}
            {showTerritories &&
              territories.map((t) => {
                const isHovered = t.id === hoveredId
                const isSelected = t.id === selectedId
                const noFill = Boolean(t.style?.noFill)
                const baseBorderWidth = Number(t.style?.borderWidth ?? 2)
                const defaultFill = noFill
                  ? 'transparent'
                  : hexToRgba(
                      t.style?.fillColor || '#D4A843',
                      isHovered || isSelected
                        ? (t.style?.hoverOpacity ?? 0.5)
                        : (t.style?.fillOpacity ?? 0.24)
                    )
                const defaultStroke = t.style?.borderColor || '#F0D78C'
                const computedWidth =
                  baseBorderWidth <= 0
                    ? 0
                    : isHovered || isSelected
                      ? baseBorderWidth * 1.25
                      : baseBorderWidth

                return (
                  <g key={t.id}>
                    {(t.polygons || []).map((ring, rIdx) => {
                      if (!ring || ring.length < 3) return null
                      const isDeleteHovered =
                        editorMode &&
                        activeTool === 'delete-polygon' &&
                        isSelected &&
                        hoveredRingIdx === rIdx
                      const pointsStr = ring
                        .map(([u, v]) => `${u * imgSize.width},${v * imgSize.height}`)
                        .join(' ')
                      return (
                        <polygon
                          key={rIdx}
                          points={pointsStr}
                          fill={isDeleteHovered ? 'rgba(255, 122, 69, 0.52)' : defaultFill}
                          stroke={
                            isDeleteHovered
                              ? '#FF7A45'
                              : computedWidth > 0
                                ? defaultStroke
                                : 'none'
                          }
                          strokeWidth={isDeleteHovered ? Math.max(3, computedWidth) : computedWidth}
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )
                    })}
                  </g>
                )
              })}

            {/* Clickable Delete Ring Badges when Borrar Polígono tool is active */}
            {editorMode &&
              activeTool === 'delete-polygon' &&
              selectedTerritory?.polygons?.map((ring, rIdx) => {
                if (!ring || ring.length < 3) return null
                const [cu, cv] = computePolygonCentroid(ring)
                const cx = cu * imgSize.width
                const cy = cv * imgSize.height
                const badgeR = Math.max(9, 11 / view.scale)
                return (
                  <g
                    key={`del-ring-${rIdx}`}
                    className="cursor-pointer"
                    onPointerEnter={() => setHoveredRingIdx(rIdx)}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      deletePolygonRing(rIdx)
                    }}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={badgeR}
                      fill="#060A12"
                      stroke="#FF7A45"
                      strokeWidth={1.8}
                      vectorEffect="non-scaling-stroke"
                    />
                    <text
                      x={cx}
                      y={cy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FF7A45"
                      fontSize={badgeR * 1.15}
                      fontWeight="bold"
                      pointerEvents="none"
                    >
                      ✕
                    </text>
                  </g>
                )
              })}

            {/* Vertex & Edge Midpoint Handles when Edit Tool is active on Selected Territory */}
            {editorMode &&
              activeTool === 'edit' &&
              selectedTerritory?.polygons?.map((ring, rIdx) => (
                <g key={`edit-${rIdx}`}>
                  {ring.map(([u, v], pIdx) => {
                    const nextPt = ring[(pIdx + 1) % ring.length]
                    const midU = (u + nextPt[0]) / 2
                    const midV = (v + nextPt[1]) / 2
                    return (
                      <g key={pIdx}>
                        {/* Edge midpoint button to insert vertex */}
                        <circle
                          cx={midU * imgSize.width}
                          cy={midV * imgSize.height}
                          r={vertexRadius * 0.72}
                          fill="rgba(79, 227, 212, 0.35)"
                          stroke="#4FE3D4"
                          strokeWidth={1.2}
                          vectorEffect="non-scaling-stroke"
                          className="cursor-cell"
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            insertMidpointVertex(rIdx, pIdx, [midU, midV])
                          }}
                        />
                        {/* Draggable vertex */}
                        <circle
                          cx={u * imgSize.width}
                          cy={v * imgSize.height}
                          r={vertexRadius * 1.1}
                          fill="#F0D78C"
                          stroke="#060A12"
                          strokeWidth={1.6}
                          vectorEffect="non-scaling-stroke"
                          className="cursor-move"
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            if (e.button === 2) {
                              deleteVertex(rIdx, pIdx)
                              return
                            }
                            dragStateRef.current = {
                              type: 'vertex',
                              ringIdx: rIdx,
                              pointIdx: pIdx,
                            }
                          }}
                        />
                      </g>
                    )
                  })}
                </g>
              ))}

            {/* Active Draft Polygon while Drawing */}
            {editorMode && activeTool === 'draw' && draftPoints.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={[
                    ...draftPoints,
                    ...(cursorUV ? [[cursorUV.u, cursorUV.v]] : []),
                  ]
                    .map(([u, v]) => `${u * imgSize.width},${v * imgSize.height}`)
                    .join(' ')}
                  fill="none"
                  stroke="#4FE3D4"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />
                {draftPoints.map(([u, v], idx) => (
                  <circle
                    key={idx}
                    cx={u * imgSize.width}
                    cy={v * imgSize.height}
                    r={idx === 0 ? vertexRadius * 1.45 : vertexRadius}
                    fill={idx === 0 ? '#4FE3D4' : '#F0D78C'}
                    stroke="#060A12"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}
          </svg>

          {/* 2D Labels positioned over territory centroids */}
          {showLabels &&
            territories.map((t) => {
              const anchor =
                t.labelAnchor ||
                (t.polygons?.[0]?.length ? computePolygonCentroid(t.polygons[0]) : null)
              if (!anchor) return null
              const isHighlighted = t.id === hoveredId || t.id === selectedId
              const nonBlockingLabel =
                editorMode &&
                (activeTool === 'draw' ||
                  activeTool === 'edit' ||
                  activeTool === 'delete-polygon')
              return (
                <button
                  key={`label-${t.id}`}
                  type="button"
                  onClick={(e) => {
                    if (nonBlockingLabel) return
                    e.stopPropagation()
                    onSelectTerritory?.(t)
                  }}
                  style={{
                    left: `${anchor[0] * 100}%`,
                    top: `${anchor[1] * 100}%`,
                    transform: `translate(-50%, -50%) scale(${1 / view.scale})`,
                    fontFamily: 'var(--font-cinzel)',
                  }}
                  className={`absolute whitespace-nowrap border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] backdrop-blur-sm transition-colors hex-clip-sm ${
                    nonBlockingLabel ? 'pointer-events-none opacity-25' : ''
                  } ${
                    isHighlighted
                      ? 'border-gold bg-abyss/95 text-gold-light'
                      : 'border-border-light/80 bg-abyss/80 text-text-primary hover:border-gold'
                  }`}
                >
                  {t.title}
                </button>
              )
            })}
        </div>
      </div>

      {/* Crop Reset quick pill when crop tool is active */}
      {!exclusive2D && editorMode && activeTool === 'crop' && (
        <div className="absolute bottom-14 right-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateCrop?.({ x: 0, y: 0, w: 1, h: 1 })}
            className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary hover:text-gold hex-clip-sm"
          >
            <RotateCcw size={13} /> Sin recorte (100%)
          </button>
          <button
            type="button"
            onClick={() => onUpdateCrop?.({ x: 0, y: 0.02, w: 0.61, h: 0.96 })}
            className="inline-flex items-center gap-1.5 border border-gold/45 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-gold-light hover:bg-gold hover:text-void hex-clip-sm"
          >
            <Crosshair size={13} /> Recorte mapa Treidad
          </button>
        </div>
      )}
    </div>
  )
}
