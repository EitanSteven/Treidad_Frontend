import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GlobeCanvas3D from './GlobeCanvas3D'
import FlatMap2D from './FlatMap2D'
import TerritoryHoverCard from './TerritoryHoverCard'
import MapSkeletonLoader from './MapSkeletonLoader'
import { hydrateCanvasFromDataUrl, seedInitialAtmosphere } from '../../math/atmosphere'
import {
  collectPaintedZoneCells,
  sampleRandomBreachFromZone,
  seedInitialBreachZone,
} from '../../math/balances'
import { getRouteForEntry } from '../../lib/mapping'

/**
 * Reusable read-only interactive map viewer for both 3D Globes and 2D Flat Maps.
 * Visibility props (`showBackground`, `showBalances`, `showAtmosphere`) are strictly controlled
 * by the parent/embed tag and never exposed as user toggles.
 */
export default function TreidadMapViewer({
  mapConfig,
  territories = [],
  forceMode = null, // optional override: '2d' | '3d'
  showBackground = true,
  showBalances = true,
  showAtmosphere = true,
  showTerritories = true,
  showLabels = true,
  autoRotate = false,
  atmosphereCanvasesRef: externalAtmoRef = null,
  atmosphereVersion = 0,
  breachZoneCanvasRef: externalZoneRef = null,
  breachZoneVersion = 0,
  occasionalBreaches: externalBreaches = null,
  onSelectTerritory,
  className = 'h-[460px] w-full',
}) {
  const navigate = useNavigate()
  const [hoverState, setHoverState] = useState({ territory: null, pos: null })
  const [selectedId, setSelectedId] = useState(null)
  const [internalAtmoVersion, setInternalAtmoVersion] = useState(0)
  const [internalZoneVersion, setInternalZoneVersion] = useState(0)
  const [textureReady, setTextureReady] = useState(false)

  const resolvedMode =
    forceMode === '2d' || mapConfig?.mapType === 'flat-2d' ? '2d' : '3d'

  useEffect(() => {
    setTextureReady(!mapConfig?.mapImageUrl)
  }, [mapConfig?.mapImageUrl, resolvedMode])

  const fallbackAtmoRef = useRef({})
  const fallbackZoneRef = useRef(null)

  useEffect(() => {
    if (externalAtmoRef || typeof document === 'undefined') {
      return
    }
    if (resolvedMode !== '3d' || !showAtmosphere) {
      fallbackAtmoRef.current = {}
      setInternalAtmoVersion((v) => v + 1)
      return
    }
    const nextStore = {}
    for (const layer of mapConfig?.atmosphereLayers || []) {
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 256
      if (layer.densityDataUrl) {
        hydrateCanvasFromDataUrl(c, layer.densityDataUrl, () =>
          setInternalAtmoVersion((v) => v + 1)
        )
      } else if (!mapConfig?.isPersisted) {
        seedInitialAtmosphere(c)
      }
      nextStore[layer.id] = c
    }
    fallbackAtmoRef.current = nextStore
    setInternalAtmoVersion((v) => v + 1)
  }, [
    externalAtmoRef,
    mapConfig?.atmosphereLayers,
    mapConfig?.isPersisted,
    mapConfig?.slug,
    resolvedMode,
    showAtmosphere,
  ])

  useEffect(() => {
    if (externalZoneRef || typeof document === 'undefined') {
      return
    }
    if (resolvedMode !== '3d' || !showBalances) {
      fallbackZoneRef.current = null
      setInternalZoneVersion((v) => v + 1)
      return
    }
    const zc = document.createElement('canvas')
    zc.width = 512
    zc.height = 256
    const zoneUrl = mapConfig?.balances?.occasional?.breachZoneDataUrl
    if (zoneUrl) {
      hydrateCanvasFromDataUrl(zc, zoneUrl, () => setInternalZoneVersion((v) => v + 1))
    } else if (!mapConfig?.isPersisted) {
      seedInitialBreachZone(zc)
    }
    fallbackZoneRef.current = zc
    setInternalZoneVersion((v) => v + 1)
  }, [
    externalZoneRef,
    mapConfig?.balances?.occasional?.breachZoneDataUrl,
    mapConfig?.isPersisted,
    mapConfig?.slug,
    resolvedMode,
    showBalances,
  ])

  const [internalBreaches, setInternalBreaches] = useState([])
  useEffect(() => {
    if (resolvedMode !== '3d' || !showBalances || externalBreaches) {
      setInternalBreaches([])
      return undefined
    }
    const occ = mapConfig?.balances?.occasional
    const zoneCanvas = fallbackZoneRef.current
    if (!occ?.enabled || !zoneCanvas) {
      setInternalBreaches([])
      return undefined
    }
    const cells = collectPaintedZoneCells(zoneCanvas)
    if (!cells.length) {
      setInternalBreaches([])
      return undefined
    }

    const spawnTimer = window.setInterval(() => {
      setInternalBreaches((prev) => {
        if (prev.length >= (occ.maxConcurrent ?? 4)) return prev
        const next = sampleRandomBreachFromZone(cells, {
          minSize: occ.minSize ?? 0.07,
          maxSize: occ.maxSize ?? 0.16,
          funnelHeight: occ.funnelHeight ?? 0.22,
          durationSec: occ.durationSec ?? 6.5,
        })
        return next ? [...prev, next] : prev
      })
    }, Math.max(500, (occ.spawnIntervalSec ?? 3.5) * 1000))

    const lifeTimer = window.setInterval(() => {
      const now = Date.now()
      setInternalBreaches((prev) =>
        prev
          .map((b) => {
            const progress = (now - b.createdAt) / 1000 / b.durationSec
            if (progress >= 1) return null
            return { ...b, life: Math.sin(progress * Math.PI) }
          })
          .filter(Boolean)
      )
    }, 90)

    return () => {
      window.clearInterval(spawnTimer)
      window.clearInterval(lifeTimer)
    }
  }, [
    externalBreaches,
    internalZoneVersion,
    mapConfig?.balances?.occasional,
    resolvedMode,
    showBalances,
  ])

  const filteredTerritories = useMemo(() => {
    if (!mapConfig?.slug) return territories
    return territories.filter((t) => (t.mapSlug || 'mapa-treidad') === mapConfig.slug)
  }, [mapConfig?.slug, territories])

  if (!mapConfig) {
    return (
      <MapSkeletonLoader
        mode={forceMode === '2d' ? '2d' : '3d'}
        showBackground={showBackground}
        className={className}
      />
    )
  }

  const activeLayerId = mapConfig.atmosphereLayers?.[0]?.id || null

  const handleTerritoryClick = (territory) => {
    setSelectedId(territory.id)
    if (onSelectTerritory) {
      onSelectTerritory(territory)
      return
    }
    const target = territory.linkedNote
    const route = target?.route || (target ? getRouteForEntry(target) : null)
    if (route) {
      navigate(route)
    }
  }

  return (
    <div
      className={`relative overflow-hidden ${
        showBackground
          ? 'border border-gold/30 bg-void hex-clip'
          : 'bg-transparent'
      } ${className}`}
    >
      {resolvedMode === '3d' ? (
        <GlobeCanvas3D
          config={mapConfig}
          territories={filteredTerritories}
          showBackground={showBackground}
          showAtmosphere={showAtmosphere}
          showBalances={showBalances}
          showTerritories={showTerritories}
          showLabels={showLabels}
          hoveredId={hoverState.territory?.id || null}
          selectedId={selectedId}
          autoRotate={autoRotate}
          interactionMode="navigate"
          activeAtmosphereLayerId={activeLayerId}
          atmosphereCanvasesRef={externalAtmoRef || fallbackAtmoRef}
          atmosphereVersion={externalAtmoRef ? atmosphereVersion : internalAtmoVersion}
          breachZoneCanvasRef={externalZoneRef || fallbackZoneRef}
          breachZoneVersion={externalZoneRef ? breachZoneVersion : internalZoneVersion}
          occasionalBreaches={externalBreaches || internalBreaches}
          onMapTextureReady={setTextureReady}
          onHoverTerritory={(territory, pos) => setHoverState({ territory, pos })}
          onSelectTerritory={handleTerritoryClick}
        />
      ) : (
        <FlatMap2D
          config={mapConfig}
          exclusive2D={mapConfig.mapType === 'flat-2d'}
          editorMode={false}
          showBackground={showBackground}
          showAtmosphere={showAtmosphere}
          showBalances={showBalances}
          territories={filteredTerritories}
          showTerritories={showTerritories}
          showLabels={showLabels}
          hoveredId={hoverState.territory?.id || null}
          selectedId={selectedId}
          onMapTextureReady={setTextureReady}
          onHoverTerritory={(territory, pos) => setHoverState({ territory, pos })}
          onSelectTerritory={handleTerritoryClick}
        />
      )}

      {!textureReady && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <MapSkeletonLoader
            mode={resolvedMode}
            showBackground={showBackground}
            label={`Cargando ${mapConfig.title || 'mapa'}...`}
            className="h-full w-full"
          />
        </div>
      )}

      <TerritoryHoverCard territory={hoverState.territory} position={hoverState.pos} />
    </div>
  )
}
