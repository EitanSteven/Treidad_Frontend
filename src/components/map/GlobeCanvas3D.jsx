import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import CosmosBackground from './CosmosBackground'
import BalancesLayer3D from './BalancesLayer3D'
import { GLOBE_FRAGMENT_SHADER, GLOBE_VERTEX_SHADER } from '../../shaders/globeShader'
import { ATMOSPHERE_FRAGMENT_SHADER, ATMOSPHERE_VERTEX_SHADER } from '../../shaders/atmosphereShader'
import {
  PROJECTION_MODES,
  computePolygonCentroid,
  drawTerritoriesOverlayCanvas,
  findTerritoryAtUV,
  getAnchorBasis,
  getEffectiveAspect,
  imageUVToSpherePoint,
  spherePointToImageUV,
} from '../../math/projections'
import { NOISE_TYPES, normalToAtmoUV, paintAtmosphereDab } from '../../math/atmosphere'
import { normalToLonLat } from '../../math/balances'

function LabelProjector({
  territories,
  config,
  showLabels,
  globeGroupRef,
  labelRefs,
}) {
  const camDir = useMemo(() => new THREE.Vector3(), [])
  const localPos = useMemo(() => new THREE.Vector3(), [])
  const worldPos = useMemo(() => new THREE.Vector3(), [])
  const worldNormal = useMemo(() => new THREE.Vector3(), [])
  const projVec = useMemo(() => new THREE.Vector3(), [])

  const anchors = useMemo(() => {
    if (!showLabels) return []
    return territories
      .map((t) => {
        const uv =
          t.labelAnchor ||
          (t.polygons?.[0]?.length ? computePolygonCentroid(t.polygons[0]) : null)
        if (!uv) return null
        const pos = imageUVToSpherePoint(uv[0], uv[1], config, 1.025)
        if (!pos) return null
        return { id: t.id, pos }
      })
      .filter(Boolean)
  }, [config, showLabels, territories])

  useFrame(({ camera, size }) => {
    const group = globeGroupRef.current
    for (const t of territories) {
      const el = labelRefs.current[t.id]
      if (el && !showLabels) {
        el.style.display = 'none'
      }
    }
    if (!showLabels || !group || anchors.length === 0) return

    camDir.copy(camera.position).normalize()

    for (const { id, pos } of anchors) {
      const el = labelRefs.current[id]
      if (!el) continue

      localPos.set(pos[0], pos[1], pos[2])
      worldPos.copy(localPos).applyMatrix4(group.matrixWorld)
      worldNormal.copy(worldPos).normalize()

      if (worldNormal.dot(camDir) <= 0.15) {
        el.style.display = 'none'
        continue
      }

      projVec.copy(worldPos).project(camera)
      if (projVec.z > 1) {
        el.style.display = 'none'
        continue
      }

      const x = (projVec.x * 0.5 + 0.5) * size.width
      const y = (-projVec.y * 0.5 + 0.5) * size.height
      el.style.display = 'inline-flex'
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`
    }
  })

  return null
}

function AtmosphereShell3D({
  layer,
  canvas,
  atmosphereVersion,
  renderOrder = 1,
}) {
  const matRef = useRef(null)

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
  }, [])

  const densityTexture = useMemo(() => {
    if (!canvas) return null
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    return tex
  }, [canvas])

  useEffect(() => {
    return () => {
      densityTexture?.dispose()
    }
  }, [densityTexture])

  useEffect(() => {
    if (densityTexture) {
      densityTexture.needsUpdate = true
    }
  }, [atmosphereVersion, densityTexture])

  const uniforms = useMemo(
    () => ({
      uDensityMap: { value: densityTexture },
      uNoiseType: { value: 0 },
      uNoiseScale: { value: 4.2 },
      uTime: { value: 0 },
      uAnimSpeed: { value: 0.65 },
      uIntensity: { value: 1.0 },
      uColorCool: { value: new THREE.Color('#4FE3D4') },
      uColorHot: { value: new THREE.Color('#FF7A45') },
    }),
    [densityTexture]
  )

  useEffect(() => {
    const mat = matRef.current
    if (!mat || !layer) return
    mat.uniforms.uDensityMap.value = densityTexture
    mat.uniforms.uNoiseType.value = NOISE_TYPES[layer.noiseType] ?? 0
    mat.uniforms.uNoiseScale.value = layer.noiseScale ?? 4.2
    mat.uniforms.uAnimSpeed.value = layer.animSpeed ?? 0.65
    mat.uniforms.uIntensity.value = layer.intensity ?? 1.0
    mat.uniforms.uColorCool.value.set(layer.colorCool || '#4FE3D4')
    mat.uniforms.uColorHot.value.set(layer.colorHot || '#FF7A45')
  }, [densityTexture, layer])

  useFrame(({ clock }) => {
    if (matRef.current && !reducedMotion) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime()
    }
  })

  if (!layer?.enabled || !densityTexture) return null

  const radius = 1 + Math.max(0.004, layer.height ?? 0.045)

  return (
    <mesh raycast={() => null} renderOrder={renderOrder}>
      <sphereGeometry args={[radius, 96, 64]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={ATMOSPHERE_VERTEX_SHADER}
        fragmentShader={ATMOSPHERE_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.FrontSide}
      />
    </mesh>
  )
}

function GlobeMesh({
  config,
  territories,
  showTerritories,
  showLabels,
  showAtmosphere = true,
  showBalances = true,
  hoveredId,
  selectedId,
  autoRotate,
  interactionMode,
  brush,
  zoneBrush,
  activeAtmosphereLayerId,
  atmosphereCanvasesRef,
  atmosphereVersion,
  onAtmosphereDirty,
  breachZoneCanvasRef,
  breachZoneVersion,
  onBreachZoneDirty,
  occasionalBreaches,
  onPlaceFixedBalance,
  labelRefs,
  onImageAspectChange,
  onMapTextureReady,
  onHoverTerritory,
  onSelectTerritory,
}) {
  const groupRef = useRef(null)
  const matRef = useRef(null)
  const pointerDownPos = useRef(null)
  const brushingRef = useRef(false)
  const readyCbRef = useRef(onMapTextureReady)
  readyCbRef.current = onMapTextureReady
  const [mapTexture, setMapTexture] = useState(null)
  const [imageAspect, setImageAspect] = useState(1.6)

  const overlayCanvas = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 2048
    return canvas
  }, [])

  const overlayTexture = useMemo(() => {
    const tex = new THREE.CanvasTexture(overlayCanvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    return tex
  }, [overlayCanvas])

  useEffect(() => {
    return () => {
      overlayTexture.dispose()
    }
  }, [overlayTexture])

  useEffect(() => {
    if (!config.mapImageUrl) {
      setMapTexture(null)
      readyCbRef.current?.(true)
      return undefined
    }
    let cancelled = false
    readyCbRef.current?.(false)
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(
      config.mapImageUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose()
          return
        }
        tex.colorSpace = THREE.SRGBColorSpace
        tex.minFilter = THREE.LinearMipmapLinearFilter
        tex.magFilter = THREE.LinearFilter
        tex.anisotropy = 8
        const w = tex.image?.width || 1600
        const h = tex.image?.height || 1000
        const ratio = w / h
        setImageAspect(ratio)
        onImageAspectChange?.(ratio)
        setMapTexture((prev) => {
          prev?.dispose?.()
          return tex
        })
        readyCbRef.current?.(true)
      },
      undefined,
      () => {
        if (!cancelled) {
          setMapTexture(null)
          readyCbRef.current?.(true)
        }
      }
    )
    return () => {
      cancelled = true
    }
  }, [config.mapImageUrl, onImageAspectChange])

  useEffect(() => {
    drawTerritoriesOverlayCanvas(overlayCanvas, territories, {
      hoveredId,
      selectedId,
      showTerritories,
    })
    overlayTexture.needsUpdate = true
  }, [hoveredId, overlayCanvas, overlayTexture, selectedId, showTerritories, territories])

  const fullConfig = useMemo(
    () => ({ ...config, imageAspect }),
    [config, imageAspect]
  )

  const uniforms = useMemo(
    () => ({
      uMapTexture: { value: null },
      uOverlayTexture: { value: overlayTexture },
      uHasMapTexture: { value: 0 },
      uProjection: { value: 0 },
      uBasisE: { value: new THREE.Vector3(1, 0, 0) },
      uBasisN: { value: new THREE.Vector3(0, 1, 0) },
      uBasisF: { value: new THREE.Vector3(0, 0, 1) },
      uRollRad: { value: 0 },
      uScale: { value: new THREE.Vector2(1, 1) },
      uEffAspect: { value: 1 },
      uCrop: { value: new THREE.Vector4(0, 0, 1, 1) },
      uEdgeFeather: { value: 0.04 },
      uFillColor: { value: new THREE.Color('#5B9882') },
      uAtmosphereColor: { value: new THREE.Color('#4FE3D4') },
      uAtmosphereGlow: { value: 1 },
      uGraticuleOpacity: { value: 0.14 },
      uSunDir: { value: new THREE.Vector3(3, 2, 4).normalize() },
    }),
    [overlayTexture]
  )

  useEffect(() => {
    const mat = matRef.current
    if (!mat) return
    const { E, N, F } = getAnchorBasis(
      config.transform.centerLon,
      config.transform.centerLat
    )
    const crop = config.transform.crop || { x: 0, y: 0, w: 1, h: 1 }

    mat.uniforms.uMapTexture.value = mapTexture
    mat.uniforms.uHasMapTexture.value = mapTexture ? 1 : 0
    mat.uniforms.uProjection.value = PROJECTION_MODES[config.projection] ?? 0
    mat.uniforms.uBasisE.value.set(E[0], E[1], E[2])
    mat.uniforms.uBasisN.value.set(N[0], N[1], N[2])
    mat.uniforms.uBasisF.value.set(F[0], F[1], F[2])
    mat.uniforms.uRollRad.value = (config.transform.rotationDeg || 0) * (Math.PI / 180)
    mat.uniforms.uScale.value.set(
      config.transform.scaleX || 1,
      config.transform.scaleY || 1
    )
    mat.uniforms.uEffAspect.value = getEffectiveAspect(
      config.projection,
      imageAspect,
      crop
    )
    mat.uniforms.uCrop.value.set(crop.x, crop.y, crop.w, crop.h)
    mat.uniforms.uEdgeFeather.value = config.transform.edgeFeather ?? 0.045
    mat.uniforms.uFillColor.value.set(config.globeStyle?.fillColor || '#5B9882')
    mat.uniforms.uAtmosphereColor.value.set(
      config.globeStyle?.atmosphereColor || '#4FE3D4'
    )
    mat.uniforms.uAtmosphereGlow.value = showAtmosphere ? 1 : 0
    mat.uniforms.uGraticuleOpacity.value = config.globeStyle?.graticuleOpacity ?? 0.14
  }, [config, imageAspect, mapTexture, showAtmosphere])

  useFrame((_, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.09
    }
  })

  const resolveHitTerritory = (worldPoint) => {
    if (!groupRef.current) return null
    const localPoint = groupRef.current.worldToLocal(worldPoint.clone())
    const { u, v, inside } = spherePointToImageUV(
      [localPoint.x, localPoint.y, localPoint.z],
      fullConfig
    )
    if (!inside) return null
    return {
      u,
      v,
      territory: findTerritoryAtUV(u, v, territories),
    }
  }

  const paintAtWorldPoint = (worldPoint) => {
    if (!groupRef.current) return
    const localPoint = groupRef.current.worldToLocal(worldPoint.clone())
    const [atmoU, atmoV] = normalToAtmoUV([localPoint.x, localPoint.y, localPoint.z])

    if (interactionMode === 'atmo-add' || interactionMode === 'atmo-erase') {
      const canvas = atmosphereCanvasesRef?.current?.[activeAtmosphereLayerId]
      if (!canvas) return
      paintAtmosphereDab(canvas, atmoU, atmoV, {
        radiusNorm: brush?.radius ?? 0.075,
        strength: brush?.strength ?? 0.22,
        erase: interactionMode === 'atmo-erase',
      })
      onAtmosphereDirty?.()
    } else if (interactionMode === 'breach-add' || interactionMode === 'breach-erase') {
      const zCanvas = breachZoneCanvasRef?.current
      if (!zCanvas) return
      paintAtmosphereDab(zCanvas, atmoU, atmoV, {
        radiusNorm: zoneBrush?.radius ?? 0.09,
        strength: 0.28,
        erase: interactionMode === 'breach-erase',
      })
      onBreachZoneDirty?.()
    }
  }

  const isBrushingMode =
    interactionMode === 'atmo-add' ||
    interactionMode === 'atmo-erase' ||
    interactionMode === 'breach-add' ||
    interactionMode === 'breach-erase'

  const orderedAtmoLayers = useMemo(
    () =>
      [...(config.atmosphereLayers || [])]
        .filter((l) => l.enabled)
        .sort((a, b) => (a.height || 0) - (b.height || 0)),
    [config.atmosphereLayers]
  )

  return (
    <group ref={groupRef}>
      <mesh
        onPointerDown={(e) => {
          pointerDownPos.current = { x: e.clientX, y: e.clientY }
          if (isBrushingMode && e.button === 0) {
            e.stopPropagation()
            brushingRef.current = true
            paintAtWorldPoint(e.point)
          }
        }}
        onPointerMove={(e) => {
          e.stopPropagation()
          if (isBrushingMode) {
            if (brushingRef.current) {
              paintAtWorldPoint(e.point)
            }
            onHoverTerritory?.(null, null, null)
            return
          }
          if (interactionMode === 'place-balance') {
            onHoverTerritory?.(null, null, null)
            return
          }
          const hit = resolveHitTerritory(e.point)
          onHoverTerritory?.(
            hit?.territory || null,
            { x: e.clientX, y: e.clientY },
            hit ? { u: hit.u, v: hit.v } : null
          )
        }}
        onPointerUp={() => {
          brushingRef.current = false
        }}
        onPointerOut={() => {
          brushingRef.current = false
          onHoverTerritory?.(null, null, null)
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (isBrushingMode) return
          if (pointerDownPos.current) {
            const dist = Math.hypot(
              e.clientX - pointerDownPos.current.x,
              e.clientY - pointerDownPos.current.y
            )
            if (dist > 6) return
          }
          if (interactionMode === 'place-balance' && groupRef.current) {
            const localPt = groupRef.current.worldToLocal(e.point.clone())
            const { lon, lat } = normalToLonLat([localPt.x, localPt.y, localPt.z])
            onPlaceFixedBalance?.({ lon: Math.round(lon), lat: Math.round(lat) })
            return
          }
          const hit = resolveHitTerritory(e.point)
          if (hit?.territory) {
            onSelectTerritory?.(hit.territory)
          }
        }}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={GLOBE_VERTEX_SHADER}
          fragmentShader={GLOBE_FRAGMENT_SHADER}
          uniforms={uniforms}
        />
      </mesh>

      {/* Multi-layer Stationary 3D Atmosphere Heat Shells locked to planet rotation */}
      {showAtmosphere &&
        orderedAtmoLayers.map((layer, idx) => (
          <AtmosphereShell3D
            key={layer.id}
            layer={layer}
            canvas={atmosphereCanvasesRef?.current?.[layer.id]}
            atmosphereVersion={atmosphereVersion}
            renderOrder={2 + idx}
          />
        ))}

      {/* Balances: Fixed + Occasional Swirling Breaches & Inverted Gravity Funnels */}
      {showBalances && (
        <BalancesLayer3D
          fixedBalances={config.balances?.fixed || []}
          occasionalBreaches={occasionalBreaches}
          showZoneOverlay={
            Boolean(config.balances?.occasional?.showZoneOverlay) ||
            interactionMode === 'breach-add' ||
            interactionMode === 'breach-erase'
          }
          breachZoneCanvasRef={breachZoneCanvasRef}
          breachZoneVersion={breachZoneVersion}
        />
      )}

      {/* Outer atmospheric glow ring */}
      {showAtmosphere && (
        <mesh scale={1.035} raycast={() => null}>
          <sphereGeometry args={[1, 64, 48]} />
          <meshBasicMaterial
            color={config.globeStyle?.atmosphereColor || '#4FE3D4'}
            transparent
            opacity={0.07}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      <LabelProjector
        territories={territories}
        config={fullConfig}
        showLabels={showLabels}
        globeGroupRef={groupRef}
        labelRefs={labelRefs}
      />
    </group>
  )
}

export default function GlobeCanvas3D({
  config,
  territories,
  showBackground = true,
  showTerritories = true,
  showLabels = true,
  showAtmosphere = true,
  showBalances = true,
  hoveredId,
  selectedId,
  autoRotate = false,
  interactionMode = 'navigate',
  brush,
  zoneBrush,
  activeAtmosphereLayerId,
  atmosphereCanvasesRef,
  atmosphereVersion,
  onAtmosphereDirty,
  breachZoneCanvasRef,
  breachZoneVersion,
  onBreachZoneDirty,
  occasionalBreaches,
  onPlaceFixedBalance,
  onImageAspectChange,
  onMapTextureReady,
  onHoverTerritory,
  onSelectTerritory,
}) {
  const labelRefs = useRef({})
  const isBrushingMode =
    interactionMode === 'atmo-add' ||
    interactionMode === 'atmo-erase' ||
    interactionMode === 'breach-add' ||
    interactionMode === 'breach-erase'
  const isTargetMode = isBrushingMode || interactionMode === 'place-balance'

  return (
    <div
      onContextMenu={(e) => {
        if (isBrushingMode) e.preventDefault()
      }}
      className={`relative h-full w-full overflow-hidden ${
        isTargetMode
          ? 'cursor-crosshair'
          : hoveredId
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <Canvas
        key={showBackground ? 'bg-opaque' : 'bg-alpha'}
        camera={{ position: [0, 0.25, 2.75], fov: 42, near: 0.1, far: 250 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: !showBackground }}
      >
        {showBackground && <color attach="background" args={['#060A12']} />}
        {showBackground && (
          <CosmosBackground
            backgroundUrl={config.cosmosBackgroundUrl}
            opacity={config.cosmosOpacity ?? 0.48}
          />
        )}
        <GlobeMesh
          config={config}
          territories={territories}
          showTerritories={showTerritories}
          showLabels={showLabels}
          showAtmosphere={showAtmosphere}
          showBalances={showBalances}
          hoveredId={hoveredId}
          selectedId={selectedId}
          autoRotate={autoRotate}
          interactionMode={interactionMode}
          brush={brush}
          zoneBrush={zoneBrush}
          activeAtmosphereLayerId={activeAtmosphereLayerId}
          atmosphereCanvasesRef={atmosphereCanvasesRef}
          atmosphereVersion={atmosphereVersion}
          onAtmosphereDirty={onAtmosphereDirty}
          breachZoneCanvasRef={breachZoneCanvasRef}
          breachZoneVersion={breachZoneVersion}
          onBreachZoneDirty={onBreachZoneDirty}
          occasionalBreaches={occasionalBreaches}
          onPlaceFixedBalance={onPlaceFixedBalance}
          labelRefs={labelRefs}
          onImageAspectChange={onImageAspectChange}
          onMapTextureReady={onMapTextureReady}
          onHoverTerritory={onHoverTerritory}
          onSelectTerritory={onSelectTerritory}
        />
        <OrbitControls
          enablePan={false}
          minDistance={1.38}
          maxDistance={5.5}
          enableDamping
          dampingFactor={0.07}
          rotateSpeed={0.65}
          zoomSpeed={0.85}
          mouseButtons={
            isBrushingMode
              ? {
                  LEFT: undefined,
                  MIDDLE: THREE.MOUSE.DOLLY,
                  RIGHT: THREE.MOUSE.ROTATE,
                }
              : {
                  LEFT: THREE.MOUSE.ROTATE,
                  MIDDLE: THREE.MOUSE.DOLLY,
                  RIGHT: THREE.MOUSE.PAN,
                }
          }
        />
      </Canvas>

      {/* Projected DOM Territory Labels (no nested React roots -> clean unmount in React 19) */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {territories.map((t) => {
            const highlighted = t.id === hoveredId || t.id === selectedId
            return (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) labelRefs.current[t.id] = el
                  else delete labelRefs.current[t.id]
                }}
                type="button"
                style={{ display: 'none', fontFamily: 'var(--font-cinzel)' }}
                onMouseEnter={(e) => {
                  onHoverTerritory?.(t, { x: e.clientX, y: e.clientY }, null)
                }}
                onMouseLeave={() => {
                  onHoverTerritory?.(null, null, null)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectTerritory?.(t)
                }}
                className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] backdrop-blur-sm transition-colors hex-clip-sm ${
                  highlighted
                    ? 'border-gold bg-abyss/95 text-gold-light shadow-lg'
                    : 'border-border-light/80 bg-abyss/80 text-text-primary hover:border-gold hover:text-gold'
                }`}
              >
                {t.title}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
