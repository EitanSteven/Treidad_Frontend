import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { STARS_FRAGMENT_SHADER, STARS_VERTEX_SHADER } from '../../shaders/cosmosShader'

const PALETTE_COLORS = [
  new THREE.Color('#EAF2F5'),
  new THREE.Color('#F0D78C'),
  new THREE.Color('#4FE3D4'),
  new THREE.Color('#8FA8C8'),
]

function createSeededRandom(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function ShootingStars({ reducedMotion }) {
  const count = 5
  const lineRefs = useRef([])
  const statesRef = useRef(null)

  if (!statesRef.current) {
    const rand = createSeededRandom(4242)
    statesRef.current = Array.from({ length: count }, (_, idx) => ({
      cooldown: idx * 1.4 + rand() * 2.5,
      active: false,
      progress: 0,
      duration: 0.9 + rand() * 0.6,
      start: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      length: 5 + rand() * 4,
    }))
  }

  useFrame((_, delta) => {
    if (reducedMotion) return
    const dt = Math.min(delta, 0.05)

    statesRef.current.forEach((st, i) => {
      const line = lineRefs.current[i]
      if (!line) return

      if (!st.active) {
        st.cooldown -= dt
        line.visible = false
        if (st.cooldown <= 0) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const r = 42 + Math.random() * 14
          st.start.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
          )
          // Tangential flight direction across sky shell
          const tangent = new THREE.Vector3(
            Math.random() - 0.5,
            Math.random() - 0.5,
            Math.random() - 0.5
          )
            .cross(st.start)
            .normalize()
          st.dir.copy(tangent)
          st.progress = 0
          st.duration = 0.75 + Math.random() * 0.65
          st.length = 5 + Math.random() * 5
          st.active = true
        }
        return
      }

      st.progress += dt / st.duration
      if (st.progress >= 1) {
        st.active = false
        st.cooldown = 1.6 + Math.random() * 4.5
        line.visible = false
        return
      }

      line.visible = true
      const travel = st.progress * 26
      const head = st.start.clone().addScaledVector(st.dir, travel)
      const tailLen = st.length * Math.sin(st.progress * Math.PI)
      const tail = head.clone().addScaledVector(st.dir, -tailLen)

      const posAttr = line.geometry.attributes.position
      posAttr.setXYZ(0, tail.x, tail.y, tail.z)
      posAttr.setXYZ(1, head.x, head.y, head.z)
      posAttr.needsUpdate = true

      line.material.opacity = Math.sin(st.progress * Math.PI) * 0.92
    })
  })

  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <line
          key={i}
          ref={(el) => {
            lineRefs.current[i] = el
          }}
          visible={false}
        >
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[new Float32Array([0, 0, 0, 1, 0, 0]), 3]}
            />
          </bufferGeometry>
          <lineBasicMaterial
            color={i % 2 === 0 ? '#4FE3D4' : '#F0D78C'}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </line>
      ))}
    </group>
  )
}

export default function CosmosBackground({ backgroundUrl = '', opacity = 0.48 }) {
  const starsMatRef = useRef(null)
  const [bgTexture, setBgTexture] = useState(null)

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
  }, [])

  useEffect(() => {
    if (!backgroundUrl) {
      setBgTexture(null)
      return undefined
    }
    let cancelled = false
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(
      backgroundUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose()
          return
        }
        tex.colorSpace = THREE.SRGBColorSpace
        setBgTexture((prev) => {
          prev?.dispose?.()
          return tex
        })
      },
      undefined,
      () => {
        if (!cancelled) setBgTexture(null)
      }
    )
    return () => {
      cancelled = true
    }
  }, [backgroundUrl])

  const starData = useMemo(() => {
    const count = 2400
    const rand = createSeededRandom(1337)
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const speeds = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    for (let i = 0; i < count; i += 1) {
      const r = 38 + rand() * 44
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      sizes[i] = 0.7 + Math.pow(rand(), 2) * 3.4
      phases[i] = rand() * Math.PI * 2
      speeds[i] = 0.8 + rand() * 3.2

      const col = PALETTE_COLORS[Math.floor(rand() * PALETTE_COLORS.length)]
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
    }

    return { count, positions, sizes, phases, speeds, colors }
  }, [])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
    }),
    []
  )

  useFrame(({ clock }) => {
    if (starsMatRef.current && !reducedMotion) {
      starsMatRef.current.uniforms.uTime.value = clock.getElapsedTime()
    }
  })

  return (
    <group>
      {/* Sky dome with user-chosen cosmos DB image */}
      {bgTexture && (
        <mesh scale={[-1, 1, 1]}>
          <sphereGeometry args={[92, 48, 32]} />
          <meshBasicMaterial
            map={bgTexture}
            side={THREE.BackSide}
            transparent
            opacity={opacity}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Programmatic twinkling stars */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[starData.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-aSize"
            args={[starData.sizes, 1]}
          />
          <bufferAttribute
            attach="attributes-aPhase"
            args={[starData.phases, 1]}
          />
          <bufferAttribute
            attach="attributes-aSpeed"
            args={[starData.speeds, 1]}
          />
          <bufferAttribute
            attach="attributes-aColor"
            args={[starData.colors, 3]}
          />
        </bufferGeometry>
        <shaderMaterial
          ref={starsMatRef}
          vertexShader={STARS_VERTEX_SHADER}
          fragmentShader={STARS_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Programmatic shooting stars */}
      <ShootingStars reducedMotion={reducedMotion} />
    </group>
  )
}
