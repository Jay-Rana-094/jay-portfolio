import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, Sparkles } from '@react-three/drei'
import RobotArm from './RobotArm'
import ErrorBoundary from './ErrorBoundary'
import { smoothstep } from '../placement'

// The whole Three.js scene, lazy-loaded from App so the hero DOM paints
// before the ~450 kB gzip 3D chunk arrives. Rendering pauses entirely
// when the hero→projects stage is off-screen (active=false), and runs
// on demand under prefers-reduced-motion (static assembled pose).

// Arm rig: hero pose (arm right-of-center, holding InterviewAce) shifts
// further right + slightly smaller once the Projects assembly starts
// (progress > 0 only happens inside the pinned Projects section), so the
// arm + rack stay visible beside the left-hand DOM grid. Reverses on
// scroll-up because it is a pure function of progress.
function ArmRig({ progress, reduced, isMobile, direct, rigState, children }) {
  const ref = useRef()
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const p = reduced ? 0 : progress.current
    const e = smoothstep(p / (direct ? 0.08 : 0.06))
    if (isMobile) {
      g.position.set(0, -0.9 - 0.15 * e, 0)
      g.scale.setScalar(0.66 - 0.06 * e)
    } else if (direct) {
      // grow + rise for the pinned stage so DOM slots are in IK reach;
      // RobotArm slides the root (robot drives) per slot from here
      g.position.set(1.95 + 0.35 * e, -0.25 + 0.8 * e, 0)
      g.scale.setScalar(0.96 + 0.29 * e)
    } else {
      g.position.set(1.95 + 0.5 * e, -0.25 - 0.05 * e, 0)
      g.scale.setScalar(0.96 - 0.06 * e)
    }
    if (rigState) rigState.current = { x: g.position.x, y: g.position.y, scale: g.scale.x }
  })
  return <group ref={ref}>{children}</group>
}

// frameloop="demand" (reduced motion) only renders on invalidate();
// theme/layout changes must still repaint the static pose.
function InvalidateOnChange({ deps }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => { invalidate() }, [invalidate, ...deps])
  return null
}

export default function ArmScene({ dark, reduced, isMobile, direct, progress, slotScreen, rigState, active }) {
  return (
    <Canvas
      camera={{ position: [0, 1.1, isMobile ? 10.5 : 7.6], fov: 45 }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      shadows={!isMobile ? 'percentage' : false}
      frameloop={!active ? 'never' : reduced ? 'demand' : 'always'}
    >
      <InvalidateOnChange deps={[dark, reduced, isMobile, direct, active]} />
      <fog attach="fog" args={[dark ? '#060a13' : '#e8f0f9', 9, 18]} />
      <ambientLight intensity={dark ? 0.45 : 0.95} />
      <directionalLight position={[5, 8, 5]} intensity={dark ? 1.9 : 2.5} castShadow={!isMobile} shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-6, 3, 2]} color="#4facfe" intensity={dark ? 22 : 10} />
      <pointLight position={[6, 2, -2]} color="#667eea" intensity={dark ? 18 : 9} />
      <pointLight position={[2, -1, 4]} color="#60efff" intensity={dark ? 5 : 3} />
      {!reduced && (
        <>
          <Sparkles count={isMobile ? 60 : 140} scale={[11, 6, 5]} position={[0, 1, -1.5]} size={2.2} speed={0.35} color={dark ? '#9bf8f4' : '#0061cc'} opacity={dark ? 0.7 : 0.55} />
          <Sparkles count={isMobile ? 30 : 70} scale={[10, 5, 4]} position={[1, 0.5, -2]} size={3.2} speed={0.2} color={dark ? '#93a5f5' : '#667eea'} opacity={dark ? 0.55 : 0.45} />
        </>
      )}
      <Suspense fallback={null}>
        <ArmRig progress={progress} reduced={reduced} isMobile={isMobile} direct={direct} rigState={rigState}>
          <RobotArm progress={progress} reduced={reduced} slotScreen={slotScreen} direct={direct} rigState={rigState} />
        </ArmRig>
      </Suspense>
      {/* Environment HDR loads from a CDN: its own Suspense + boundary
          so a slow/failed HDR never hides the arm or the page */}
      {!isMobile && (
        <Suspense fallback={null}>
          <ErrorBoundary fallback={null}>
            <Environment preset="city" />
          </ErrorBoundary>
        </Suspense>
      )}
      <Grid position={[0, -1.62, 0]} args={[30, 30]} cellColor={dark ? '#12365e' : '#b3cbe4'} sectionColor={dark ? '#1d4e7e' : '#8fb2d4'} fadeDistance={16} infiniteGrid />
      {!isMobile && <ContactShadows position={[0, -1.6, 0]} opacity={dark ? 0.55 : 0.3} scale={14} blur={2.4} />}
    </Canvas>
  )
}
