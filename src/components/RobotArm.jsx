import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { projects } from '../data'
import { WINDOWS, smoothstep } from '../placement'
import { armSound } from './armSound'

// Detailed procedural robot arm (no GLTF) matching the approved visual:
// white/graphite arm with Digital Sky blue accents, joint discs with blue rings + bolts, cables,
// 3-finger gripper, glowing circular platform, dotted orbit rings, and
// glassmorphism project cards (canvas textures) floating around it.
// `progress` (0..1) is a ref driven by GSAP ScrollTrigger in App.

// Positions echo the visual: InterviewAce top-right by the gripper, AURA left,
// Nexture right; SentinelAI/AirSketch fill the remaining space on scroll.
const CARD_POSES = [
  { pos: [1.65, 1.95, 0.25], rotY: -0.14 },
  { pos: [-1.85, 0.85, 0.1], rotY: 0.18 },
  { pos: [2.0, 0.15, -0.15], rotY: -0.2 },
  { pos: [-1.95, -0.35, -0.35], rotY: 0.22 },
  { pos: [0.15, 2.5, -0.85], rotY: 0.05 },
]

/* ---------- materials ---------- */
// subtle painted-metal roughness variation so shells don't read as flat CG
let _roughTex = null
function roughTexture() {
  if (_roughTex) return _roughTex
  const c = document.createElement('canvas'); c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#8a8a8a'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 5200; i++) {
    const v = 105 + Math.random() * 70
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
  for (let i = 0; i < 26; i++) { // faint scuffs
    ctx.strokeStyle = 'rgba(190,190,190,0.35)'; ctx.lineWidth = 1
    ctx.beginPath()
    const x = Math.random() * 256, y = Math.random() * 256
    ctx.moveTo(x, y); ctx.lineTo(x + 14 - Math.random() * 28, y + 6 - Math.random() * 12); ctx.stroke()
  }
  _roughTex = new THREE.CanvasTexture(c)
  _roughTex.wrapS = _roughTex.wrapT = THREE.RepeatWrapping
  _roughTex.repeat.set(3, 3)
  return _roughTex
}
const White = (p) => <meshPhysicalMaterial color="#eef2f7" roughness={0.62} roughnessMap={roughTexture()} metalness={0.32} clearcoat={0.75} clearcoatRoughness={0.28} {...p} />
const BlueAccent = (p) => <meshPhysicalMaterial color="#0061ff" roughness={0.55} roughnessMap={roughTexture()} metalness={0.42} clearcoat={0.55} clearcoatRoughness={0.3} {...p} />
const DarkMetal = (p) => <meshStandardMaterial color="#1b2436" roughness={0.42} metalness={0.85} {...p} />
const BlackRubber = (p) => <meshStandardMaterial color="#0b0f1a" roughness={0.78} metalness={0.2} {...p} />
const Chrome = (p) => <meshStandardMaterial color="#dbe4f0" roughness={0.13} metalness={1} {...p} />
const Steel = (p) => <meshStandardMaterial color="#64748b" roughness={0.34} metalness={0.95} {...p} />

/* ---------- decal textures (labels / warning stripes) ---------- */
function makeDecalTexture(draw, w = 256, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  return tex
}
const _decalCache = {}
const labelTexture = (title, sub, accent = '#0061ff') => _decalCache[title + sub] ??= makeDecalTexture((ctx, w, h) => {
  ctx.fillStyle = '#101827'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = accent; ctx.fillRect(0, 0, 10, h)
  ctx.strokeStyle = 'rgba(148,163,184,0.55)'; ctx.lineWidth = 3; ctx.strokeRect(4, 4, w - 8, h - 8)
  ctx.fillStyle = '#f1f5f9'; ctx.font = '700 44px system-ui, sans-serif'
  ctx.fillText(title, 28, 58)
  ctx.fillStyle = '#94a3b8'; ctx.font = '600 27px system-ui, sans-serif'
  ctx.fillText(sub, 28, 98)
})
const warningTexture = () => _decalCache.warn ??= makeDecalTexture((ctx, w, h) => {
  ctx.fillStyle = '#4facfe'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#111827'
  for (let x = -h; x < w; x += 44) {
    ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 22, h); ctx.lineTo(x + 22 + h, 0); ctx.lineTo(x + h, 0); ctx.closePath(); ctx.fill()
  }
}, 256, 64)
function Decal({ texture, size = [0.3, 0.15], position, rotation = [0, 0, 0] }) {
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={texture} roughness={0.5} metalness={0.25} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}
function Screw({ position, rotation = [Math.PI / 2, 0, 0], r = 0.016 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh><cylinderGeometry args={[r, r, 0.012, 16]} /><Steel /></mesh>
      <mesh position={[0, 0.007, 0]}><boxGeometry args={[r * 1.5, 0.004, r * 0.32]} /><DarkMetal /></mesh>
    </group>
  )
}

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
  g.addColorStop(0, 'rgba(13,20,36,0.94)')
  g.addColorStop(0.55, 'rgba(8,13,24,0.92)')
  g.addColorStop(1, 'rgba(24,20,44,0.90)')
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
  ig.addColorStop(0, project.gradient[0]); ig.addColorStop(1, project.gradient[1])
  roundRect(ctx, 44, 40, 88, 88, 24); ctx.fillStyle = ig; ctx.fill()
  ctx.font = '46px system-ui, sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(project.icon || '◆', 88, 88)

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
  ctx.fillText(project.category || project.tag.toUpperCase(), 46, 238)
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

