import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { projects } from '../data'

// Detailed procedural robot arm (no GLTF) matching the approved visual:
// white/orange industrial arm, joint discs with orange rings + bolts, cables,
// 3-finger gripper, glowing circular platform, dotted orbit rings, and
// glassmorphism project cards (canvas textures) floating around it.
// `progress` (0..1) is a ref driven by GSAP ScrollTrigger in App.

const ICONS = { 'InterviewAce AI': '🎤', AURA: '🎙', Nexture: '🛍', SentinelAI: '🛡', AirSketch: '✋' }
const CATEGORIES = {
  'InterviewAce AI': 'AI • MEMORY',
  AURA: 'VOICE AI',
  Nexture: 'E-COMMERCE',
  SentinelAI: 'AI SECURITY',
  AirSketch: 'COMPUTER VISION',
}
// Positions echo the visual: InterviewAce top-right by the gripper, AURA left,
// Nexture right; SentinelAI/AirSketch fill the remaining space on scroll.
const CARD_POSES = [
  { pos: [1.65, 1.95, 0.25], rotY: -0.14 },
  { pos: [-1.85, 0.85, 0.1], rotY: 0.18 },
  { pos: [2.0, 0.15, -0.15], rotY: -0.2 },
  { pos: [-1.95, -0.35, -0.35], rotY: 0.22 },
  { pos: [0.15, 2.75, -0.85], rotY: 0.05 },
]

/* ---------- materials ---------- */
const White = (p) => <meshPhysicalMaterial color="#eef2f7" roughness={0.28} metalness={0.35} clearcoat={0.7} clearcoatRoughness={0.25} {...p} />
const Orange = (p) => <meshPhysicalMaterial color="#f97316" roughness={0.32} metalness={0.45} clearcoat={0.5} {...p} />
const DarkMetal = (p) => <meshStandardMaterial color="#1b2436" roughness={0.38} metalness={0.85} {...p} />
const BlackRubber = (p) => <meshStandardMaterial color="#0b0f1a" roughness={0.75} metalness={0.2} {...p} />
const Chrome = (p) => <meshStandardMaterial color="#cbd5e1" roughness={0.15} metalness={1} {...p} />

