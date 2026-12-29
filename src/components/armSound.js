// Iron Man suit-style servo/hydraulic sound for the robot arm — synthesized,
// no audio files. Character (per Jay's reference, "sounds of Hydraulics /
// Ironman suit"): electric servo whir whose pitch bends up/down as joints
// accelerate/decelerate, pneumatic hiss
// releases, metallic clunks on grip and direction reversals.
// Autoplay-safe: AudioContext is created/resumed only on a user gesture.
// Respects prefers-reduced-motion (caller passes reduced -> never starts).

let ctx = null
let nodes = null
let enabled = true
let reducedMotion = false
let listenersArmed = false
let lastClunkAt = 0
let lastParamAt = 0
let suspendTimer = 0
let prevVel = 0 // normalized 0..1
let peakVel = 0
let dippedAt = 0 // when velocity last fell near zero after moving (reversal watch)

function buildGraph() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  const master = ctx.createGain()
  master.gain.value = 0.5 // modest overall level
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 6
  master.connect(comp).connect(ctx.destination)

  // shared looping white-noise buffer (hiss bed, bursts)
  const len = ctx.sampleRate * 2
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

  // --- hydraulic hiss bed: present but low, swells only at speed ---
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'bandpass'
  noiseFilter.frequency.value = 900
  noiseFilter.Q.value = 0.7
  const noiseGain = ctx.createGain()
  noiseGain.gain.value = 0
  noise.connect(noiseFilter).connect(noiseGain).connect(master)
  noise.start()

  // --- servo whir: sawtooth + detuned saw + octave square, bandpassed ---
  // Pitch glides with velocity (portamento) so accel/decel bends it like a
  // suit servo spinning up/down. Smooth continuous whir, no rhythmic pulsing.
  const servoFilter = ctx.createBiquadFilter()
  servoFilter.type = 'bandpass'
  servoFilter.frequency.value = 700
  servoFilter.Q.value = 1.1
  const servoTone = ctx.createBiquadFilter()
  servoTone.type = 'lowpass'
  servoTone.frequency.value = 3200
  const servoGain = ctx.createGain()
  servoGain.gain.value = 0
  servoFilter.connect(servoTone).connect(servoGain).connect(master)

  const mkOsc = (type, freq, detune, level) => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = freq
    osc.detune.value = detune
    const g = ctx.createGain()
    g.gain.value = level
    osc.connect(g).connect(servoFilter)
    osc.start()
    return osc
  }
  const osc = mkOsc('sawtooth', 300, 0, 0.55)
  const osc2 = mkOsc('sawtooth', 300, 9, 0.4) // slight detune = motor chorus
  const osc3 = mkOsc('square', 600, -4, 0.14) // octave harmonic sheen
  const sub = mkOsc('triangle', 75, 0, 0.3) // low mechanical body

  nodes = {
    master, buffer, noiseFilter, noiseGain,
    servoFilter, servoGain, osc, osc2, osc3, sub,
  }
}

function ensureContext() {
  if (!enabled || reducedMotion || typeof window === 'undefined') return
  if (!ctx) buildGraph()
  if (ctx.state === 'suspended') ctx.resume()
}

// pneumatic release puff (grip open, direction reversal)
function puff(strength = 1) {
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = nodes.buffer
  src.playbackRate.value = 1.2
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.setValueAtTime(3200, t)
  filter.frequency.exponentialRampToValueAtTime(1100, t + 0.22)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.09 * strength, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26)
  src.connect(filter).connect(gain).connect(nodes.master)
  src.start(t, Math.random())
  src.stop(t + 0.3)
}

// metallic clunk: inharmonic partials + noise burst + low thump
function clunk(strength = 1) {
  const now = performance.now()
  if (now - lastClunkAt < 300) return
  lastClunkAt = now
  const t = ctx.currentTime
  const base = 170 + Math.random() * 70
  ;[1, 2.76, 5.4, 8.9].forEach((ratio, i) => {
    const osc = ctx.createOscillator()
    osc.type = i === 0 ? 'triangle' : 'sine'
    osc.frequency.value = base * ratio
    const g = ctx.createGain()
    const peak = (0.14 / (i + 1)) * strength
    g.gain.setValueAtTime(peak, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22 - i * 0.04)
    osc.connect(g).connect(nodes.master)
    osc.start(t)
    osc.stop(t + 0.25)
  })
  const src = ctx.createBufferSource()
  src.buffer = nodes.buffer
  src.playbackRate.value = 0.7
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 900
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.16 * strength, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  src.connect(filter).connect(gain).connect(nodes.master)
  src.start(t, Math.random())
  src.stop(t + 0.12)
  const thump = ctx.createOscillator()
  thump.type = 'sine'
  thump.frequency.setValueAtTime(110, t)
  thump.frequency.exponentialRampToValueAtTime(52, t + 0.13)
  const tg = ctx.createGain()
  tg.gain.setValueAtTime(0.15 * strength, t)
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
  thump.connect(tg).connect(nodes.master)
  thump.start(t)
  thump.stop(t + 0.17)
}

