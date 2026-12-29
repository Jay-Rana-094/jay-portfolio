import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, AnimatePresence } from 'framer-motion'
import { armSound } from './components/armSound'
import ProjectCard from './components/ProjectCard'
import ProjectDetail from './components/ProjectDetail'
import ErrorBoundary from './components/ErrorBoundary'
import { MagneticButton, SquashToggle, TabPill, ContactForm, OriginMenu } from './components/Micro'
import { AvailabilityPill, StatsBar, SocialRow, ScrollIndicator } from './components/HeroBits'
import { projects, skills } from './data'
import { useMediaQuery } from './hooks'
import { smoothstep } from './placement'

// Three.js scene in its own chunk: hero DOM paints first, arm streams in
const ArmScene = lazy(() => import('./components/ArmScene'))

gsap.registerPlugin(ScrollTrigger)

const NAV = [
  { label: 'About', href: '#about' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'Contact', href: '#contact' },
]

export default function App() {
  const [dark, setDark] = useState(() => {
    try {
      const stored = localStorage.getItem('theme')
      if (stored) return stored === 'dark'
    } catch { /* private mode etc. — fall through to OS preference */ }
    return typeof window === 'undefined'
      || !window.matchMedia('(prefers-color-scheme: light)').matches
  })
  const [soundOn, setSoundOn] = useState(false)
  const [soundHint, setSoundHint] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [skillTab, setSkillTab] = useState('Frontend')
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const isMobile = useMediaQuery('(max-width: 767px)')
  const progress = useRef(reduced ? 1 : 0)
  const slotScreen = useRef([]) // 3D card screen positions, written by RobotArm
  const rigState = useRef({ x: 1.95, y: -0.25, scale: 0.96 })
  const overlayRef = useRef(null)
  // direct arm-to-DOM-slot placement only on the lg+ pinned stage
  const direct = useMediaQuery('(min-width: 1024px)')
  // hero readability gradient fades out once assembly starts, so the arm
  // placing cards behind the grid isn't dimmed on the left
  useEffect(() => {
    if (!direct || reduced) return
    let raf
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = overlayRef.current
      if (el) {
        el.style.opacity = String(1 - smoothstep(progress.current / 0.04))
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [direct, reduced])
  const stageRef = useRef(null)
  const projectsRef = useRef(null)
  const [stageActive, setStageActive] = useState(true)
  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => setStageActive(entry.isIntersecting),
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* ignore */ }
  }, [dark])
  useEffect(() => { armSound.configure({ enabled: soundOn, reduced }) }, [soundOn, reduced])

  // One-time hint pointing at the sound toggle; fades after a few seconds
  // or as soon as the visitor enables sound.
  useEffect(() => {
    if (!soundHint || reduced) return
    const t = setTimeout(() => setSoundHint(false), 6000)
    return () => clearTimeout(t)
  }, [soundHint, reduced])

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
              <div className="relative">
                <button className="glass flex h-8 w-8 items-center justify-center rounded-full" onClick={() => { setSoundOn(o => !o); setSoundHint(false) }}
                  aria-label={soundOn ? 'Mute arm sound' : 'Unmute arm sound'} aria-pressed={soundOn} title={soundOn ? 'Arm sound on' : 'Arm sound off'}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden>
                    <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
                    {soundOn
                      ? <><path d="M14.5 9.2a4 4 0 0 1 0 5.6" /><path d="M17 6.8a7.4 7.4 0 0 1 0 10.4" /></>
                      : <path d="m15 9.5 5 5m0-5-5 5" />}
                  </svg>
                </button>
                {soundHint && !soundOn && (
                  <div aria-hidden className="pointer-events-none absolute right-0 top-full mt-1 flex flex-col items-end">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mr-1.5 h-5 w-5 animate-bounce text-accent-cyan">
                      <path d="M12 20V6m0 0-5 5m5-5 5 5" />
                    </svg>
                    <span className="glass whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium">Enable for arm sound</span>
                  </div>
                )}
              </div>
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
      <div ref={stageRef} id="top" className="relative">
        <div className="pointer-events-none sticky top-0 h-screen">
          <div ref={overlayRef} aria-hidden className={`absolute inset-0 z-10 ${dark ? 'bg-gradient-to-r from-[#060a13]/80 via-transparent to-transparent' : 'bg-gradient-to-r from-[#f2f6fc]/85 via-[#f2f6fc]/25 to-transparent'} transition-colors duration-500`} />
          <ErrorBoundary fallback={<div aria-hidden className="h-full w-full" style={{ background: 'radial-gradient(40rem 28rem at 72% 45%, rgba(0,97,255,.28), transparent 65%), radial-gradient(34rem 24rem at 88% 70%, rgba(118,75,162,.24), transparent 65%)' }} />}>
            <Suspense fallback={<div aria-hidden className="h-full w-full" style={{ background: 'radial-gradient(40rem 28rem at 72% 45%, rgba(0,97,255,.28), transparent 65%), radial-gradient(34rem 24rem at 88% 70%, rgba(118,75,162,.24), transparent 65%)' }} />}>
              <ArmScene dark={dark} reduced={reduced} isMobile={isMobile} direct={direct}
                progress={progress} slotScreen={slotScreen} rigState={rigState} active={stageActive} />
            </Suspense>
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
        <ContactForm reduced={reduced} />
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