/* ---------- glass card texture ---------- */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function makeCardTexture(project) {
  const W = 640, H = 420
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
  const color = project.color

  // glass body
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, 'rgba(16,24,54,0.92)')
  g.addColorStop(0.55, 'rgba(10,14,36,0.88)')
  g.addColorStop(1, 'rgba(38,22,74,0.85)')
  roundRect(ctx, 4, 4, W - 8, H - 8, 36)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = color; ctx.globalAlpha = 0.65; ctx.lineWidth = 3; ctx.stroke()
  ctx.globalAlpha = 1
  // top glow line
  const tg = ctx.createLinearGradient(40, 0, W - 40, 0)
  tg.addColorStop(0, 'transparent'); tg.addColorStop(0.5, color); tg.addColorStop(1, 'transparent')
  ctx.fillStyle = tg
  roundRect(ctx, 60, 4, W - 120, 6, 3); ctx.fill()
  // sheen
  const sg = ctx.createLinearGradient(0, 0, W, H * 0.7)
  sg.addColorStop(0, 'rgba(255,255,255,0.14)'); sg.addColorStop(0.5, 'rgba(255,255,255,0)')
  roundRect(ctx, 4, 4, W - 8, H - 8, 36); ctx.fillStyle = sg; ctx.fill()

  // icon tile
  const ig = ctx.createLinearGradient(44, 40, 132, 128)
  ig.addColorStop(0, color); ig.addColorStop(1, '#7c3aed')
  roundRect(ctx, 44, 40, 88, 88, 24); ctx.fillStyle = ig; ctx.fill()
  ctx.font = '46px system-ui, sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(ICONS[project.name] || '◆', 88, 88)

  // arrow
  ctx.strokeStyle = 'rgba(226,232,240,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(W - 78, H - 52); ctx.lineTo(W - 46, H - 84)
  ctx.moveTo(W - 72, H - 84); ctx.lineTo(W - 46, H - 84); ctx.lineTo(W - 46, H - 58)
  ctx.stroke()

  // title / category / tagline
  ctx.textAlign = 'left'
  ctx.fillStyle = '#f1f5f9'
  ctx.font = '700 52px system-ui, sans-serif'
  ctx.fillText(project.name, 44, 192)
  ctx.fillStyle = color
  ctx.font = '700 27px system-ui, sans-serif'
  ctx.fillText(CATEGORIES[project.name] || project.tag.toUpperCase(), 46, 238)
  ctx.fillStyle = 'rgba(203,213,225,0.92)'
  ctx.font = '400 30px system-ui, sans-serif'
  ctx.fillText(project.tag, 46, 282)

  if (project.name === 'AURA') {
    // waveform like the visual
    ctx.fillStyle = color
    const heights = [18, 34, 52, 30, 62, 44, 70, 38, 56, 26, 48, 64, 32, 54, 40, 22, 46, 58, 28, 42]
    heights.forEach((h, i) => {
      roundRect(ctx, 46 + i * 20, 348 - h / 2, 9, h, 4); ctx.fill()
    })
  } else {
    // tech chips
    let x = 46
    ctx.font = '600 25px system-ui, sans-serif'
    project.stack.slice(0, 3).forEach((s) => {
      const w = ctx.measureText(s).width + 36
      if (x + w > W - 110) return
      roundRect(ctx, x, 316, w, 46, 23)
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke()
      ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center'
      ctx.fillText(s, x + w / 2, 340)
      ctx.textAlign = 'left'
      x += w + 16
    })
    // progress dots
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(56 + i * 26, 388, 6, 0, Math.PI * 2)
      ctx.fillStyle = i === 0 ? color : 'rgba(148,163,184,0.5)'
      ctx.fill()
    }
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function Card3D({ project, pose, index, progress, reduced }) {
  const ref = useRef()
  const texture = useMemo(() => makeCardTexture(project), [project])
  useFrame((state) => {
    if (!ref.current) return
    const p = progress.current
    const start = index / CARD_POSES.length
    const local = THREE.MathUtils.clamp((p - start) * CARD_POSES.length, 0, 1)
    const eased = 1 - Math.pow(1 - local, 3)
    const t = reduced ? 0 : state.clock.elapsedTime
    const s = Math.max(eased, 0.0001)
    ref.current.scale.setScalar(s)
    ref.current.position.set(
      pose.pos[0] * (0.35 + 0.65 * eased),
      pose.pos[1] * (0.35 + 0.65 * eased) + Math.sin(t * 1.1 + index * 1.7) * 0.07,
      pose.pos[2],
    )
    ref.current.rotation.y = pose.rotY + (1 - eased) * 1.1 + Math.sin(t * 0.55 + index) * 0.05
    ref.current.rotation.z = Math.sin(t * 0.7 + index * 2.1) * 0.02
    ref.current.visible = eased > 0.01
  })
  return (
    <group ref={ref}>
      {/* glow halo */}
      <mesh position={[0, 0, -0.05]}>
        <planeGeometry args={[1.78, 1.2]} />
        <meshBasicMaterial color={project.color} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      {/* glass backing */}
      <RoundedBox args={[1.62, 1.06, 0.045]} radius={0.09} castShadow>
        <meshPhysicalMaterial color="#0a1028" transparent opacity={0.72} roughness={0.12} metalness={0.2} clearcoat={1} />
      </RoundedBox>
      {/* printed glass face */}
      <mesh position={[0, 0, 0.028]}>
        <planeGeometry args={[1.62, 1.06]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- arm parts ---------- */
function JointDisc({ radius = 0.3, width = 0.5 }) {
  const bolts = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2)
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, width, 40]} /><White />
      </mesh>
      {[width / 2, -width / 2].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh>
            <torusGeometry args={[radius * 0.82, radius * 0.14, 14, 40]} /><Orange />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.012 : -0.012]}>
            <cylinderGeometry args={[radius * 0.52, radius * 0.52, 0.03, 32]} /><DarkMetal />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.035 : -0.035]}>
            <cylinderGeometry args={[radius * 0.2, radius * 0.2, 0.03, 24]} /><Chrome />
          </mesh>
          {bolts.map((a) => (
            <mesh key={a} rotation={[Math.PI / 2, 0, 0]}
              position={[Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68, z > 0 ? 0.02 : -0.02]}>
              <cylinderGeometry args={[radius * 0.07, radius * 0.07, 0.035, 6]} /><DarkMetal />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Segment({ length, rTop, rBottom }) {
  return (
    <group position={[0, length / 2, 0]}>
      {/* tapered shell */}
      <mesh castShadow scale={[1, 1, 0.78]}>
        <cylinderGeometry args={[rTop, rBottom, length, 36]} /><White />
      </mesh>
      {/* front panel */}
      <RoundedBox args={[rBottom * 1.15, length * 0.72, 0.05]} radius={0.03}
        position={[0, 0, rBottom * 0.72]} castShadow>
        <meshPhysicalMaterial color="#dbe4ef" roughness={0.35} metalness={0.3} clearcoat={0.6} />
      </RoundedBox>
      {/* orange stripe */}
      <mesh position={[rBottom * 0.82, 0, rBottom * 0.35]} rotation={[0, 0.5, 0]}>
        <boxGeometry args={[0.045, length * 0.62, 0.02]} /><Orange />
      </mesh>
      {/* vents */}
      {[-0.18, 0, 0.18].map((dy) => (
        <mesh key={dy} position={[-rBottom * 0.32, dy * length, rBottom * 0.76]}>
          <boxGeometry args={[rBottom * 0.5, 0.025, 0.015]} /><DarkMetal />
        </mesh>
      ))}
      {/* ring near top */}
      <mesh position={[0, length * 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.78, 1]}>
        <torusGeometry args={[rTop * 1.02, 0.022, 12, 40]} /><Orange />
      </mesh>
    </group>
  )
}

function Cable({ points, radius = 0.035, color = '#0b0f1a' }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    return new THREE.TubeGeometry(curve, 40, radius, 10, false)
  }, [points, radius])
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color={color} roughness={0.6} metalness={0.3} />
    </mesh>
  )
}