function Card3D({ project, innerRef }) {
  const texture = useMemo(() => makeCardTexture(project), [project])
  return (
    <group ref={innerRef}>
      {/* glow halo */}
      <mesh position={[0, 0, -0.05]}>
        <planeGeometry args={[1.78, 1.2]} />
        <meshBasicMaterial color={project.color} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      {/* glass backing */}
      <RoundedBox args={[1.62, 1.06, 0.045]} radius={0.09} castShadow>
        <meshPhysicalMaterial color="#0a101d" transparent opacity={0.72} roughness={0.12} metalness={0.2} clearcoat={1} />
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
  const bolts = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2)
  return (
    <group>
      {/* main housing barrel + stepped shoulders */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, width * 0.72, 48]} /><White />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, s * width * 0.42]} castShadow>
          <cylinderGeometry args={[radius * 0.9, radius * 0.97, width * 0.18, 48]} /><White />
        </mesh>
      ))}
      {/* blue accent band around barrel */}
      <mesh rotation={[0, 0, 0]}>
        <torusGeometry args={[radius * 1.005, radius * 0.055, 12, 56]} /><BlueAccent />
      </mesh>
      {[width / 2, -width / 2].map((z) => (
        <group key={z} position={[0, 0, z]}>
          {/* side plate */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[radius * 0.88, radius * 0.88, 0.035, 48]} />
            <meshPhysicalMaterial color="#dbe4ef" roughness={0.5} roughnessMap={roughTexture()} metalness={0.35} clearcoat={0.6} />
          </mesh>
          <mesh position={[0, 0, z > 0 ? 0.02 : -0.02]}>
            <torusGeometry args={[radius * 0.78, radius * 0.13, 14, 48]} /><BlueAccent />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.028 : -0.028]}>
            <cylinderGeometry args={[radius * 0.5, radius * 0.56, 0.045, 40]} /><DarkMetal />
          </mesh>
          {/* grease cap + hex center */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.055 : -0.055]}>
            <cylinderGeometry args={[radius * 0.2, radius * 0.2, 0.04, 6]} /><Chrome />
          </mesh>
          {bolts.map((a) => (
            <mesh key={a} rotation={[Math.PI / 2, 0, 0]}
              position={[Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68, z > 0 ? 0.032 : -0.032]}>
              <cylinderGeometry args={[radius * 0.062, radius * 0.062, 0.04, 6]} /><Steel />
            </mesh>
          ))}
          {/* tick marks on side plate */}
          {bolts.map((a) => (
            <mesh key={`t${a}`} rotation={[0, 0, a]}
              position={[Math.cos(a) * radius * 0.84, Math.sin(a) * radius * 0.84, z > 0 ? 0.022 : -0.022]}>
              <boxGeometry args={[radius * 0.1, 0.012, 0.008]} /><DarkMetal />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Segment({ length, rTop, rBottom, label, sub }) {
  const labelTex = useMemo(() => labelTexture(label, sub), [label, sub])
  const warnTex = useMemo(() => warningTexture(), [])
  const rMid = (rTop + rBottom) / 2
  return (
    <group position={[0, length / 2, 0]}>
      {/* tapered main shell, slightly flattened front-to-back */}
      <mesh castShadow scale={[1, 1, 0.82]}>
        <cylinderGeometry args={[rTop, rBottom, length, 44]} /><White />
      </mesh>
      {/* side cheek shells -> chunky model look */}
      {[1, -1].map((s) => (
        <RoundedBox key={s} args={[0.09, length * 0.78, rMid * 1.25]} radius={0.04}
          position={[s * rMid * 0.88, -length * 0.02, 0]} castShadow>
          <White />
        </RoundedBox>
      ))}
      {/* bottom + top collars */}
      <mesh position={[0, -length * 0.46, 0]} scale={[1, 1, 0.82]}>
        <cylinderGeometry args={[rBottom * 1.04, rBottom * 1.1, 0.13, 44]} /><DarkMetal />
      </mesh>
      <mesh position={[0, length * 0.44, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
        <torusGeometry args={[rTop * 1.03, 0.032, 12, 48]} /><BlueAccent />
      </mesh>
      {/* panel seams */}
      {[-0.28, 0.05, 0.3].map((fy) => (
        <mesh key={fy} position={[0, fy * length, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
          <torusGeometry args={[(rBottom + (rTop - rBottom) * (fy + 0.5)) * 1.002, 0.008, 8, 48]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.6} metalness={0.5} />
        </mesh>
      ))}
      {/* front access hatch with screws */}
      <RoundedBox args={[rBottom * 1.25, length * 0.5, 0.055]} radius={0.035}
        position={[0, length * 0.08, rMid * 0.78]} castShadow>
        <meshPhysicalMaterial color="#dbe4ef" roughness={0.55} roughnessMap={roughTexture()} metalness={0.3} clearcoat={0.65} />
      </RoundedBox>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Screw key={`${sx}${sy}`} r={0.017}
          position={[sx * rBottom * 0.52, length * 0.08 + sy * length * 0.21, rMid * 0.78 + 0.032]} />
      ))}
      {/* hatch handle */}
      <mesh position={[0, length * 0.08, rMid * 0.78 + 0.045]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.055, 0.012, 10, 24, Math.PI]} /><DarkMetal />
      </mesh>
      {/* label + warning decals */}
      <Decal texture={labelTex} size={[rBottom * 1.05, rBottom * 0.52]}
        position={[0, -length * 0.3, rBottom * 0.84]} />
      <Decal texture={warnTex} size={[rBottom * 1.3, 0.07]}
        position={[0, length * 0.38, rTop * 0.88]} />
      {/* blue side stripe */}
      <mesh position={[rMid * 0.97, 0, rMid * 0.42]} rotation={[0, 0.45, 0]}>
        <boxGeometry args={[0.055, length * 0.6, 0.02]} /><BlueAccent />
      </mesh>
      {/* vents */}
      {[-0.14, -0.07, 0, 0.07, 0.14].map((dy) => (
        <mesh key={dy} position={[-rMid * 0.95, dy * length - length * 0.05, rMid * 0.4]} rotation={[0, -0.5, 0]}>
          <boxGeometry args={[0.02, 0.028, rMid * 0.55]} /><DarkMetal />
        </mesh>
      ))}
    </group>
  )
}

const CABLE_UPPER = [[-0.3, -0.05, -0.16], [-0.52, 0.55, -0.26], [-0.44, 1.15, -0.24], [-0.2, 1.45, -0.14]]
const CABLE_UPPER_BLUE = [[-0.26, -0.02, 0.18], [-0.46, 0.6, 0.26], [-0.34, 1.2, 0.2]]
const CABLE_FOREARM = [[-0.26, 0, -0.14], [-0.44, 0.5, -0.22], [-0.32, 1.0, -0.18], [-0.14, 1.2, -0.1]]

function Cable({ points, radius = 0.035, color = '#0b0f1a', corrugated = true }) {
  const { geo, rings, ends } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const geo = new THREE.TubeGeometry(curve, 48, radius, 10, false)
    const rings = []
    if (corrugated) {
      const n = Math.max(8, Math.floor(curve.getLength() / 0.09))
      for (let i = 1; i < n; i++) {
        const u = i / n
        const pos = curve.getPointAt(u)
        const tan = curve.getTangentAt(u)
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan)
        rings.push({ pos, quat })
      }
    }
    const ends = [0, 1].map((u) => {
      const pos = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan)
      return { pos, quat }
    })
    return { geo, rings, ends }
  }, [points, radius, corrugated])
  return (
    <group>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial color={color} roughness={0.62} metalness={0.3} />
      </mesh>
      {/* corrugation rings */}
      {rings.map((r, i) => (
        <mesh key={i} position={r.pos} quaternion={r.quat}>
          <torusGeometry args={[radius * 1.02, radius * 0.22, 8, 18]} />
          <meshStandardMaterial color={color} roughness={0.7} metalness={0.25} />
        </mesh>
      ))}
      {/* metal connectors + clamps at both ends */}
      {ends.map((e, i) => (
        <group key={i} position={e.pos} quaternion={e.quat}>
          <mesh castShadow><cylinderGeometry args={[radius * 1.55, radius * 1.55, radius * 3.2, 18]} /><Steel /></mesh>
          <mesh position={[0, radius * 1.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius * 1.55, radius * 0.3, 8, 20]} /><BlueAccent />
          </mesh>
          <mesh position={[0, -radius * 1.2, 0]}><cylinderGeometry args={[radius * 1.25, radius * 1.25, radius * 0.9, 6]} /><DarkMetal /></mesh>
        </group>
      ))}
    </group>
  )
}

