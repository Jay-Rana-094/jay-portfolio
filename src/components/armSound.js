// Synthesized hydraulic/servo sound for the robot arm — no audio files.
// Filtered noise (hydraulic hiss) + low sine whine (servo) whose volume and
// pitch follow joint angular velocity; gripper close = soft clunk, open = hiss.
// Autoplay-safe: AudioContext is created/resumed only on a user gesture.
// Respects prefers-reduced-motion (caller passes reduced -> never starts).

let ctx = null
let nodes = null
let enabled = true
let reducedMotion = false
let listenersArmed = false
let lastClunkAt = 0

function buildGraph() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  const master = ctx.createGain()
  master.gain.value = 0.5 // modest overall level
  master.connect(ctx.destination)

  // looping white-noise buffer -> bandpass (hydraulic hiss)
  const len = ctx.sampleRate * 2
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'bandpass'
  noiseFilter.frequency.value = 700
  noiseFilter.Q.value = 0.9
  const noiseGain = ctx.createGain()
  noiseGain.gain.value = 0
  noise.connect(noiseFilter).connect(noiseGain).connect(master)
  noise.start()

  // low servo whine: sine + detuned triangle through lowpass
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = 72
  const osc2 = ctx.createOscillator()
  osc2.type = 'triangle'
  osc2.frequency.value = 144
  const oscFilter = ctx.createBiquadFilter()
  oscFilter.type = 'lowpass'
  oscFilter.frequency.value = 420
  const oscGain = ctx.createGain()
  oscGain.gain.value = 0
  osc.connect(oscFilter)
  osc2.connect(oscFilter)
  oscFilter.connect(oscGain).connect(master)
  osc.start()
  osc2.start()

  nodes = { master, noiseFilter, noiseGain, osc, osc2, oscGain, buffer }
}

function ensureContext() {
  if (!enabled || reducedMotion || typeof window === 'undefined') return
  if (!ctx) buildGraph()
  if (ctx.state === 'suspended') ctx.resume()
}

export const armSound = {
  // Call from App with current settings; arms one-time gesture listeners.
  configure({ enabled: en, reduced }) {
    enabled = en
    reducedMotion = reduced
    if (!en && nodes && ctx) {
      const t = ctx.currentTime
      nodes.noiseGain.gain.setTargetAtTime(0, t, 0.05)
      nodes.oscGain.gain.setTargetAtTime(0, t, 0.05)
    }
    if (reduced || listenersArmed || typeof window === 'undefined') return
    listenersArmed = true
    const unlock = () => ensureContext()
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock)
    window.addEventListener('wheel', unlock, { passive: true })
    window.addEventListener('touchstart', unlock, { passive: true })
  },

  // velocity: smoothed joint angular velocity (rad/s, ~0..3)
  update(velocity) {
    if (!ctx || !nodes || !enabled || reducedMotion) return
    const t = ctx.currentTime
    const v = Math.min(Math.max(velocity, 0), 3) / 3 // 0..1
    const tc = 0.09
    nodes.noiseGain.gain.setTargetAtTime(v * v * 0.14, t, tc)
    nodes.noiseFilter.frequency.setTargetAtTime(480 + v * 950, t, tc)
    nodes.oscGain.gain.setTargetAtTime(v * 0.045, t, tc)
    nodes.osc.frequency.setTargetAtTime(64 + v * 58, t, tc)
    nodes.osc2.frequency.setTargetAtTime(128 + v * 121, t, tc)
  },

  // gripper events: close -> clunk, open -> hiss puff
  gripEvent(closing) {
    if (!ctx || !nodes || !enabled || reducedMotion) return
    const now = performance.now()
    if (now - lastClunkAt < 350) return
    lastClunkAt = now
    const t = ctx.currentTime
    // noise burst
    const src = ctx.createBufferSource()
    src.buffer = nodes.buffer
    src.playbackRate.value = closing ? 0.7 : 1.3
    const filter = ctx.createBiquadFilter()
    filter.type = closing ? 'lowpass' : 'highpass'
    filter.frequency.value = closing ? 380 : 2400
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(closing ? 0.22 : 0.07, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + (closing ? 0.16 : 0.28))
    src.connect(filter).connect(gain).connect(nodes.master)
    src.start(t, Math.random())
    src.stop(t + 0.35)
    if (closing) {
      // low thump under the clunk
      const thump = ctx.createOscillator()
      thump.type = 'sine'
      thump.frequency.setValueAtTime(96, t)
      thump.frequency.exponentialRampToValueAtTime(48, t + 0.14)
      const tg = ctx.createGain()
      tg.gain.setValueAtTime(0.16, t)
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
      thump.connect(tg).connect(nodes.master)
      thump.start(t)
      thump.stop(t + 0.18)
    }
  },
}
