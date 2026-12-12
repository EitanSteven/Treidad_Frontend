import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getAnchorBasis } from '../../math/projections'
import {
  BALANCE_STORM_FRAGMENT_SHADER,
  BALANCE_STORM_VERTEX_SHADER,
  BREACH_ZONE_FRAGMENT_SHADER,
  BREACH_ZONE_VERTEX_SHADER,
  GRAVITY_FUNNEL_FRAGMENT_SHADER,
  GRAVITY_FUNNEL_VERTEX_SHADER,
} from '../../shaders/balanceShader'

/**
 * Builds a spherical-conforming polar disk geometry of geodesic radius `angularSize`
 * centered around +Z (local tangent normal).
 */
function buildSphericalStormGeometry(angularSize, radialSegs = 20, thetaSegs = 56) {
  const geom = new THREE.BufferGeometry()
  const positions = []
  const uvs = []
  const indices = []

  const R = 1.016
  for (let ir = 0; ir <= radialSegs; ir += 1) {
    const rFrac = ir / radialSegs
    const alpha = rFrac * angularSize
    const sinA = Math.sin(alpha)
    const cosA = Math.cos(alpha)

    for (let it = 0; it <= thetaSegs; it += 1) {
      const tFrac = it / thetaSegs
      const theta = tFrac * Math.PI * 2
      const cx = Math.cos(theta)
      const sy = Math.sin(theta)

      positions.push(R * sinA * cx, R * sinA * sy, R * cosA)
      uvs.push(0.5 + 0.5 * rFrac * cx, 0.5 + 0.5 * rFrac * sy)
    }
  }

  const stride = thetaSegs + 1
  for (let ir = 0; ir < radialSegs; ir += 1) {
    for (let it = 0; it < thetaSegs; it += 1) {
      const a = ir * stride + it
      const b = a + stride
      const c = b + 1
      const d = a + 1
      indices.push(a, b, d, b, c, d)
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Builds a hyperbolic inverted-funnel mesh shooting outward along +Z from the hurricane eye:
 * wide curved gravity-well skirt inside the storm base tapering upward into a narrow bright-white
 * portal throat high above the planet.
 */
function buildInvertedFunnelGeometry(angularSize, funnelHeight, heightSegs = 24, thetaSegs = 40) {
  const geom = new THREE.BufferGeometry()
  const positions = []
  const uvs = []
  const indices = []

  const baseZ = Math.cos(angularSize * 0.25) * 1.016
  const baseRadius = Math.sin(angularSize * 0.52) * 1.016
  const throatRadius = Math.max(0.008, angularSize * 0.08)

  for (let ih = 0; ih <= heightSegs; ih += 1) {
    const t = ih / heightSegs // 0 = storm eye base, 1 = apex portal in space
    // Hyperbolic inward taper (inverted gravity-well horn)
    const profile = Math.pow(1 - t, 2.35)
    const r = throatRadius + (baseRadius - throatRadius) * profile
    const z = baseZ + t * funnelHeight

    for (let it = 0; it <= thetaSegs; it += 1) {
      const u = it / thetaSegs
      const theta = u * Math.PI * 2
      positions.push(r * Math.cos(theta), r * Math.sin(theta), z)
      uvs.push(u, t)
    }
  }

  const stride = thetaSegs + 1
  for (let ih = 0; ih < heightSegs; ih += 1) {
    for (let it = 0; it < thetaSegs; it += 1) {
      const a = ih * stride + it
      const b = a + stride
      const c = b + 1
      const d = a + 1
      indices.push(a, b, d, b, c, d)
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  return geom
}

function BalanceVortexMesh({
  lon,
  lat,
  size = 0.14,
  funnelHeight = 0.22,
  intensity = 1,
  life = 1,
  reducedMotion = false,
}) {
  const stormMatRef = useRef(null)
  const funnelMatRef = useRef(null)

  const quaternion = useMemo(() => {
    const { E, N, F } = getAnchorBasis(lon, lat)
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(E[0], E[1], E[2]),
      new THREE.Vector3(N[0], N[1], N[2]),
      new THREE.Vector3(F[0], F[1], F[2])
    )
    return new THREE.Quaternion().setFromRotationMatrix(m)
  }, [lat, lon])

  const stormGeom = useMemo(() => buildSphericalStormGeometry(size), [size])
  const funnelGeom = useMemo(
    () => buildInvertedFunnelGeometry(size, funnelHeight),
    [funnelHeight, size]
  )

  useEffect(() => {
    return () => {
      stormGeom.dispose()
      funnelGeom.dispose()
    }
  }, [funnelGeom, stormGeom])

  const stormUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uLife: { value: life },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const funnelUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uLife: { value: life },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  useEffect(() => {
    if (stormMatRef.current) {
      stormMatRef.current.uniforms.uIntensity.value = intensity
      stormMatRef.current.uniforms.uLife.value = life
    }
    if (funnelMatRef.current) {
      funnelMatRef.current.uniforms.uIntensity.value = intensity
      funnelMatRef.current.uniforms.uLife.value = life
    }
  }, [intensity, life])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.getElapsedTime()
    if (stormMatRef.current) stormMatRef.current.uniforms.uTime.value = t
    if (funnelMatRef.current) funnelMatRef.current.uniforms.uTime.value = t
  })

  const apexZ = Math.cos(size * 0.25) * 1.016 + funnelHeight

  return (
    <group quaternion={quaternion}>
      {/* Dense Dark Swirling Storm Disk hugging the globe */}
      <mesh geometry={stormGeom} raycast={() => null} renderOrder={20}>
        <shaderMaterial
          ref={stormMatRef}
          vertexShader={BALANCE_STORM_VERTEX_SHADER}
          fragmentShader={BALANCE_STORM_FRAGMENT_SHADER}
          uniforms={stormUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inverted Gravity-Mesh Funnel erupting outward in bright white */}
      <mesh geometry={funnelGeom} raycast={() => null} renderOrder={21}>
        <shaderMaterial
          ref={funnelMatRef}
          vertexShader={GRAVITY_FUNNEL_VERTEX_SHADER}
          fragmentShader={GRAVITY_FUNNEL_FRAGMENT_SHADER}
          uniforms={funnelUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Bright white portal node at the outer apex of the breach */}
      <mesh position={[0, 0, apexZ]} raycast={() => null} renderOrder={22}>
        <sphereGeometry args={[Math.max(0.01, size * 0.095) * life, 14, 14]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={Math.min(0.95, life * 0.9)}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export default function BalancesLayer3D({
  fixedBalances = [],
  occasionalBreaches = [],
  showZoneOverlay = false,
  breachZoneCanvasRef,
  breachZoneVersion,
}) {
  const zoneMatRef = useRef(null)

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
  }, [])

  const zoneTexture = useMemo(() => {
    const canvas = breachZoneCanvasRef?.current
    if (!canvas) return null
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    return tex
  }, [breachZoneCanvasRef])

  useEffect(() => {
    return () => {
      zoneTexture?.dispose()
    }
  }, [zoneTexture])

  useEffect(() => {
    if (zoneTexture) zoneTexture.needsUpdate = true
  }, [breachZoneVersion, zoneTexture])

  const zoneUniforms = useMemo(
    () => ({
      uZoneMap: { value: zoneTexture },
      uTime: { value: 0 },
    }),
    [zoneTexture]
  )

  useEffect(() => {
    if (zoneMatRef.current) {
      zoneMatRef.current.uniforms.uZoneMap.value = zoneTexture
    }
  }, [zoneTexture])

  useFrame(({ clock }) => {
    if (zoneMatRef.current && !reducedMotion) {
      zoneMatRef.current.uniforms.uTime.value = clock.getElapsedTime()
    }
  })

  return (
    <group>
      {/* Painted Occasional Breach Spawn Zone Overlay */}
      {showZoneOverlay && zoneTexture && (
        <mesh raycast={() => null} renderOrder={18}>
          <sphereGeometry args={[1.008, 72, 48]} />
          <shaderMaterial
            ref={zoneMatRef}
            vertexShader={BREACH_ZONE_VERTEX_SHADER}
            fragmentShader={BREACH_ZONE_FRAGMENT_SHADER}
            uniforms={zoneUniforms}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Fixed Location Balances */}
      {fixedBalances.map((b) => (
        <BalanceVortexMesh
          key={b.id}
          lon={b.lon}
          lat={b.lat}
          size={b.size}
          funnelHeight={b.funnelHeight ?? 0.24}
          intensity={b.intensity ?? 1}
          life={1}
          reducedMotion={reducedMotion}
        />
      ))}

      {/* Occasional Randomized Breaches */}
      {occasionalBreaches.map((b) => (
        <BalanceVortexMesh
          key={b.id}
          lon={b.lon}
          lat={b.lat}
          size={b.size}
          funnelHeight={b.funnelHeight ?? 0.22}
          intensity={1}
          life={b.life}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  )
}
