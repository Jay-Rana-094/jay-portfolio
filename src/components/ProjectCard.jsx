import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useVelocity, useSpring, useTransform, useInView } from 'framer-motion'

// Skeleton handoff: shimmer reveals content, no hard swap.
// Velocity tilt: card tilts with scroll speed, settles when still.
export default function ProjectCard({ project, index, reduced }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const [revealed, setRevealed] = useState(reduced)
  useEffect(() => {
    if (!inView || reduced) { if (reduced) setRevealed(true); return }
    const t = setTimeout(() => setRevealed(true), 650 + index * 120)
    return () => clearTimeout(t)
  }, [inView, index, reduced])

  const { scrollY } = useScroll()
  const vel = useVelocity(scrollY)
  const smoothVel = useSpring(vel, { stiffness: 120, damping: 30 })
  const tilt = useTransform(smoothVel, [-1200, 0, 1200], [-4, 0, 4])

  return (
    <motion.article ref={ref} style={reduced ? {} : { rotateX: tilt, transformPerspective: 900 }}
      className="glass group relative overflow-hidden rounded-3xl p-6">
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: project.color }} />
      {!revealed ? (
        <div aria-hidden className="space-y-3">
          <div className="skeleton h-6 w-2/3 rounded-lg" />
          <div className="skeleton h-4 w-1/3 rounded-lg" />
          <div className="skeleton h-16 w-full rounded-lg" />
          <div className="flex gap-2">{[1,2,3].map(i => <div key={i} className="skeleton h-6 w-16 rounded-full" />)}</div>
        </div>
      ) : (
        <motion.div initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <h3 className="text-2xl font-bold">{project.name}</h3>
          <p className="project-tag mt-1 text-sm font-medium" style={{ color: project.color }}>{project.tag}</p>
          <p className="mt-3 leading-relaxed opacity-80">{project.desc}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {project.stack.map(s => <span key={s} className="rounded-full border border-slate-900/15 dark:border-white/15 px-3 py-1 text-xs">{s}</span>)}
          </div>
          <div className="mt-5 flex gap-4 text-sm font-semibold">
            {project.live && <a className="text-accent-cyan hover:underline" href={project.live} target="_blank" rel="noreferrer">Live ↗</a>}
            {project.github && <a className="text-accent-violet hover:underline" href={project.github} target="_blank" rel="noreferrer">GitHub ↗</a>}
          </div>
        </motion.div>
      )}
    </motion.article>
  )
}