/* Hydraulic piston stretched between two anchor points (in different joint
   groups). Re-aimed every frame, so the chrome rod genuinely extends and
   retracts as the joint angle changes. Rendered in root space. */
function DynamicPiston({ aRef, bRef, rootRef, barrelR = 0.075 }) {
  const group = useRef(), barrel = useRef(), rod = useRef(), collar = useRef(), clevisB = useRef()
  const va = useMemo(() => new THREE.Vector3(), [])
  const vb = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  useFrame(() => {
    if (!aRef.current || !bRef.current || !rootRef.current || !group.current) return
    aRef.current.updateWorldMatrix(true, false)
    bRef.current.updateWorldMatrix(true, false)
    rootRef.current.worldToLocal(aRef.current.getWorldPosition(va))
    rootRef.current.worldToLocal(bRef.current.getWorldPosition(vb))
    dir.subVectors(vb, va)
    const len = Math.max(dir.length(), 0.05)
    group.current.position.copy(va)
    group.current.quaternion.setFromUnitVectors(up, dir.normalize())
    const barrelLen = len * 0.52
    const rodLen = len - barrelLen * 0.82
    if (barrel.current) { barrel.current.scale.y = barrelLen; barrel.current.position.y = barrelLen / 2 }
    if (collar.current) collar.current.position.y = barrelLen
    if (rod.current) { rod.current.scale.y = rodLen; rod.current.position.y = barrelLen * 0.82 + rodLen / 2 }
    if (clevisB.current) clevisB.current.position.y = len
  })
  return (
    <group ref={group}>
      {/* clevis at anchor A */}
      <mesh castShadow><sphereGeometry args={[barrelR * 1.05, 18, 14]} /><DarkMetal /></mesh>
      <mesh ref={barrel} castShadow>
        <cylinderGeometry args={[barrelR, barrelR * 1.12, 1, 24]} /><BlueAccent />
      </mesh>
      <mesh ref={collar} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[barrelR * 1.02, barrelR * 0.32, 10, 24]} /><DarkMetal />
      </mesh>
      <mesh ref={rod} castShadow>
        <cylinderGeometry args={[barrelR * 0.48, barrelR * 0.48, 1, 18]} /><Chrome />
      </mesh>
      <group ref={clevisB}>
        <mesh castShadow><sphereGeometry args={[barrelR * 0.9, 18, 14]} /><DarkMetal /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[barrelR * 0.75, barrelR * 0.3, 8, 20]} /><Steel /></mesh>
      </group>
    </group>
  )
}

function Finger({ angle, gripRef }) {
  return (
    <group rotation={[0, angle, 0]}>
      <group ref={gripRef} position={[0.13, 0.1, 0]}>
        {/* knuckle housing + pivot pin */}
        <RoundedBox args={[0.13, 0.16, 0.14]} radius={0.04} position={[0, 0.02, 0]} castShadow>
          <DarkMetal />
        </RoundedBox>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.17, 20]} /><Chrome />
        </mesh>
        <mesh position={[0, 0.06, 0.09]}><cylinderGeometry args={[0.028, 0.028, 0.025, 6]} /><Steel /></mesh>
        {/* proximal link */}
        <RoundedBox args={[0.09, 0.34, 0.11]} radius={0.03} position={[-0.01, 0.2, 0]} rotation={[0, 0, 0.16]} castShadow>
          <White />
        </RoundedBox>
        <mesh position={[0.045, 0.2, 0]} rotation={[0, 0, 0.16]}>
          <boxGeometry args={[0.02, 0.24, 0.06]} /><BlueAccent />
        </mesh>
        {/* middle knuckle */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.065, 0.36, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.12, 20]} /><DarkMetal />
        </mesh>
        {/* distal link + padded fingertip */}
        <RoundedBox args={[0.075, 0.26, 0.095]} radius={0.025} position={[-0.12, 0.44, 0]} rotation={[0, 0, 0.55]} castShadow>
          <Steel />
        </RoundedBox>
        <RoundedBox args={[0.045, 0.16, 0.1]} radius={0.02} position={[-0.185, 0.47, 0]} rotation={[0, 0, 0.85]} castShadow>
          <BlackRubber />
        </RoundedBox>
        <mesh position={[-0.16, 0.52, 0]} rotation={[0, 0, 0.9]}>
          <boxGeometry args={[0.04, 0.1, 0.08]} /><BlueAccent />
        </mesh>
      </group>
    </group>
  )
}

