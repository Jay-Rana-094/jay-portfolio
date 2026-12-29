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
        ? 'grad-digital text-white shadow-lg shadow-[#0061ff]/30'
        : 'glass'}`}>
      <motion.span style={{ x: lx, y: ly }} className="inline-block">{children}</motion.span>
    </motion.a>
  )
}

// Toggle squash: knob stretches as it slides, lands round.
// Sun (light, knob left) / moon (dark, knob right) icons sit on the
// track ends and inside the knob, so the mode reads at a glance in
// both themes. Knob icon is deep navy on the Malibu gradient —
// high contrast regardless of theme; track icons use fixed accent
// colours that read on dark glass and light glass alike.
function SunIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
      <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19" />
    </svg>
  )
}
function MoonIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.6 14.2A8.8 8.8 0 0 1 9.8 3.4a.7.7 0 0 0-.9-.9 10.5 10.5 0 1 0 12.6 12.6.7.7 0 0 0-.9-.9Z" />
    </svg>
  )
}
export function SquashToggle({ dark, onToggle, reduced }) {
  return (
    <button onClick={onToggle} aria-label="Toggle theme" aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="glass relative h-8 w-14 shrink-0 rounded-full p-1">
      <SunIcon className="absolute left-[7px] top-1/2 h-4 w-4 -translate-y-1/2 text-amber-500 dark:text-amber-300" />
      <MoonIcon className="absolute right-[7px] top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-600 dark:text-indigo-300" />
      <motion.span layout
        animate={{ x: dark ? 24 : 0, scaleX: reduced ? 1 : [1, 1.5, 0.85, 1], scaleY: reduced ? 1 : [1, 0.75, 1.1, 1] }}
        transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
        className="grad-malibu relative z-10 flex h-6 w-6 items-center justify-center rounded-full shadow-md shadow-[#4facfe]/40">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={dark ? 'moon' : 'sun'}
            initial={{ opacity: 0, rotate: reduced ? 0 : -60, scale: reduced ? 1 : 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: reduced ? 0 : 60, scale: reduced ? 1 : 0.5 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }}
            className="flex text-[#06283d]">
            {dark ? <MoonIcon className="h-3.5 w-3.5" /> : <SunIcon className="h-4 w-4" />}
          </motion.span>
        </AnimatePresence>
      </motion.span>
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
            <motion.span layoutId="skill-pill" className="grad-everlasting absolute inset-0 rounded-full"
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 26 }} />
          )}
          <span className="relative z-10">{tab}</span>
        </button>
      ))}
    </div>
  )
}

// Contact form: submit button becomes progress bar while the message
// posts to Web3Forms; "Sent ✓" only on a real success response. 10s
// abort so a hung request can't spin forever; button disabled while
// sending (plus a ref guard — state alone is stale on fast double-click).
const WEB3FORMS_ACCESS_KEY = '5d1f2598-26c2-44ca-a948-faf2372403e6' // public by design
export function ContactForm({ reduced }) {
  const [state, setState] = useState('idle') // idle | sending | sent | error
  const [pct, setPct] = useState(0)
  const [fallback, setFallback] = useState('')
  const sendingRef = useRef(false)
  const submit = async (e) => {
    e.preventDefault()
    if (sendingRef.current || state === 'sent') return
    const form = e.currentTarget
    const data = new FormData(form)
    const name = (data.get('name') || '').toString().trim()
    const email = (data.get('email') || '').toString().trim()
    const message = (data.get('message') || '').toString().trim()
    if (!name || !email || !message) return
    setFallback(`mailto:jayrana.work.email@gmail.com?subject=${encodeURIComponent(`Portfolio contact from ${name}`)}&body=${encodeURIComponent(`${message}\n\n— ${name} (${email})`)}`)
    sendingRef.current = true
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
        signal: AbortSignal.timeout(10000),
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
    } finally {
      sendingRef.current = false
    }
  }
  const inputCls = 'w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-accent-cyan'
  return (
    <form className="glass mt-10 space-y-4 rounded-3xl p-8" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="sr-only">Your name</label>
          <input id="contact-name" name="name" required maxLength={100} autoComplete="name" placeholder="Your name" className={inputCls} />
        </div>
        <div>
          <label htmlFor="contact-email" className="sr-only">Your email</label>
          <input id="contact-email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder="Your email" className={inputCls} />
        </div>
      </div>
      <div>
        <label htmlFor="contact-message" className="sr-only">Your message</label>
        <textarea id="contact-message" name="message" required rows={4} maxLength={5000} placeholder="Your message" className={inputCls} />
      </div>
      {/* Honeypot: humans never see or tick this; bots that do get filtered */}
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <button type="submit" disabled={state === 'sending' || state === 'sent'}
        className="grad-digital relative w-full overflow-hidden rounded-full px-7 py-3 font-semibold text-white shadow-lg shadow-[#0061ff]/25 disabled:cursor-wait sm:w-auto">
        <span className="absolute inset-y-0 left-0 bg-white/30 transition-all" style={{ width: state === 'idle' || state === 'error' ? '0%' : `${pct}%` }} />
        <span className="relative">{state === 'idle' ? 'Send Message' : state === 'sending' ? `Sending… ${Math.floor(pct)}%` : state === 'sent' ? 'Sent ✓' : 'Failed — try again'}</span>
      </button>
      {state === 'error' && (
        <p className="mt-3 text-sm text-red-500">
          Couldn't send just now. Retry, or <a className="underline" href={fallback}>email me directly instead</a>.
        </p>
      )}
    </form>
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
