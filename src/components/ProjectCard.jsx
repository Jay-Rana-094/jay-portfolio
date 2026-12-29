import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useScroll, useVelocity, useSpring, useTransform } from 'framer-motion'
import { landedAmount, clamp01, smoothstep } from '../placement'

// DOM card synced to the robot arm: skeleton while its 3D card is in the
// rack / being carried. Direct mode (lg+): the arm places the 3D card
// into this slot itself — the slot glass clears so the card is seen
// landing inside it, then content fades in as the 3D card fades out.
// Fallback (<lg): a ghost flies from the 3D card into the slot.
// Scrolling up reverses it back to skeleton either way.
// All scrubbed from the shared scroll-progress ref in one rAF loop,
// transform/opacity only, styles written directly (no re-renders).
// Velocity tilt: card tilts with scroll speed, settles when still.
export default function ProjectCard({ project, index, reduced, progress, slotScreen, direct, onOpen }) {
  const ref = useRef(null)
  const innerRef = useRef(null)
  const skeletonRef = useRef(null)
  const ghostRef = useRef(null)
  const landedRef = useRef(reduced) // card clickable only once placed

  const { scrollY } = useScroll()
  const vel = useVelocity(scrollY)
  const smoothVel = useSpring(vel, { stiffness: 120, damping: 30 })
  const tilt = useTransform(smoothVel, [-1200, 0, 1200], [-4, 0, 4])

  useEffect(() => {
    if (reduced) return
    let raf
    let lastT = -1
    let lastInert = true
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const card = ref.current, inner = innerRef.current
      const skeleton = skeletonRef.current, ghost = ghostRef.current
      if (!card || !inner || !skeleton) return
      const t = landedAmount(index, progress.current)
      landedRef.current = t > 0.9
      const shouldInert = direct ? t <= 0.9 : t <= 0.85
      if (shouldInert !== lastInert) {
        lastInert = shouldInert
        inner.inert = shouldInert
        if (shouldInert) inner.setAttribute('aria-hidden', 'true')
        else inner.removeAttribute('aria-hidden')
      }
      if (Math.abs(t - lastT) < 0.0005 && t !== 0 && t !== 1) return
      if (t === lastT) return
      lastT = t

      if (direct) {
        // arm places the 3D card into this slot: clear the glass so it is
        // seen landing inside, skeleton out as it approaches, content in
        // only after release (t~0.57) as the 3D card fades
        card.style.transition = 'none'
        const clear = clamp01(t / 0.35) * (1 - clamp01((t - 0.9) / 0.1))
        card.style.backgroundColor = clear > 0.02 ? 'transparent' : ''
        card.style.backdropFilter = clear > 0.02 ? 'none' : ''
        card.style.webkitBackdropFilter = clear > 0.02 ? 'none' : ''
        card.style.borderColor = clear > 0.02 ? `${project.color}88` : ''
        skeleton.style.opacity = String(1 - clamp01(t / 0.45))
        const ct = clamp01((t - 0.57) / 0.43)
        const ce = smoothstep(ct)
        inner.style.opacity = String(ce)
        inner.style.transform = `translateY(${(1 - ce) * 10}px) scale(${0.98 + 0.02 * ce})`
        inner.style.pointerEvents = t > 0.9 ? 'auto' : 'none'
      } else {
        // content lands from the arm side (right) with a slight overshoot
        const back = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) // easeOutBack-ish
        const e = t >= 1 ? 1 : Math.max(0, back)
        inner.style.opacity = String(clamp01(t * 1.6))
        inner.style.transform =
          `perspective(900px) translateX(${(1 - e) * 130}px) translateY(${(1 - e) * -26}px)` +
          ` rotateY(${(1 - e) * -16}deg) scale(${0.9 + 0.1 * e})`
        inner.style.pointerEvents = t > 0.85 ? 'auto' : 'none'
        skeleton.style.opacity = String(1 - clamp01(t * 1.8))
      }

      // accent glow flash as it lands
      const glow = t > 0.7 && t < 1 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) : 0
      card.style.boxShadow = glow > 0.01
        ? `0 0 ${34 * glow}px ${project.color}66, inset 0 0 0 1px ${project.color}${Math.round(glow * 160).toString(16).padStart(2, '0')}`
        : ''

      // fallback only: ghost flies from the 3D card into this slot
      if (ghost && !direct) {
        const from = slotScreen?.current?.[index]
        if (t > 0.02 && t < 0.98 && from) {
          const rect = card.getBoundingClientRect()
          const gx = from.x + (rect.left + rect.width / 2 - from.x) * t
          const gy = from.y + (rect.top + rect.height / 2 - from.y) * t
            - Math.sin(t * Math.PI) * 46 // arc
          const scale = 0.55 + (rect.width / 230 - 0.55) * t
          ghost.style.opacity = String(Math.sin(clamp01(t) * Math.PI) * 0.95)
          ghost.style.transform =
            `translate(-50%, -50%) translate(${gx}px, ${gy}px) rotate(${(1 - t) * -7}deg) scale(${scale})`
        } else {
          ghost.style.opacity = '0'
        }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, reduced, progress, slotScreen, project.color, direct])

  return (
    <>
      <motion.article ref={ref} data-project-card={index} style={reduced ? {} : { rotateX: tilt, transformPerspective: 900 }}
        onClick={() => { if (landedRef.current) onOpen?.(project.slug) }}
        className="glass group relative cursor-pointer overflow-hidden rounded-3xl p-6 lg:p-4 xl:p-5">
        <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(135deg, ${project.gradient[0]}, ${project.gradient[1]})` }} />
        {!reduced && (
          <div ref={skeletonRef} aria-hidden className="pointer-events-none absolute inset-0 space-y-3 p-6 lg:p-4 xl:p-5">
            <div className="skeleton h-6 w-2/3 rounded-lg" />
            <div className="skeleton h-4 w-1/3 rounded-lg" />
            <div className="skeleton h-16 w-full rounded-lg" />
            <div className="flex gap-2">{[1, 2, 3].map(i => <div key={i} className="skeleton h-6 w-16 rounded-full" />)}</div>
            <p className="pt-2 text-xs font-medium uppercase tracking-widest opacity-50">Waiting for the arm…</p>
          </div>
        )}
        <div ref={innerRef} inert={!reduced} aria-hidden={!reduced || undefined} style={reduced ? {} : { opacity: 0, willChange: 'transform, opacity' }}>
          <h3 className="text-2xl font-bold lg:text-lg xl:text-xl">{project.name}</h3>
          <p className="project-tag mt-1 text-sm font-medium" style={{ color: project.color }}>{project.tag}</p>
          <p className="mt-3 leading-relaxed opacity-80 lg:mt-1.5 lg:text-[13px] lg:leading-snug xl:text-sm">{project.desc}</p>
          <div className="mt-4 flex flex-wrap gap-2 lg:mt-2.5 lg:gap-1.5">
            {project.stack.map(s => <span key={s} className="rounded-full border border-slate-900/15 dark:border-white/15 px-3 py-1 text-xs lg:px-2.5 lg:py-0.5 lg:text-[11px]">{s}</span>)}
          </div>
          <div className="mt-5 flex gap-4 text-sm font-semibold lg:mt-2.5">
            {project.live && <a className="text-accent-cyan hover:underline" href={project.live} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>Live ↗</a>}
            {project.github && <a className="text-accent-violet hover:underline" href={project.github} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>GitHub ↗</a>}
            <button type="button" className="project-tag ml-auto hover:underline" style={{ color: project.color }}
              onClick={e => { e.stopPropagation(); onOpen?.(project.slug) }}
              aria-label={`Open ${project.name} details`}>Details →</button>
          </div>
        </div>
      </motion.article>
      {!reduced && !direct && createPortal(
        <div ref={ghostRef} aria-hidden
          className="pointer-events-none fixed left-0 top-0 z-30 w-[230px] overflow-hidden rounded-2xl border border-white/25 bg-[#0a101d]/90 p-4 opacity-0 shadow-2xl backdrop-blur-md"
          style={{ willChange: 'transform, opacity' }}>
          <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(135deg, ${project.gradient[0]}, ${project.gradient[1]})` }} />
          <p className="text-lg font-bold text-white">{project.name}</p>
          <p className="mt-0.5 text-xs font-medium" style={{ color: project.color }}>{project.tag}</p>
        </div>,
        document.body,
      )}
    </>
  )
}