function OrbitRing({ radius, tilt, color, speed, reduced, count = 72 }) {
  const ref = useRef()
  useFrame((_, delta) => {
    if (ref.current && !reduced) ref.current.rotation.z += Math.min(delta, 0.1) * speed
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
        <meshBasicMaterial color="#60efff" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.63, 0.022, 14, 96]} />
        <meshBasicMaterial color="#667eea" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.28, 64]} />
        <meshBasicMaterial color="#12365e" transparent opacity={0.35} />
      </mesh>
      {ticks.map((a) => (
        <mesh key={a} position={[Math.cos(a) * 1.47, -0.02, Math.sin(a) * 1.47]} rotation={[0, -a, 0]}>
          <boxGeometry args={[0.09, 0.02, 0.025]} />
          <meshBasicMaterial color="#4facfe" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  )
}


/* ---------- choreography ----------
   Cards never materialize at the gripper or slot. InterviewAce starts held
   in the hero and stays held through About; all five placements happen
   inside the pinned Projects stage. The other four wait in a queue rack
   at the FRONT-RIGHT foreground beside the arm base (z>0, angled toward
   camera) so the waiting cards + NEXT UP plate stay visible beside the
   DOM grid; the rack rides the driving rig, offset right of the base, so
   it remains in the free strip right of the grid even when the arm drives
   left to place. Per card, on scroll: base turns to the rack, arm
   reaches down, gripper opens -> closes on the card's top edge,
   lifts it out, swings around carrying it (locked to the gripper tip),
   places it in its slot, releases, retracts. Next card slides/rises to
   the pick position while the arm is busy. Everything is a pure function
   of scroll progress, so scrolling back up reverses the whole sequence.
   Poses are IK-solved (2-link + wrist) for gripper-tip targets;
   held card center = tip + (0,-0.58,0). `grip`: 0 = closed, 1 = open. */
const RACK = { x: 1.22, z: 1.05, pickY: 0.5, rotY: -0.42, scale: 0.8 }
const PICK = [RACK.x, RACK.pickY, RACK.z]
// named tip poses: [base, shoulder, elbow, wrist]
const TIP = {
  hero:      [-0.174,  0.026, -0.814, -1.612], // holding InterviewAce
  iaLift:    [-0.160, -0.109, -0.502, -1.639],
  iaPlace:   [-0.150, -0.098, -0.636, -1.516],
  retract:   [-0.059,  0.062, -0.325, -2.136],
  // IK-solved for tip targets above/at PICK (wrist axis -2.6, steep
  // down-forward onto the card top edge); base yaw faces front-right rack
  rackHover: [-0.711, 0.040, -1.470, -1.170], // turned to rack, above pick
  rackPick:  [-0.711, 0.012, -1.881, -0.731], // fingers at card top edge
  rackLift:  [-0.711, 0.008, -1.269, -1.340], // card lifted clear of rack
  present:   [-0.353,  0.165, -0.711, -1.854],
}
// per-card slot hover/place tip poses (cards 1..4)
const SLOT_TIP = [
  null,
  { hover: [-3.088, -0.026, -1.397, -0.977], place: [-3.088, -0.021, -1.645, -0.734] }, // AURA
  { hover: [0.075, -0.146, -1.660, -0.595], place: [0.075, -0.307, -1.935, -0.158] }, // Nexture
  { hover: [-3.319, -0.241, -1.905, -0.254], place: [-3.319, -0.590, -2.079,  0.269] }, // SentinelAI
  { hover: [1.396,  0.242, -0.481, -1.411], place: [1.396,  0.311, -0.652, -1.459] }, // AirSketch
]
// assembly windows per rack card: WINDOWS from ../placement (shared with
// the DOM cards); IA places 0..0.19, present 0.93..1
// sub-steps inside a window: turn, descend, close, lift, swing, place, release, retract
const SUB = { hover: 0.2, pick: 0.34, close: 0.42, lift: 0.55, slotHover: 0.78, place: 0.88, release: 0.94 }
const GRIP_AT = 0.4   // card becomes held (grip mostly closed)
const RELEASE_AT = 0.91 // card starts settling into slot

function buildKeyframes() {
  const kf = []
  const add = (p, pose, grip) => kf.push({ p, base: pose[0], sh: pose[1], el: pose[2], wr: pose[3], grip })
  add(0.0, TIP.hero, 0)
  add(0.07, TIP.iaLift, 0)
  add(0.13, TIP.iaPlace, 0)
  add(0.16, TIP.iaPlace, 1)      // release InterviewAce
  add(0.19, TIP.retract, 1)
  for (let i = 1; i <= 4; i++) {
    const [w0, w1] = WINDOWS[i]
    const at = (f) => w0 + f * (w1 - w0)
    add(at(SUB.hover), TIP.rackHover, 1)          // turn back to rack
    add(at(SUB.pick), TIP.rackPick, 1)            // reach down to card
    add(at(SUB.close), TIP.rackPick, 0)           // gripper closes on top edge
    add(at(SUB.lift), TIP.rackLift, 0)            // lift out of rack
    add(at(SUB.slotHover), SLOT_TIP[i].hover, 0)  // swing around, carrying
    add(at(SUB.place), SLOT_TIP[i].place, 0)      // lower into slot
    add(at(SUB.release), SLOT_TIP[i].place, 1)    // release
    add(w1, SLOT_TIP[i].hover, 1)                 // retract above slot
  }
  add(0.965, TIP.present, 0.9)
  add(1.0, TIP.present, 0.8)
  return kf
}
const POSES = buildKeyframes()
const HOLD_DROP = 0.58 // held card center hangs this far below gripper tip


function poseAt(p) {
  let i = 0
  while (i < POSES.length - 2 && p > POSES[i + 1].p) i++
  const a = POSES[i], b = POSES[i + 1]
  const k = smoothstep((p - a.p) / Math.max(b.p - a.p, 1e-6))
  const mix = (key) => a[key] + (b[key] - a[key]) * k
  return { base: mix('base'), sh: mix('sh'), el: mix('el'), wr: mix('wr'), grip: mix('grip') }
}


/* ---------- direct DOM-slot placement (lg+ pinned stage) ----------
   The arm itself places each card into its DOM grid slot: DOM rect ->
   world target on a plane toward camera, base slides (robot drives)
   so the slot is in comfortable reach, 2-link IK aims the gripper tip
   at the slot, carried card scales/rotates to match the DOM card.
   No ghost flight. Below lg / reduced motion: keyframed slot poses. */
const PLANE_Z = 0.55           // DOM slot plane, toward camera from arm base
const TIP_ABOVE = 0.32         // gripper tip this far above slot centre (world)
const WRIST_THETA = -1.35      // wrist axis: up-forward, palm behind card top
const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k

function solveIK(T, baseX, shoulderY, s) {
  const L1 = 1.45, L2 = 1.2
  const r = Math.hypot(T.x - baseX, T.z) / s
  const y = (T.y - shoulderY) / s
  // wrist joint sits 0.93 behind tip along wrist axis
  let Wr = r + Math.sin(WRIST_THETA) * 0.93
  let Wy = y - Math.cos(WRIST_THETA) * 0.93
  let D = Math.hypot(Wr, Wy)
  const Dc = THREE.MathUtils.clamp(D, 0.7, 2.58)
  if (D > 1e-6) { Wr *= Dc / D; Wy *= Dc / D }
  D = Dc
  const alpha = Math.atan2(-Wr, Wy)
  const beta = Math.acos(THREE.MathUtils.clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1))
  const th1 = alpha + beta // elbow back/up
  const Er = -Math.sin(th1) * L1, Ey = Math.cos(th1) * L1
  const th2 = Math.atan2(-(Wr - Er), Wy - Ey)
  return { base: Math.atan2(-T.z, T.x - baseX), sh: th1, el: th2 - th1, wr: WRIST_THETA - th2 }
}

