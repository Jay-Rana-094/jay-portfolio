// Hero details from the approved design visual: availability pill, glass
// stats bar, social row, and scroll indicator. Inline SVG icons only —
// no icon dependency.

export function AvailabilityPill({ reduced }) {
  return (
    <span className="glass inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-sm font-medium shadow-[0_0_18px_rgba(34,211,238,0.25)]">
      <span className="relative flex h-2.5 w-2.5">
        {!reduced && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-cyan opacity-70" />
        )}
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-cyan shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
      </span>
      Available for opportunities
    </span>
  )
}

function GradCapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
      <path d="M12 4 2 9l10 5 10-5-10-5Z" />
      <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
      <path d="M22 9v5" />
    </svg>
  )
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7" aria-hidden>
      <path d="m8 6-6 6 6 6" />
      <path d="m16 6 6 6-6 6" />
    </svg>
  )
}

function AwsMark() {
  return (
    <span className="relative inline-block pb-1.5 text-2xl font-black lowercase leading-none tracking-tight" aria-hidden>
      aws
      <svg viewBox="0 0 40 8" className="absolute -bottom-0.5 left-0 w-full" aria-hidden>
        <path d="M2 1.5c9 4.5 25 4.5 34 .5" fill="none" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
        <path d="m33.5.4 3.4 1.2-2.3 2.7" fill="none" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export function StatsBar() {
  return (
    <div className="glass grid grid-cols-3 divide-x divide-slate-900/10 dark:divide-white/10 rounded-2xl shadow-[0_0_24px_rgba(34,211,238,0.18),inset_0_1px_0_rgba(255,255,255,0.12)]">
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent-cyan/30 bg-accent-cyan/10 text-accent-cyan shadow-[0_0_14px_rgba(34,211,238,0.35)] sm:flex">
          <GradCapIcon />
        </span>
        <p className="leading-tight">
          <span className="text-2xl font-black sm:text-3xl">8.75</span>{' '}
          <span className="text-sm font-medium opacity-70">CGPA</span>
        </p>
      </div>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className="hidden shrink-0 text-accent-violet sm:block">
          <CodeIcon />
        </span>
        <p className="leading-tight">
          <span className="text-2xl font-black sm:text-3xl">5+</span>
          <span className="block text-sm font-medium opacity-70">projects shipped</span>
        </p>
      </div>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <AwsMark />
        <p className="text-sm font-medium leading-tight opacity-85">
          Deployed
          <span className="block">on AWS</span>
        </p>
      </div>
    </div>
  )
}

const SOCIALS = [
  {
    label: 'GitHub',
    href: 'https://github.com/Jay-Rana-094',
    external: true,
    viewBox: '0 0 19 19',
    path: 'M9.356 1.85C5.05 1.85 1.57 5.356 1.57 9.694a7.84 7.84 0 0 0 5.324 7.44c.387.079.528-.168.528-.376 0-.182-.013-.805-.013-1.454-2.165.467-2.616-.935-2.616-.935-.349-.91-.864-1.143-.864-1.143-.71-.48.051-.48.051-.48.787.051 1.2.805 1.2.805.695 1.194 1.817.857 2.268.649.064-.507.27-.857.49-1.052-1.728-.182-3.545-.857-3.545-3.87 0-.857.31-1.558.8-2.104-.078-.195-.349-1 .077-2.078 0 0 .657-.208 2.14.805a7.5 7.5 0 0 1 1.946-.26c.657 0 1.328.092 1.946.26 1.483-1.013 2.14-.805 2.14-.805.426 1.078.155 1.883.078 2.078.502.546.799 1.247.799 2.104 0 3.013-1.818 3.675-3.558 3.87.284.247.528.714.528 1.454 0 1.052-.012 1.896-.012 2.156 0 .208.142.455.528.377a7.84 7.84 0 0 0 5.324-7.441c.013-4.338-3.48-7.844-7.773-7.844',
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/jay-rana-77232832a/',
    external: true,
    path: 'M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.72v20.55C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.72C24 .77 23.2 0 22.22 0Z',
  },
  {
    label: 'X',
    // TODO: replace with Jay's X handle when known.
    href: 'https://x.com/JayRana7181',
    external: true,
    path: 'M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z',
  },
  {
    label: 'Email',
    href: 'mailto:jayrana.work.email@gmail.com',
    external: false,
    path: 'M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5Zm2.3.3L12 11l7.7-5.7H4.3ZM20 7.2l-8 5.9-8-5.9V19h16V7.2Z',
  },
]

export function SocialRow({ centered = false }) {
  return (
    <div className={`flex flex-wrap items-center gap-4 ${centered ? 'justify-center' : ''}`}>
      <div className="flex items-center gap-3">
        {SOCIALS.map(s => (
          <a
            key={s.label}
            href={s.href}
            aria-label={s.label}
            title={s.label}
            {...(s.external ? { target: '_blank', rel: 'noreferrer' } : {})}
            className="glass flex h-11 w-11 items-center justify-center rounded-full transition hover:-translate-y-0.5 hover:border-accent-cyan/50 hover:text-accent-cyan hover:shadow-[0_0_16px_rgba(34,211,238,0.35)]"
          >
            <svg viewBox={s.viewBox || '0 0 24 24'} fill="currentColor" fillRule="evenodd" clipRule="evenodd" className="h-5 w-5" aria-hidden>
              <path d={s.path} />
            </svg>
          </a>
        ))}
      </div>
      <span aria-hidden className="hidden h-10 w-px bg-slate-900/15 dark:bg-white/15 sm:block" />
      <p className="text-left leading-snug">
        <span className="flex items-center gap-1.5 font-semibold">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-accent-cyan" aria-hidden>
            <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
            <circle cx="12" cy="10" r="2.6" />
          </svg>
          Based in India
        </span>
        <span className="block pl-[22px] text-sm opacity-70">Open to remote</span>
      </p>
    </div>
  )
}

export function ScrollIndicator({ reduced }) {
  return (
    <a
      href="#about"
      aria-label="Scroll down"
      className="group absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2"
    >
      <span className="flex h-10 w-6 items-start justify-center rounded-full border-2 border-slate-900/30 dark:border-white/35 pt-1.5 transition group-hover:border-accent-cyan/70">
        <span className={`h-2 w-1 rounded-full bg-accent-cyan shadow-[0_0_8px_rgba(34,211,238,0.9)] ${reduced ? '' : 'scroll-dot'}`} />
      </span>
      <span aria-hidden className="h-8 w-px bg-gradient-to-b from-accent-cyan/70 to-transparent" />
    </a>
  )
}
