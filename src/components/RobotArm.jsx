import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, RoundedBox, Text } from '@react-three/drei'
import * as THREE from 'three'

// Procedural robot arm from primitives. `progress` (0..1) is a ref driven by
// GSAP ScrollTrigger in App — joints rotate as the user scrolls, and cards
// pop in one by one as if the arm is assembling them.
const CARD_POSES = [
  { pos: [1.9, 1.5, 0.2], label: 'InterviewAce AI', color: '#22d3ee' },
  { pos: [2.3, 0.4, -0.6], label: 'AURA', color: '#8b5cf6' },
  { pos: [-2.1, 1.2, -0.4], label: 'Nexture', color: '#f97316' },
  { pos: [-2.4, 0.1, 0.4], label: 'SentinelAI', color: '#34d399' },
  { pos: [0.2, 2.3, -1.0], label: 'AirSketch', color: '#f472b6' },
]

function Card3D({ pose, index, progress, reduced }) {
  const ref = useRef()
  useFrame((state) => {
    if (!ref.current) return
    const p = progress.current
    const start = index / CARD_POSES.length
    const local = THREE.MathUtils.clamp((p - start) * CARD_POSES.length, 0, 1)
    const eased = 1 - Math.pow(1 - local, 3)
    const t = reduced ? 0 : state.clock.elapsedTime
    ref.current.scale.setScalar(Math.max(eased, 0.0001))
    ref.current.position.set(
      pose.pos[0] * eased,
      pose.pos[1] * eased + Math.sin(t * 1.2 + index) * 0.06,
      pose.pos[2],
    )
    ref.current.rotation.y = (1 - eased) * 1.2 + Math.sin(t * 0.6 + index) * 0.08
  })
  return (
    <group ref={ref}>
      <RoundedBox args={[1.25, 0.8, 0.05]} radius={0.06}>
        <meshPhysicalMaterial color="#0a0f24" transparent opacity={0.82} roughness={0.15} metalness={0.1} />
      </RoundedBox>
      <mesh position={[0, 0.36, 0.03]}>
        <boxGeometry args={[1.25, 0.06, 0.01]} />
        <meshBasicMaterial color={pose.color} />
      </mesh>
      <Text position={[0, 0.05, 0.05]} fontSize={0.15} color="#e2e8f0" anchorX="center" anchorY="middle" maxWidth={1.1}>
        {pose.label}
      </Text>
    </group>
  )
}

export default function RobotArm({ progress, reduced }) {
  const base = useRef(), shoulder = useRef(), elbow = useRef(), wrist = useRef(), gripL = useRef(), gripR = useRef()
  useFrame((state) => {
    const p = progress.current
    const t = reduced ? 0 : state.clock.elapsedTime
    const sway = reduced ? 0 : Math.sin(t * 0.8) * 0.05
    if (base.current) base.current.rotation.y = -0.6 + p * 1.4 + sway
    if (shoulder.current) shoulder.current.rotation.z = -0.5 + Math.sin(p * Math.PI * 2) * 0.35
    if (elbow.current) elbow.current.rotation.z = 1.1 + Math.cos(p * Math.PI * 2) * 0.45
    if (wrist.current) wrist.current.rotation.z = -0.6 + Math.sin(p * Math.PI * 3) * 0.3
    const grip = 0.09 + Math.abs(Math.sin(p * Math.PI * 5)) * 0.07
    if (gripL.current) gripL.current.position.x = -grip
    if (gripR.current) gripR.current.position.x = grip
  })
  const white = <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.25} />
  const orange = <meshStandardMaterial color="#f97316" roughness={0.4} metalness={0.3} />
  const dark = <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.6} />
  return (
    <group position={[0, -1.5, 0]}>
      {/* platform */}
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.5, 1.7, 0.16, 48]} />{dark}
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.28, 1.38, 48]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.7} />
      </mesh>
      <group ref={base}>
        <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.42, 0.55, 0.7, 32]} />{white}</mesh>
        <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.46, 0.46, 0.1, 32]} />{orange}</mesh>
        <group ref={shoulder} position={[0, 0.85, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.3, 0.3, 0.55, 32]} />{orange}</mesh>
          <mesh position={[0, 0.75, 0]} castShadow><boxGeometry args={[0.34, 1.5, 0.42]} />{white}</mesh>
          <mesh position={[0.19, 0.75, 0]}><boxGeometry args={[0.04, 1.2, 0.2]} />{orange}</mesh>
          <group ref={elbow} position={[0, 1.5, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.46, 32]} />{orange}</mesh>
            <mesh position={[0, 0.6, 0]} castShadow><boxGeometry args={[0.26, 1.2, 0.32]} />{white}</mesh>
            <group ref={wrist} position={[0, 1.2, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.36, 24]} />{dark}</mesh>
              <mesh position={[0, 0.22, 0]}><boxGeometry args={[0.34, 0.22, 0.3]} />{orange}</mesh>
              <group ref={gripL} position={[-0.1, 0.45, 0]}>
                <mesh castShadow><boxGeometry args={[0.07, 0.42, 0.16]} />{dark}</mesh>
                <mesh position={[0.05, 0.24, 0]}><boxGeometry args={[0.12, 0.07, 0.16]} />{dark}</mesh>
              </group>
              <group ref={gripR} position={[0.1, 0.45, 0]}>
                <mesh castShadow><boxGeometry args={[0.07, 0.42, 0.16]} />{dark}</mesh>
                <mesh position={[-0.05, 0.24, 0]}><boxGeometry args={[0.12, 0.07, 0.16]} />{dark}</mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
      {CARD_POSES.map((pose, i) => (
        <Card3D key={pose.label} pose={pose} index={i} progress={progress} reduced={reduced} />
      ))}
    </group>
  )
}