// Which card is being placed at progress p, IK blend b (0=keyframed
// carry, 1=IK at slot) and approach offset factor a (1=hover, 0=slot).
function directPhase(p) {
  if (p < 0.19) return { i: 0, b: smoothstep((p - 0.02) / 0.08), a: 1 - smoothstep((p - 0.1) / 0.03) + smoothstep((p - 0.16) / 0.03) }
  for (let i = 1; i <= 4; i++) {
    const [w0, w1] = WINDOWS[i], len = w1 - w0
    const lift = w0 + SUB.lift * len, hover = w0 + SUB.slotHover * len
    const place = w0 + SUB.place * len, release = w0 + SUB.release * len
    if (p < w1) {
      if (p < lift) return { i: i - 1, b: 1 - smoothstep((p - w0) / (SUB.hover * len)), a: 1, returning: true }
      return { i, b: smoothstep((p - lift) / (hover - lift)), a: 1 - smoothstep((p - hover) / (place - hover)) + smoothstep((p - release) / (w1 - release)) }
    }
  }
  return { i: 4, b: 1 - smoothstep((p - 0.93) / 0.05), a: 1, returning: true }
}

/* Queue rack at the front-right foreground beside the arm base: dark
   frame, conveyor bed with rollers, guide rails, glowing front strip,
   "NEXT UP" plate facing camera. Scaled 0.8 so it fits the free strip
   right of the DOM grid without clipping the viewport edge. Upcoming
   cards wait stacked in it, next card slides to the pick position. */
function CardRack() {
  const labelTex = useMemo(() => labelTexture('NEXT UP', 'PROJECT QUEUE', '#60efff'), [])
  return (
    <group position={[RACK.x, 0.02, RACK.z]} rotation={[0, RACK.rotY, 0]} scale={RACK.scale}>
      {/* conveyor bed */}
      <RoundedBox args={[1.9, 0.12, 1.5]} radius={0.04} position={[0, 0.02, -0.25]} castShadow receiveShadow>
        <DarkMetal />
      </RoundedBox>
      {[-0.55, -0.3, -0.05, 0.2].map((z) => (
        <mesh key={z} position={[0, 0.1, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 1.7, 18]} /><Steel />
        </mesh>
      ))}
      {/* glowing front strip */}
      <mesh position={[0, 0.06, 0.52]}>
        <boxGeometry args={[1.9, 0.035, 0.035]} />
        <meshBasicMaterial color="#60efff" toneMapped={false} />
      </mesh>
      {/* corner posts + top frame */}
      {[[-0.9, 0.45], [0.9, 0.45], [-0.9, -0.95], [0.9, -0.95]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.75, z]} castShadow>
          <boxGeometry args={[0.09, 1.5, 0.09]} /><DarkMetal />
        </mesh>
      ))}
      <mesh position={[0, 1.52, 0.45]} castShadow><boxGeometry args={[1.9, 0.09, 0.09]} /><DarkMetal /></mesh>
      <mesh position={[0, 1.52, -0.95]} castShadow><boxGeometry args={[1.9, 0.09, 0.09]} /><DarkMetal /></mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, 1.52, -0.25]} castShadow>
          <boxGeometry args={[0.09, 0.09, 1.5]} /><DarkMetal />
        </mesh>
      ))}
      {/* blue post caps */}
      {[[-0.9, 0.45], [0.9, 0.45]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.6, z]}>
          <boxGeometry args={[0.13, 0.07, 0.13]} /><BlueAccent />
        </mesh>
      ))}
      {/* side guide rails the cards slide between */}
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 0.62, -0.25]}>
          <boxGeometry args={[0.04, 0.05, 1.4]} />
          <meshBasicMaterial color="#0061ff" transparent opacity={0.8} />
        </mesh>
      ))}
      {/* translucent back panel */}
      <mesh position={[0, 0.78, -0.98]}>
        <planeGeometry args={[1.8, 1.45]} />
        <meshPhysicalMaterial color="#0a101d" transparent opacity={0.45} roughness={0.15} metalness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <Decal texture={labelTex} size={[0.88, 0.44]} position={[0, 1.26, 0.5]} />
      {/* status light */}
      <mesh position={[0.9, 1.68, 0.45]}>
        <sphereGeometry args={[0.045, 14, 14]} />
        <meshBasicMaterial color="#00f2fe" toneMapped={false} />
      </mesh>
    </group>
  )
}