export const armSound = {
  // Call from App with current settings; arms one-time gesture listeners.
  configure({ enabled: en, reduced }) {
    enabled = en
    reducedMotion = reduced
    if (!en && nodes && ctx) {
      const t = ctx.currentTime
      nodes.noiseGain.gain.setTargetAtTime(0, t, 0.05)
      nodes.servoGain.gain.setTargetAtTime(0, t, 0.05)
      clearTimeout(suspendTimer)
      suspendTimer = setTimeout(() => { if (!enabled && ctx) ctx.suspend() }, 200)
    }
    if (en) clearTimeout(suspendTimer)
    if (reduced || listenersArmed || typeof window === 'undefined') return
    listenersArmed = true
    const unlock = () => ensureContext()
    // Only true activation gestures unlock AudioContext; wheel/touchstart
    // scrolls do not, and trying spams the autoplay console warning.
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock)
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return
      if (document.hidden) ctx.suspend()
      else if (enabled && !reducedMotion) ctx.resume()
    })
  },

  // velocity: smoothed joint angular velocity (rad/s, ~0..3)
  update(velocity) {
    if (!ctx || !nodes || !enabled || reducedMotion || ctx.state !== 'running') return
    const t = ctx.currentTime
    const v = Math.min(Math.max(velocity, 0), 3) / 3 // 0..1
    const paramsDue = t - lastParamAt >= 0.05 // ~20 Hz
    if (paramsDue) lastParamAt = t

    // servo pitch: 300..900 Hz, portamento glide so accel/decel bends it.
    // Faster glide while speeding up, slower spin-down when stopping.
    if (paramsDue) {
    const pitch = 300 + Math.pow(v, 0.8) * 600
    const glide = v > prevVel ? 0.045 : 0.11
    nodes.osc.frequency.setTargetAtTime(pitch, t, glide)
    nodes.osc2.frequency.setTargetAtTime(pitch, t, glide)
    nodes.osc3.frequency.setTargetAtTime(pitch * 2, t, glide)
    nodes.sub.frequency.setTargetAtTime(pitch / 4, t, glide)
    nodes.servoFilter.frequency.setTargetAtTime(500 + v * 1500, t, 0.07)
    // audible from slight movement, saturates; silent at rest
    const servoLevel = v < 0.015 ? 0 : 0.02 + Math.pow(v, 0.7) * 0.11
    nodes.servoGain.gain.setTargetAtTime(servoLevel, t, 0.06)
    // hiss bed stays low underneath
    nodes.noiseGain.gain.setTargetAtTime(v * v * 0.035, t, 0.09)
    nodes.noiseFilter.frequency.setTargetAtTime(700 + v * 800, t, 0.09)
    }

    // direction reversal: was moving, velocity dipped to ~0, moving again
    // quickly -> pneumatic puff + soft metallic clunk, like a suit joint
    // unloading and re-engaging the other way.
    peakVel = Math.max(peakVel * 0.995, v)
    if (v < 0.05 && peakVel > 0.3 && !dippedAt) dippedAt = t
    if (dippedAt) {
      if (v > 0.22 && t - dippedAt < 0.45) {
        puff(0.8)
        clunk(0.55)
        dippedAt = 0
        peakVel = v
      } else if (t - dippedAt >= 0.45) {
        dippedAt = 0
        peakVel = v
      }
    }
    prevVel = v
  },

  // gripper events: close -> metallic clunk, open -> pneumatic puff + clunk
  gripEvent(closing) {
    if (!ctx || !nodes || !enabled || reducedMotion || ctx.state !== 'running') return
    if (closing) {
      clunk(1)
    } else {
      puff(1)
      clunk(0.45)
    }
  },
}
