import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, Sparkles } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, AnimatePresence } from 'framer-motion'
import RobotArm from './components/RobotArm'
import { armSound } from './components/armSound'
import ProjectCard from './components/ProjectCard'
import ProjectDetail from './components/ProjectDetail'
import ErrorBoundary from './components/ErrorBoundary'
import { MagneticButton, SquashToggle, TabPill, ProgressButton, OriginMenu } from './components/Micro'
import { AvailabilityPill, StatsBar, SocialRow, ScrollIndicator } from './components/HeroBits'
import { projects, skills } from './data'

gsap.registerPlugin(ScrollTrigger)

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
    const k = Math.min(1, Math.max(0, p / (direct ? 0.08 : 0.06)))
    const e = k * k * (3 - 2 * k)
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

const NAV = [
  { label: 'About', href: '#about' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'Contact', href: '#contact' },
]

export default function App() {
  const [dark, setDark] = useState(true)
  const [soundOn, setSoundOn] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [skillTab, setSkillTab] = useState('Frontend')
  const [reduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [isMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  const progress = useRef(reduced ? 1 : 0)
  const slotScreen = useRef([]) // 3D card screen positions, written by RobotArm
  const rigState = useRef({ x: 1.95, y: -0.25, scale: 0.96 })
  const overlayRef = useRef(null)
  // direct arm-to-DOM-slot placement only on the lg+ pinned stage
  const [direct, setDirect] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1024)
  useEffect(() => {
    const onResize = () => setDirect(window.innerWidth >= 1024)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  // hero readability gradient fades out once assembly starts, so the arm
  // placing cards behind the grid isn't dimmed on the left
  useEffect(() => {
    if (!direct || reduced) return
    let raf
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = overlayRef.current
      if (el) {
        const k = Math.min(1, Math.max(0, progress.current / 0.04))
        el.style.opacity = String(1 - k * k * (3 - 2 * k))
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [direct, reduced])
  const assembleRef = useRef(null)
  const projectsRef = useRef(null)

  // Project detail overlay, hash-routed (#project/<slug>) so links are
  // shareable and browser-back closes it. Page state underneath (scroll,
  // arm choreography) is untouched; body scroll locks while open.
  const slugFromHash = () => {
    const m = window.location.hash.match(/^#project\/([a-z0-9-]+)$/)
    return m && projects.some(p => p.slug === m[1]) ? m[1] : null
  }
  const [openSlug, setOpenSlug] = useState(() => (typeof window !== 'undefined' ? slugFromHash() : null))
  const openedByClick = useRef(false)
  useEffect(() => {
    const onHash = () => setOpenSlug(slugFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!openSlug) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [openSlug])
  const openProject = slug => {
    openedByClick.current = true
    if (window.location.hash === `#project/${slug}`) setOpenSlug(slug)
    else window.location.hash = `project/${slug}`
  }
  const closeProject = () => {
    if (openedByClick.current) {
      openedByClick.current = false
      window.history.back() // hashchange closes the overlay
    } else {
      // landed directly on a shared hash link: clear it, stay on the page
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setOpenSlug(null)
    }
  }
  const nextProject = slug => {
    // replace, not push: one Back still returns to the grid
    window.history.replaceState(null, '', `#project/${slug}`)
    setOpenSlug(slug)
  }
  const openIndex = projects.findIndex(p => p.slug === openSlug)

  useEffect(() => { document.documentElement.classList.toggle('dark', dark) }, [dark])
  useEffect(() => { armSound.configure({ enabled: soundOn, reduced }) }, [soundOn, reduced])

  useEffect(() => {
    if (reduced) { progress.current = 1; return }
    const ctx = gsap.context(() => {
      const state = { p: 0 }
      // Progress is driven ONLY by the Projects section: p stays 0 through
      // hero + about (arm idle-holding InterviewAce), then 0->1 across the
      // tall pinned Projects scroll so every pick-carry-place landing is
      // watchable inside the grid. Stays 1 after, reverses on scroll-up.
      gsap.to(state, {
        p: 1, ease: 'none',
        scrollTrigger: { trigger: projectsRef.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        onUpdate: () => { progress.current = state.p },
      })
    })
    return () => ctx.revert()
  }, [reduced])

  return (
    <div className="min-h-screen overflow-x-clip font-sans">
      {/* background glow */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-[#0061ff]/25 blur-3xl dark:bg-[#0061ff]/15" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-[#764ba2]/25 blur-3xl dark:bg-[#764ba2]/15" />
      </div>

      <header className="fixed inset-x-0 top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a href="#top" className="text-xl font-black tracking-tight">JR</a>
          <nav className="glass hidden gap-1 rounded-full px-2 py-1.5 md:flex">
            {NAV.map(l => <a key={l.href} href={l.href} className="rounded-full px-4 py-1.5 text-sm font-medium hover:bg-slate-900/5 dark:hover:bg-white/10">{l.label}</a>)}
          </nav>
          <div className="flex items-center gap-3">
            {!reduced && (
              <button className="glass flex h-8 w-8 items-center justify-center rounded-full" onClick={() => setSoundOn(o => !o)}
                aria-label={soundOn ? 'Mute arm sound' : 'Unmute arm sound'} aria-pressed={soundOn} title={soundOn ? 'Arm sound on' : 'Arm sound off'}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden>
                  <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
                  {soundOn
                    ? <><path d="M14.5 9.2a4 4 0 0 1 0 5.6" /><path d="M17 6.8a7.4 7.4 0 0 1 0 10.4" /></>
                    : <path d="m15 9.5 5 5m0-5-5 5" />}
                </svg>
              </button>
            )}
            <SquashToggle dark={dark} reduced={reduced} onToggle={() => setDark(d => !d)} />
            <button className="glass flex h-8 w-10 items-center justify-center rounded-full md:hidden" onClick={() => setMenuOpen(o => !o)} aria-label="Menu" aria-expanded={menuOpen}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-5 w-5" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
        <OriginMenu open={menuOpen} links={NAV} reduced={reduced} onClose={() => setMenuOpen(false)} />
      </header>

      {/* HERO + ASSEMBLY (arm canvas pinned behind hero→projects) */}
      <div ref={assembleRef} id="top" className="relative">
        <div className="pointer-events-none sticky top-0 h-screen">
          <div ref={overlayRef} aria-hidden className={`absolute inset-0 z-10 ${dark ? 'bg-gradient-to-r from-[#060a13]/80 via-transparent to-transparent' : 'bg-gradient-to-r from-[#f2f6fc]/85 via-[#f2f6fc]/25 to-transparent'} transition-colors duration-500`} />
          <ErrorBoundary fallback={<div aria-hidden className="h-full w-full" style={{ background: 'radial-gradient(40rem 28rem at 72% 45%, rgba(0,97,255,.28), transparent 65%), radial-gradient(34rem 24rem at 88% 70%, rgba(118,75,162,.24), transparent 65%)' }} />}>
          <Canvas camera={{ position: [0, 1.1, isMobile ? 10.5 : 7.6], fov: 45 }} dpr={isMobile ? [1, 1.5] : [1, 2]} shadows={!isMobile}>
            <fog attach="fog" args={[dark ? '#060a13' : '#e8f0f9', 9, 18]} />
            <ambientLight intensity={dark ? 0.45 : 0.95} />
            <directionalLight position={[5, 8, 5]} intensity={dark ? 1.9 : 2.5} castShadow={!isMobile} shadow-mapSize={[1024, 1024]} />
            <pointLight position={[-6, 3, 2]} color="#4facfe" intensity={dark ? 22 : 10} />
            <pointLight position={[6, 2, -2]} color="#667eea" intensity={dark ? 18 : 9} />
            <pointLight position={[2, -1, 4]} color="#60efff" intensity={dark ? 5 : 3} />
            <Sparkles count={isMobile ? 60 : 140} scale={[11, 6, 5]} position={[0, 1, -1.5]} size={2.2} speed={0.35} color={dark ? '#9bf8f4' : '#0061cc'} opacity={dark ? 0.7 : 0.55} />
            <Sparkles count={isMobile ? 30 : 70} scale={[10, 5, 4]} position={[1, 0.5, -2]} size={3.2} speed={0.2} color={dark ? '#93a5f5' : '#667eea'} opacity={dark ? 0.55 : 0.45} />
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
          </ErrorBoundary>
        </div>

        <section className="relative z-10 mx-auto -mt-[100vh] flex min-h-screen max-w-6xl flex-col justify-center px-5 pb-24 pt-28">
          <motion.div initial={reduced ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="max-w-lg">
            <AvailabilityPill reduced={reduced} />
            <p className="mb-3 mt-6 font-semibold text-accent-cyan">Hi, I'm</p>
            <h1 className="text-6xl font-black leading-none tracking-tight sm:text-7xl">Jay Rana</h1>
            <p className="mt-5 text-xl leading-relaxed opacity-85">
              Full-Stack Developer — I build things that <span className="text-grad-malibu">remember</span>,{' '}
              <span className="text-grad-everlasting">listen</span>, and <span className="text-grad-digital">ship</span>.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <MagneticButton href="#projects" primary reduced={reduced}>View Projects</MagneticButton>
              <MagneticButton href="/Jay-Rana-Resume.pdf" download="Jay-Rana-Resume.pdf" reduced={reduced}>Download Resume</MagneticButton>
            </div>
          </motion.div>
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: reduced ? 0 : 0.15 }}
            className="mt-10 max-w-2xl"
          >
            <StatsBar />
            <div className="mt-7">
              <SocialRow />
            </div>
          </motion.div>
          <ScrollIndicator reduced={reduced} />
        </section>

        <section id="about" className="relative z-10 mx-auto max-w-6xl px-5 py-28">
          <div className="glass max-w-xl rounded-3xl p-8">
            <h2 className="text-3xl font-black">About</h2>
            <p className="mt-4 leading-relaxed opacity-85">
              Final-year B.Tech CSE student at Sigma University, Vadodara. I build full-stack products with
              React, Node.js, MongoDB and AWS — including my own NLP engine that scores resumes explainably,
              point by point, with AI only as fallback. Currently shipping InterviewAce AI live in production.
            </p>
          </div>
        </section>

        {/* Tall pinned assembly stage (lg+): grid sticks in view while the
            arm runs all five pick-carry-place cycles beside it. Below lg the
            grid flows normally and the cycles track the section scroll, so
            each landing still happens as its card passes through view.
            Reduced motion: no tall stage, everything already assembled. */}
        <section id="projects" ref={projectsRef}
          className={`relative z-10 mx-auto max-w-6xl px-5 ${reduced ? '' : 'lg:h-[480vh]'}`}>
          <div className={reduced
            ? 'py-28'
            : 'py-28 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:pb-6 lg:pt-24'}>
            <h2 className="text-4xl font-black lg:text-3xl">Projects <span className="text-grad-crystal">assembled</span></h2>
            <p className="mt-2 opacity-70 lg:mt-1">Keep scrolling — the arm picks each card from its rack and places it in the grid. Click any card for its story.</p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:mt-4 lg:w-[62%] lg:gap-3">
              {projects.map((p, i) => <ProjectCard key={p.name} project={p} index={i} reduced={reduced} progress={progress} slotScreen={slotScreen} direct={direct && !reduced} onOpen={openProject} />)}
            </div>
          </div>
        </section>
      </div>

      <section id="skills" className="relative z-10 mx-auto max-w-6xl px-5 py-28 text-center">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[3rem] bg-gradient-to-br from-[#9bf8f4]/50 via-white/30 to-[#667eea]/30 opacity-100 blur-2xl transition-opacity duration-500 dark:opacity-0" />
        <h2 className="text-4xl font-black"><span className="text-grad-everlasting">Skills</span></h2>
        <div className="mt-8"><TabPill tabs={Object.keys(skills)} active={skillTab} setActive={setSkillTab} reduced={reduced} /></div>
        <AnimatePresence mode="wait">
          <motion.div key={skillTab} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? {} : { opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }} className="mx-auto mt-10 flex max-w-2xl flex-wrap justify-center gap-3">
            {skills[skillTab].map(s => <span key={s} className="glass rounded-full px-5 py-2.5 font-medium">{s}</span>)}
          </motion.div>
        </AnimatePresence>
      </section>

      <section id="contact" className="relative z-10 mx-auto max-w-3xl px-5 py-28">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[3rem] bg-gradient-to-tr from-[#764ba2]/25 via-white/30 to-[#60efff]/40 opacity-100 blur-2xl transition-opacity duration-500 dark:opacity-0" />
        <h2 className="text-center text-4xl font-black">Let's build <span className="text-grad-digital">something</span></h2>
        <p className="mt-3 text-center opacity-75">
          <a className="text-accent-cyan hover:underline" href="mailto:jayrana.work.email@gmail.com">jayrana.work.email@gmail.com</a>
          {' · '}
          <a className="text-accent-violet hover:underline" href="https://www.linkedin.com/in/jay-rana-77232832a/" target="_blank" rel="noreferrer">LinkedIn</a>
          {' · '}
          <a className="hover:underline" href="https://github.com/Jay-Rana-094" target="_blank" rel="noreferrer">GitHub</a>
        </p>
        <form className="glass mt-10 space-y-4 rounded-3xl p-8" onSubmit={e => e.preventDefault()}>
          <div className="grid gap-4 sm:grid-cols-2">
            <input name="name" required placeholder="Your name" className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-accent-cyan" />
            <input name="email" type="email" required placeholder="Your email" className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-accent-cyan" />
          </div>
          <textarea name="message" required rows={4} placeholder="Your message" className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-accent-cyan" />
          <ProgressButton reduced={reduced} />
        </form>
      </section>

      <footer className="relative z-10 border-t border-slate-900/10 dark:border-white/10 px-5 py-10 text-center text-sm">
        <SocialRow centered />
        <p className="mt-6 opacity-60">Built by Jay Rana · React Three Fiber robot arm, assembled on scroll</p>
      </footer>

      <AnimatePresence>
        {openIndex >= 0 && (
          <ProjectDetail key="project-detail"
            project={projects[openIndex]}
            next={projects[(openIndex + 1) % projects.length]}
            reduced={reduced}
            onClose={closeProject}
            onNext={nextProject} />
        )}
      </AnimatePresence>
    </div>
  )
}