function RobotArm({ progress, reduced, slotScreen, direct, rigState }) {
  const root = useRef(), base = useRef(), shoulder = useRef(), elbow = useRef(), wrist = useRef(), tip = useRef()
  const fingers = [useRef(), useRef(), useRef()]
  const pistonAnchors = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()]
  const cards = [useRef(), useRef(), useRef(), useRef(), useRef()]
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const slotV = useMemo(() => new THREE.Vector3(), [])
  const projV = useMemo(() => new THREE.Vector3(), [])
  const prevPose = useRef(null)
  const smoothVel = useRef(0)
  const prevGrip = useRef(0)
  const prevSlide = useRef(0)
  const domEls = useRef(null)
  const rectCache = useRef(null)
  const fadeCache = useRef([null, null, null, null, null])
  const timeRef = useRef(0)
  const slotWorld = useRef([])
  const unprojV = useMemo(() => new THREE.Vector3(), [])
  const heldV = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const p = reduced ? 1 : progress.current
    if (!reduced) timeRef.current += Math.min(delta, 0.1)
    const t = reduced ? 0 : timeRef.current
    let pose = poseAt(p)

    /* Direct placement: measure DOM slots, slide base, IK to slot. */
    const useDirect = direct && !reduced && rigState?.current
    let phase = null, slideLocal = 0
    if (useDirect) {
      if (!domEls.current || domEls.current.length !== 5
        || [...domEls.current].some((el) => !el.isConnected)) {
        domEls.current = document.querySelectorAll('[data-project-card]')
        rectCache.current = null
      }
      const { x: rigX, y: rigY, scale: s } = rigState.current
      const shoulderY = rigY - 0.77 * s
      const cam = state.camera
      const pxPerUnit = state.size.height / (2 * (cam.position.z - PLANE_Z) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)))
      const firstRect = domEls.current[0]?.getBoundingClientRect()
      if (!rectCache.current || rectCache.current.w !== state.size.width
        || rectCache.current.h !== state.size.height || !firstRect
        || Math.abs(firstRect.top - rectCache.current.rects[0].top) > 2
        || Math.abs(firstRect.left - rectCache.current.rects[0].left) > 2) {
        rectCache.current = {
          w: state.size.width, h: state.size.height,
          rects: [...domEls.current].map((el) => {
            const r = el.getBoundingClientRect()
            return { left: r.left, top: r.top, width: r.width, height: r.height }
          }),
        }
      }
      rectCache.current.rects.forEach((rect, i) => {
        unprojV.set(
          ((rect.left + rect.width / 2) / state.size.width) * 2 - 1,
          -((rect.top + rect.height / 2) / state.size.height) * 2 + 1,
          0.5,
        ).unproject(cam)
        const dir = unprojV.sub(cam.position)
        const k = (PLANE_Z - cam.position.z) / dir.z
        slotWorld.current[i] = {
          x: cam.position.x + dir.x * k,
          y: cam.position.y + dir.y * k,
          z: PLANE_Z,
          w: rect.width / pxPerUnit,
          h: rect.height / pxPerUnit,
        }
      })
      // base x that puts each slot at comfortable IK reach (robot drives)
      const baseFor = (i) => {
        const slot = slotWorld.current[i]
        if (!slot) return rigX
        const Wy = (slot.y + TIP_ABOVE - Math.cos(WRIST_THETA) * 0.93 * s - shoulderY) / s
        const Wr = Math.sqrt(Math.max(2.35 * 2.35 - Wy * Wy, 0.09))
        const rW = s * (Wr - Math.sin(WRIST_THETA) * 0.93)
        const dx = Math.sqrt(Math.max(rW * rW - (PLANE_Z - 0.12) ** 2, 0.04))
        return Math.min(rigX, slot.x + dx)
      }
      // slide stops: home -> each slot base (drive during carry) -> home
      const stops = [[0, 0], [0.1, baseFor(0) - rigX]]
      for (let i = 1; i <= 4; i++) {
        const [w0, w1] = WINDOWS[i], len = w1 - w0
        stops.push([w0 + SUB.lift * len, baseFor(i - 1) - rigX])
        stops.push([w0 + SUB.slotHover * len, baseFor(i) - rigX])
      }
      stops.push([0.93, baseFor(4) - rigX], [1, 0])
      let slideWorld = 0
      for (let j = 0; j < stops.length - 1; j++) {
        if (p <= stops[j + 1][0] || j === stops.length - 2) {
          const [p0, v0] = stops[j], [p1, v1] = stops[j + 1]
          slideWorld = v0 + (v1 - v0) * smoothstep((p - p0) / Math.max(p1 - p0, 1e-6))
          break
        }
      }
      slideLocal = slideWorld / s
      phase = directPhase(p)
      const slot = slotWorld.current[phase.i]
      if (slot && phase.b > 0) {
        const a = THREE.MathUtils.clamp(phase.a, 0, 1)
        const T = {
          x: slot.x + 0.65 * a,
          y: slot.y + TIP_ABOVE + 0.5 * a,
          z: PLANE_Z - 0.12,
        }
        const ik = solveIK(T, rigX + slideWorld, shoulderY, s)
        pose = {
          base: lerpAngle(pose.base, ik.base, phase.b),
          sh: THREE.MathUtils.lerp(pose.sh, ik.sh, phase.b),
          el: THREE.MathUtils.lerp(pose.el, ik.el, phase.b),
          wr: THREE.MathUtils.lerp(pose.wr, ik.wr, phase.b),
          grip: pose.grip,
        }
      }
    }

    // idle life: breathing sway + wrist roll + gripper micro-movement,
    // layered on top of the scroll pose so the arm is never frozen
    const idle = reduced ? 0 : 1
    if (root.current) { root.current.position.y = -1.55 + Math.sin(t * 0.9) * 0.015 * idle; root.current.position.x = slideLocal }
    if (base.current) base.current.rotation.y = pose.base + Math.sin(t * 0.5) * 0.03 * idle
    if (shoulder.current) shoulder.current.rotation.z = pose.sh + Math.sin(t * 0.8) * 0.02 * idle
    if (elbow.current) elbow.current.rotation.z = pose.el + Math.sin(t * 0.65 + 1) * 0.025 * idle
    if (wrist.current) {
      wrist.current.rotation.z = pose.wr + Math.sin(t * 1.1) * 0.04 * idle
      wrist.current.rotation.y = Math.sin(t * 0.7) * 0.18 * idle
    }
    const gripOpen = THREE.MathUtils.clamp(pose.grip + Math.sin(t * 2.2) * 0.03 * idle, 0, 1)
    const fingerX = THREE.MathUtils.lerp(0.07, 0.21, gripOpen)
    fingers.forEach((f) => { if (f.current) f.current.position.x = fingerX })

    // hydraulic sound follows joint angular velocity; clunk/hiss on grip
    if (!reduced) {
      const dt = Math.min(Math.max(delta, 0.001), 0.05)
      if (prevPose.current) {
        const dAng = Math.abs(pose.base - prevPose.current.base)
          + Math.abs(pose.sh - prevPose.current.sh)
          + Math.abs(pose.el - prevPose.current.el)
          + Math.abs(pose.wr - prevPose.current.wr)
        const vel = dAng / dt + Math.abs(slideLocal - prevSlide.current) / dt * 0.35
        prevSlide.current = slideLocal
        smoothVel.current += (vel - smoothVel.current) * 0.12
        armSound.update(smoothVel.current)
        if (prevGrip.current > 0.25 && pose.grip <= 0.25) armSound.gripEvent(true)
        if (prevGrip.current < 0.75 && pose.grip >= 0.75) armSound.gripEvent(false)
      }
      prevPose.current = pose
      prevGrip.current = pose.grip
    }

    // gripper tip in root-local space (held card follows it exactly)
    let heldPos = null
    if (tip.current && root.current) {
      tip.current.updateWorldMatrix(true, false)
      heldPos = root.current.worldToLocal(tip.current.getWorldPosition(tmp)); heldPos.y -= HOLD_DROP
    }

    if (useDirect && root.current) root.current.updateWorldMatrix(true, false)
    cards.forEach((cardRef, i) => {
      const card = cardRef.current
      if (!card) return
      const slot = CARD_POSES[i]
      const floatY = reduced ? 0 : Math.sin(t * 1.1 + i * 1.7) * 0.06
      card.visible = true

      // direct mode: this card's DOM slot in root-local space + slot scale
      const dSlot = useDirect ? slotWorld.current[i] : null
      const dActive = useDirect && phase && phase.i === i ? phase.b : 0
      let dScale = null
      if (dSlot) {
        const rs = rigState.current.scale
        let sx = THREE.MathUtils.clamp(dSlot.w / (1.62 * rs), 0.8, 1.6)
        let sy = THREE.MathUtils.clamp(dSlot.h / (1.06 * rs), 0.8, 1.6)
        if (sx / sy > 1.18) sx = sy * 1.18
        if (sy / sx > 1.18) sy = sx * 1.18
        dScale = { x: sx, y: sy }
      }
      const slotLocal = () => root.current.worldToLocal(slotV.set(dSlot.x, dSlot.y, dSlot.z))
      // held centre: hangs HOLD_DROP below tip in rack/carry, rises to
      // TIP_ABOVE below tip as IK takes over so it lands on slot centre
      const heldCentre = () => {
        heldV.copy(heldPos)
        if (useDirect) heldV.y += (HOLD_DROP - TIP_ABOVE / rigState.current.scale) * dActive
        return heldV
      }
      const settleToSlot = (k) => {
        if (dSlot) {
          // arm already placed it at the DOM slot; settle absorbs IK clamp
          card.position.lerpVectors(heldCentre(), slotLocal(), k)
          card.rotation.y = THREE.MathUtils.lerp(card.rotation.y, 0, k)
          card.scale.set(dScale.x, dScale.y, 1)
          return
        }
        // blend from gripper-held position into the floating slot
        card.position.lerpVectors(heldPos, slotV.set(slot.pos[0], slot.pos[1] + floatY, slot.pos[2]), k)
        card.position.y += Math.sin(k * Math.PI) * 0.03
        card.rotation.y = THREE.MathUtils.lerp(RACK.rotY, slot.rotY, k)
        card.scale.setScalar(1)
      }
      const restInSlot = () => {
        if (dSlot) {
          card.position.copy(slotLocal())
          card.rotation.y = 0
          card.rotation.z = 0
          card.scale.set(dScale.x, dScale.y, 1)
          return
        }
        card.position.set(slot.pos[0], slot.pos[1] + floatY, slot.pos[2])
        card.rotation.y = slot.rotY + (reduced ? 0 : Math.sin(t * 0.55 + i) * 0.05)
        card.rotation.z = reduced ? 0 : Math.sin(t * 0.7 + i * 2.1) * 0.02
        card.scale.setScalar(1)
      }

      // after placement + DOM landing, fade the 3D card out so the project
      // isn't shown twice; scroll-up reverses (fades back before pick-up)
      const applyFade = () => {
        const placed = i === 0 ? 0.19 : WINDOWS[i][1]
        const fade = smoothstep((p - placed) / 0.035)
        card.visible = fade < 1
        if (fade > 0) card.scale.multiplyScalar(1 - 0.18 * fade)
        if (fadeCache.current[i] === fade) return
        fadeCache.current[i] = fade
        card.traverse((o) => {
          if (!o.isMesh || !o.material) return
          const m = o.material
          if (m.userData.baseOpacity === undefined) {
            m.userData.baseOpacity = m.opacity
            m.userData.baseDepthWrite = m.depthWrite
            m.transparent = true
          }
          m.opacity = m.userData.baseOpacity * (1 - fade)
          m.depthWrite = fade === 0 ? m.userData.baseDepthWrite : false
        })
      }

      // publish this card's screen position for the DOM fly-to ghost
      const publishScreen = () => {
        if (!slotScreen) return
        card.updateWorldMatrix(true, false)
        const v = card.getWorldPosition(projV).project(state.camera)
        slotScreen.current[i] = {
          x: (v.x * 0.5 + 0.5) * state.size.width,
          y: (-v.y * 0.5 + 0.5) * state.size.height,
        }
      }

      if (reduced || !heldPos) { restInSlot(); applyFade(); publishScreen(); return }

      if (i === 0) {
        // InterviewAce: held in hero, carried, placed, released
        if (p < 0.145) {
          card.position.copy(heldCentre())
          card.rotation.y = THREE.MathUtils.lerp(slot.rotY, 0, dActive)
          card.rotation.z = Math.sin(t * 1.3) * 0.03 * (1 - dActive) // pendulum sway while held
          if (dScale) card.scale.set(THREE.MathUtils.lerp(1, dScale.x, dActive), THREE.MathUtils.lerp(1, dScale.y, dActive), 1)
          else card.scale.setScalar(1)
        } else if (p < 0.19) {
          settleToSlot(smoothstep((p - 0.145) / 0.045))
          card.rotation.z = 0
        } else restInSlot()
        applyFade(); publishScreen()
        return
      }

      // rack cards: stack -> slide to pick -> held/carried -> slot
      const [w0, w1] = WINDOWS[i]
      const len = w1 - w0
      const gripP = w0 + GRIP_AT * len
      const releaseP = w0 + RELEASE_AT * len
      const q = i - 1 // queue position in the rack
      const stackPos = [PICK[0] + 0.082 * q, PICK[1] - 0.04 * q, PICK[2] - 0.183 * q]

      if (p < gripP) {
        // waiting in rack; slides/rises to pick position as its turn nears
        const rise = smoothstep((p - (w0 - 0.055)) / 0.175)
        card.position.set(
          THREE.MathUtils.lerp(stackPos[0], PICK[0], rise),
          THREE.MathUtils.lerp(stackPos[1], PICK[1], rise) + Math.sin(rise * Math.PI) * 0.05,
          THREE.MathUtils.lerp(stackPos[2], PICK[2], rise),
        )
        card.rotation.y = RACK.rotY - 0.06 * q * (1 - rise)
        card.rotation.z = 0
        card.scale.setScalar(THREE.MathUtils.lerp(0.72, 0.78, rise))
      } else if (p < releaseP) {
        // gripped: locked to gripper tip, pendulum sway, faces viewer;
        // direct mode grows/aligns to the DOM slot as IK takes over
        card.position.copy(heldCentre())
        const carry = smoothstep((p - (w0 + SUB.lift * len)) / ((SUB.place - SUB.lift) * len))
        card.rotation.y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(RACK.rotY, slot.rotY, carry), 0, dActive)
        card.rotation.z = Math.sin(t * 1.3 + i) * 0.03 * (1 - dActive)
        const cs = THREE.MathUtils.lerp(0.78, 1, carry) // grows from rack size to full as it carries
        if (dScale) card.scale.set(THREE.MathUtils.lerp(cs, dScale.x, dActive), THREE.MathUtils.lerp(cs, dScale.y, dActive), 1)
        else card.scale.setScalar(cs)
      } else if (p < w1) {
        settleToSlot(smoothstep((p - releaseP) / (w1 - releaseP)))
        card.rotation.z = 0
      } else restInSlot()

      applyFade(); publishScreen()
    })
  })

  return (
    <group ref={root} position={[0, -1.55, 0]}>
      <Platform />
      <OrbitRing radius={2.55} tilt={[1.25, 0.2, 0.35]} color="#4facfe" speed={0.05} reduced={reduced} />
      <OrbitRing radius={2.95} tilt={[1.45, -0.3, -0.2]} color="#8a6bc0" speed={-0.035} reduced={reduced} count={84} />

      <group ref={base}>
        {/* pedestal — wide, layered, bolted flange */}
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.8, 0.12, 48]} /><DarkMetal />
        </mesh>
        {Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2).map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.66, 0.12, Math.sin(a) * 0.66]}>
            <cylinderGeometry args={[0.032, 0.032, 0.035, 6]} /><Steel />
          </mesh>
        ))}
        <mesh position={[0, 0.34, 0]} castShadow>
          <cylinderGeometry args={[0.47, 0.66, 0.52, 48]} /><White />
        </mesh>
        <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.63, 0.05, 14, 56]} /><BlueAccent />
        </mesh>
        <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.022, 12, 52]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.6} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.14, 48]} /><DarkMetal />
        </mesh>
        {/* pedestal panel + status lights + label plate */}
        <RoundedBox args={[0.42, 0.36, 0.05]} radius={0.035} position={[0, 0.34, 0.55]} castShadow>
          <DarkMetal />
        </RoundedBox>
        {['#60efff', '#0061ff', '#00f2fe'].map((c, i) => (
          <mesh key={c} position={[-0.12 + i * 0.12, 0.43, 0.585]}>
            <sphereGeometry args={[0.032, 14, 14]} />
            <meshBasicMaterial color={c} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.34, 0.585]}>
          <boxGeometry args={[0.3, 0.035, 0.012]} />
          <meshBasicMaterial color="#60efff" transparent opacity={0.85} />
        </mesh>
        <Decal texture={labelTexture('JR-01', '6-AXIS · 25 KG')} size={[0.34, 0.17]} position={[0, 0.2, 0.585]} />
        {/* cable port on pedestal back */}
        <mesh position={[-0.4, 0.22, -0.42]} rotation={[Math.PI / 2.6, 0, 0.7]}>
          <cylinderGeometry args={[0.07, 0.085, 0.16, 20]} /><DarkMetal />
        </mesh>
        {/* piston anchor A (shoulder lift) on pedestal */}
        <group ref={pistonAnchors[0]} position={[-0.52, 0.28, -0.3]} />
        <mesh position={[-0.52, 0.28, -0.3]} castShadow>
          <boxGeometry args={[0.14, 0.2, 0.12]} /><DarkMetal />
        </mesh>

        <group ref={shoulder} position={[0, 0.78, 0]}>
          <JointDisc radius={0.4} width={0.64} />
          <Segment length={1.45} rTop={0.25} rBottom={0.34} label="JR-01" sub="UPPER ARM" />
          <group ref={pistonAnchors[1]} position={[-0.34, 0.72, -0.3]} />
          <group ref={pistonAnchors[2]} position={[-0.38, 0.35, 0.3]} />
          <Cable points={CABLE_UPPER} radius={0.048} />
          <Cable points={CABLE_UPPER_BLUE} radius={0.026} color="#0061ff" />

          <group ref={elbow} position={[0, 1.45, 0]}>
            <JointDisc radius={0.33} width={0.56} />
            <Segment length={1.2} rTop={0.2} rBottom={0.28} label="JR-01" sub="FOREARM" />
            <group ref={pistonAnchors[3]} position={[-0.3, 0.62, 0.3]} />
            <group ref={pistonAnchors[4]} position={[-0.26, 0.3, -0.26]} />
            <Cable points={CABLE_FOREARM} radius={0.04} />

            <group ref={wrist} position={[0, 1.2, 0]}>
              <JointDisc radius={0.23} width={0.44} />
              <group ref={pistonAnchors[5]} position={[-0.2, 0.28, -0.26]} />
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.18, 0.23, 0.28, 36]} /><BlueAccent />
              </mesh>
              <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.22, 0.028, 12, 40]} /><DarkMetal />
              </mesh>
              {/* palm housing */}
              <RoundedBox args={[0.38, 0.24, 0.38]} radius={0.07} position={[0, 0.42, 0]} castShadow>
                <DarkMetal />
              </RoundedBox>
              <RoundedBox args={[0.42, 0.09, 0.42]} radius={0.035} position={[0, 0.33, 0]} castShadow>
                <White />
              </RoundedBox>
              {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
                <Screw key={`${sx}${sz}`} r={0.02} rotation={[0, 0, 0]} position={[sx * 0.15, 0.545, sz * 0.15]} />
              ))}
              <Decal texture={warningTexture()} size={[0.3, 0.075]} position={[0, 0.42, 0.195]} />
              <mesh position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.13, 0.025, 12, 32]} />
                <meshBasicMaterial color="#60efff" toneMapped={false} />
              </mesh>
              <group position={[0, 0.48, 0]}>
                <group ref={tip} position={[0, 0.45, 0]} />
                <Finger angle={0} gripRef={fingers[0]} />
                <Finger angle={(Math.PI * 2) / 3} gripRef={fingers[1]} />
                <Finger angle={(Math.PI * 4) / 3} gripRef={fingers[2]} />
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* hydraulics: shoulder lift, elbow, wrist — rods track joint angles */}
      <DynamicPiston aRef={pistonAnchors[0]} bRef={pistonAnchors[1]} rootRef={root} barrelR={0.085} />
      <DynamicPiston aRef={pistonAnchors[2]} bRef={pistonAnchors[3]} rootRef={root} barrelR={0.07} />
      <DynamicPiston aRef={pistonAnchors[4]} bRef={pistonAnchors[5]} rootRef={root} barrelR={0.052} />

      <CardRack />
      {projects.map((project, i) => (
        <Card3D key={project.name} project={project} innerRef={cards[i]} />
      ))}
    </group>
  )
}

export default memo(RobotArm)