function Finger({ angle, gripRef }) {
  return (
    <group rotation={[0, angle, 0]}>
      <group ref={gripRef} position={[0.13, 0.1, 0]}>
        <RoundedBox args={[0.07, 0.3, 0.09]} radius={0.025} position={[0, 0.13, 0]} rotation={[0, 0, 0.18]} castShadow>
          <DarkMetal />
        </RoundedBox>
        <RoundedBox args={[0.06, 0.24, 0.08]} radius={0.02} position={[-0.07, 0.36, 0]} rotation={[0, 0, 0.55]} castShadow>
          <Chrome />
        </RoundedBox>
        <mesh position={[-0.13, 0.45, 0]} rotation={[0, 0, 0.9]}>
          <boxGeometry args={[0.035, 0.12, 0.07]} /><Orange />
        </mesh>
      </group>
    </group>
  )
}

function OrbitRing({ radius, tilt, color, speed, reduced, count = 72 }) {
  const ref = useRef()
  useFrame((state) => {
    if (ref.current && !reduced) ref.current.rotation.z = state.clock.elapsedTime * speed
  })
  const dots = useMemo(
    () => Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2
      return [Math.cos(a) * radius, Math.sin(a) * radius, 0]
    }),
    [radius, count],
  )
  return (
    <group rotation={tilt} position={[0, 1.35, -0.4]}>
      <group ref={ref}>
        {dots.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[i % 9 === 0 ? 0.028 : 0.016, 8, 8]} />
            <meshBasicMaterial color={color} transparent opacity={i % 9 === 0 ? 0.95 : 0.5} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Platform() {
  const ticks = Array.from({ length: 36 }, (_, i) => (i / 36) * Math.PI * 2)
  return (
    <group>
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <cylinderGeometry args={[1.55, 1.72, 0.22, 64]} /><DarkMetal />
      </mesh>
      <mesh position={[0, -0.03, 0]} receiveShadow>
        <cylinderGeometry args={[1.42, 1.55, 0.1, 64]} />
        <meshStandardMaterial color="#111a30" roughness={0.3} metalness={0.8} />
      </mesh>
      {/* neon rings */}
      <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.32, 0.028, 14, 96]} />
        <meshBasicMaterial color="#22d3ee" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.63, 0.022, 14, 96]} />
        <meshBasicMaterial color="#8b5cf6" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.28, 64]} />
        <meshBasicMaterial color="#164e63" transparent opacity={0.35} />
      </mesh>
      {ticks.map((a) => (
        <mesh key={a} position={[Math.cos(a) * 1.47, -0.02, Math.sin(a) * 1.47]} rotation={[0, -a, 0]}>
          <boxGeometry args={[0.09, 0.02, 0.025]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  )
}

export default function RobotArm({ progress, reduced }) {
  const base = useRef(), shoulder = useRef(), elbow = useRef(), wrist = useRef()
  const fingers = [useRef(), useRef(), useRef()]
  useFrame((state) => {
    const p = progress.current
    const t = reduced ? 0 : state.clock.elapsedTime
    const sway = reduced ? 0 : Math.sin(t * 0.7) * 0.04
    if (base.current) base.current.rotation.y = -0.45 + p * 1.15 + sway
    if (shoulder.current) shoulder.current.rotation.z = -0.42 + Math.sin(p * Math.PI * 2) * 0.3 + sway * 0.5
    if (elbow.current) elbow.current.rotation.z = 1.02 + Math.cos(p * Math.PI * 2) * 0.4
    if (wrist.current) {
      wrist.current.rotation.z = -0.62 + Math.sin(p * Math.PI * 3) * 0.28
      wrist.current.rotation.y = Math.sin(t * 0.9) * 0.15
    }
    const grip = 0.1 + Math.abs(Math.sin(p * Math.PI * 5)) * 0.06
    fingers.forEach((f) => { if (f.current) f.current.position.x = grip })
  })

  return (
    <group position={[0, -1.55, 0]}>
      <Platform />
      <OrbitRing radius={2.55} tilt={[1.25, 0.2, 0.35]} color="#38bdf8" speed={0.05} reduced={reduced} />
      <OrbitRing radius={2.95} tilt={[1.45, -0.3, -0.2]} color="#a78bfa" speed={-0.035} reduced={reduced} count={84} />

      <group ref={base}>
        {/* pedestal */}
        <mesh position={[0, 0.3, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.58, 0.6, 40]} /><White />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.045, 14, 48]} /><Orange />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <cylinderGeometry args={[0.44, 0.44, 0.12, 40]} /><DarkMetal />
        </mesh>
        {/* pedestal panel + status lights */}
        <RoundedBox args={[0.34, 0.3, 0.04]} radius={0.03} position={[0, 0.3, 0.47]}>
          <DarkMetal />
        </RoundedBox>
        {['#22d3ee', '#f97316', '#34d399'].map((c, i) => (
          <mesh key={c} position={[-0.1 + i * 0.1, 0.36, 0.5]}>
            <sphereGeometry args={[0.028, 12, 12]} />
            <meshBasicMaterial color={c} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.22, 0.5]}>
          <boxGeometry args={[0.24, 0.03, 0.01]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.8} />
        </mesh>

        <group ref={shoulder} position={[0, 0.78, 0]}>
          <JointDisc radius={0.32} width={0.56} />
          <Segment length={1.45} rTop={0.19} rBottom={0.26} />
          <Cable points={[[-0.24, -0.05, -0.12], [-0.42, 0.55, -0.2], [-0.34, 1.15, -0.18], [-0.16, 1.45, -0.1]]} radius={0.04} />
          <Cable points={[[-0.2, -0.02, 0.14], [-0.36, 0.6, 0.2], [-0.26, 1.2, 0.16]]} radius={0.022} color="#f97316" />

          <group ref={elbow} position={[0, 1.45, 0]}>
            <JointDisc radius={0.26} width={0.48} />
            <Segment length={1.2} rTop={0.15} rBottom={0.21} />
            <Cable points={[[-0.2, 0, -0.1], [-0.34, 0.5, -0.16], [-0.24, 1.0, -0.12], [-0.1, 1.2, -0.06]]} radius={0.032} />

            <group ref={wrist} position={[0, 1.2, 0]}>
              <JointDisc radius={0.18} width={0.38} />
              <mesh position={[0, 0.2, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.19, 0.26, 32]} /><Orange />
              </mesh>
              <RoundedBox args={[0.3, 0.2, 0.3]} radius={0.05} position={[0, 0.4, 0]} castShadow>
                <DarkMetal />
              </RoundedBox>
              <mesh position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.13, 0.025, 12, 32]} />
                <meshBasicMaterial color="#22d3ee" toneMapped={false} />
              </mesh>
              <group position={[0, 0.48, 0]}>
                <Finger angle={0} gripRef={fingers[0]} />
                <Finger angle={(Math.PI * 2) / 3} gripRef={fingers[1]} />
                <Finger angle={(Math.PI * 4) / 3} gripRef={fingers[2]} />
              </group>
            </group>
          </group>
        </group>
      </group>

      {projects.map((project, i) => (
        <Card3D key={project.name} project={project} pose={CARD_POSES[i]} index={i} progress={progress} reduced={reduced} />
      ))}
    </group>
  )
}
