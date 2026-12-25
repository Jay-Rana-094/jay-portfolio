import { useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'framer-motion'

// Magnetic button: leans toward cursor, label leans further.
export function MagneticButton({ children, href, primary, reduced, download }) {
  const ref = useRef(null)
  const x = useMotionValue(0), y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 180, damping: 14 }), sy = useSpring(y, { stiffness: 180, damping: 14 })
  const lx = useTransform(sx, v => v * 1.6), ly = useTransform(sy, v => v * 1.6)
  const onMove = (e) => {
    if (reduced || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    x.set((e.clientX - r.left - r.width / 2) * 0.35)
    y.set((e.clientY - r.top - r.height / 2) * 0.35)
  }
  const reset = () => { x.set(0); y.set(0) }
  return (
    <motion.a ref={ref} href={href} download={download} onMouseMove={onMove} onMouseLeave={reset}
      style={{ x: sx, y: sy }}
      className={`inline-block rounded-full px-7 py-3 font-semibold transition-shadow ${primary
        ? 'bg-gradient-to-r from-accent-cyan to-accent-violet text-white shadow-lg shadow-accent-cyan/30'
        : 'glass'}`}>
      <motion.span style={{ x: lx, y: ly }} className="inline-block">{children}</motion.span>
    </motion.a>
  )
}

// Toggle squash: knob stretches as it slides, lands round.
export function SquashToggle({ dark, onToggle, reduced }) {
  return (
    <button onClick={onToggle} aria-label="Toggle theme"
      className="glass relative h-8 w-14 rounded-full p-1">
      <motion.span layout
        animate={{ x: dark ? 24 : 0, scaleX: reduced ? 1 : [1, 1.5, 0.85, 1], scaleY: reduced ? 1 : [1, 0.75, 1.1, 1] }}
        transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
        className="block h-6 w-6 rounded-full bg-gradient-to-br from-accent-cyan to-accent-violet" />
    </button>
  )
}

// Tab pill glide: layoutId pill, leading edge stretches via spring.
export function TabPill({ tabs, active, setActive, reduced }) {
  return (
    <div className="glass inline-flex flex-wrap gap-1 rounded-full p-1">
      {tabs.map(tab => (
        <button key={tab} onClick={() => setActive(tab)}
          className={`relative rounded-full px-5 py-2 text-sm font-medium ${active === tab ? 'text-white' : 'opacity-70'}`}>
          {active === tab && (
            <motion.span layoutId="skill-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-accent-cyan to-accent-violet"
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 26 }} />
          )}
          <span className="relative z-10">{tab}</span>
        </button>
      ))}
    </div>
  )
}

// Button to progress: submit button becomes progress bar while the
// message posts to Web3Forms; "Sent ✓" only on a real success response.
const WEB3FORMS_ACCESS_KEY = '5d1f2598-26c2-44ca-a948-faf2372403e6' // public by design
export function ProgressButton({ reduced }) {
  const [state, setState] = useState('idle') // idle | sending | sent | error
  const [pct, setPct] = useState(0)
  const [fallback, setFallback] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (state === 'sending' || state === 'sent') return
    const form = e.target.closest('form')
    if (!form.reportValidity()) return
    const data = new FormData(form)
    const name = (data.get('name') || '').toString().trim()
    const email = (data.get('email') || '').toString().trim()
    const message = (data.get('message') || '').toString().trim()
    if (!name || !email || !message) return
    setFallback(`mailto:jayrana.work.email@gmail.com?subject=${encodeURIComponent(`Portfolio contact from ${name}`)}&body=${encodeURIComponent(`${message}\n\n— ${name} (${email})`)}`)
    setState('sending'); setPct(0)
    let p = 0
    const iv = setInterval(() => {
      p = Math.min(90, p + (reduced ? 90 : 6 + Math.random() * 10))
      setPct(p)
    }, reduced ? 10 : 90)
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          name, email, message,
          subject: `Portfolio contact from ${name}`,
          from_name: 'Jay Portfolio',
          botcheck: data.get('botcheck') ? true : false,
        }),
      })
      const result = await res.json().catch(() => ({}))
      clearInterval(iv)
      if (res.ok && result.success) {
        setPct(100); setState('sent'); form.reset()
        setTimeout(() => { setState('idle'); setPct(0) }, 3000)
      } else {
        setPct(0); setState('error')
      }
    } catch {
      clearInterval(iv); setPct(0); setState('error')
    }
  }
  return (
    <div>
      {/* Honeypot: humans never see or tick this; bots that do get filtered */}
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <button type="submit" onClick={submit}
        className="relative w-full overflow-hidden rounded-full bg-gradient-to-r from-accent-cyan to-accent-violet px-7 py-3 font-semibold text-white sm:w-auto">
        <span className="absolute inset-y-0 left-0 bg-white/30 transition-all" style={{ width: state === 'idle' || state === 'error' ? '0%' : `${pct}%` }} />
        <span className="relative">{state === 'idle' ? 'Send Message' : state === 'sending' ? `Sending… ${Math.floor(pct)}%` : state === 'sent' ? 'Sent ✓' : 'Failed — try again'}</span>
      </button>
      {state === 'error' && (
        <p className="mt-3 text-sm text-red-500">
          Couldn't send just now. Retry, or <a className="underline" href={fallback}>email me directly instead</a>.
        </p>
      )}
    </div>
  )
}

// Origin-aware menu: grows from the button clicked.
export function OriginMenu({ open, links, onClose, reduced }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.nav initial={{ opacity: 0, scale: reduced ? 1 : 0.6, borderRadius: 40 }}
          animate={{ opacity: 1, scale: 1, borderRadius: 20 }}
          exit={{ opacity: 0, scale: reduced ? 1 : 0.7 }}
          transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: 'top right' }}
          className="glass absolute right-4 top-16 z-50 flex w-52 flex-col gap-1 bg-white/90 p-3 dark:bg-navy-900/90">
          {links.map(l => (
            <a key={l.href} href={l.href} onClick={onClose} className="rounded-xl px-4 py-2.5 font-medium hover:bg-slate-900/5 dark:hover:bg-white/10">{l.label}</a>
          ))}
        </motion.nav>
      )}
    </AnimatePresence>
  )
}
