import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

// Full detail view for one project, opened as an overlay over the page so
// scroll position and the robot-arm choreography underneath are preserved
// exactly. Hash-routed from App (#project/<slug>); Esc, the close button
// and browser-back all close it. Scrollable on mobile, close reachable.
const STATUS_DOT = { Live: '#22c55e', Built: '#4facfe', 'In progress': '#f59e0b' }

export default function ProjectDetail({ project, next, reduced, onClose, onNext }) {
  const scrollRef = useRef(null)
  const closeRef = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
    closeRef.current?.focus({ preventScroll: true })
  }, [project.slug])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const grad = `linear-gradient(135deg, ${project.gradient[0]}, ${project.gradient[1]})`

  return (
    <motion.div
      ref={scrollRef}
      role="dialog" aria-modal="true" aria-label={`${project.name} — project details`}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-950/70 backdrop-blur-md"
      initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduced ? {} : { opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      <div className="mx-auto flex min-h-full max-w-3xl items-start px-4 py-6 sm:py-10">
        <motion.article
          className="relative w-full overflow-hidden rounded-3xl border border-slate-900/10 bg-[#f2f6fc] shadow-2xl dark:border-white/10 dark:bg-navy-900"
          initial={reduced ? false : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? {} : { opacity: 0, y: 16 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          onClick={e => e.stopPropagation()}
        >
          {/* gradient header (no fake screenshots) */}
          <div className="relative px-6 pb-6 pt-10 sm:px-10" style={{ background: `linear-gradient(135deg, ${project.gradient[0]}33, ${project.gradient[1]}1a)` }}>
            <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: grad }} />
            <button ref={closeRef} onClick={onClose} aria-label="Close project details"
              className="glass absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none hover:opacity-80">
              ✕
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{project.name}</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 px-3 py-1 text-xs font-semibold dark:border-white/20">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[project.status] }} />
                {project.status}
              </span>
            </div>
            <p className="project-tag mt-2 font-medium" style={{ color: project.color }}>{project.tag}</p>
            {(project.live || project.github) && (
              <div className="mt-5 flex flex-wrap gap-3">
                {project.live && (
                  <a href={project.live} target="_blank" rel="noreferrer"
                    className="rounded-full px-5 py-2 text-sm font-semibold text-white shadow hover:opacity-90" style={{ background: grad }}>
                    Live ↗
                  </a>
                )}
                {project.github && (
                  <a href={project.github} target="_blank" rel="noreferrer"
                    className="rounded-full border border-slate-900/20 px-5 py-2 text-sm font-semibold hover:bg-slate-900/5 dark:border-white/25 dark:hover:bg-white/10">
                    GitHub ↗
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="space-y-7 px-6 py-7 sm:px-10">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">The problem</h3>
              <p className="mt-2 leading-relaxed opacity-90">{project.problem}</p>
            </section>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">What I built</h3>
              <ul className="mt-2 space-y-2">
                {project.built.map(b => (
                  <li key={b} className="flex gap-2.5 leading-relaxed opacity-90">
                    <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: project.color }} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">Hard part / decision</h3>
              <p className="mt-2 leading-relaxed opacity-90">{project.hardPart}</p>
            </section>

            {project.roadmap && (
              <section className="rounded-2xl border border-dashed border-slate-900/20 p-4 dark:border-white/20">
                <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">Roadmap</h3>
                <p className="mt-2 leading-relaxed opacity-90">{project.roadmap}</p>
              </section>
            )}

            <section>
              <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">Stack</h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(project.detailStack || project.stack).map(s => (
                  <span key={s} className="rounded-full border border-slate-900/15 px-3 py-1 text-xs dark:border-white/15">{s}</span>
                ))}
              </div>
            </section>
          </div>

          <button onClick={() => onNext(next.slug)}
            className="flex w-full items-center justify-between border-t border-slate-900/10 px-6 py-5 text-left font-semibold transition-colors hover:bg-slate-900/5 dark:border-white/10 dark:hover:bg-white/5 sm:px-10">
            <span>Next project — {next.name}</span>
            <span aria-hidden style={{ color: next.color }}>→</span>
          </button>
        </motion.article>
      </div>
    </motion.div>
  )
}
