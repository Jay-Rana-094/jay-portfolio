// Per-card placement windows in assembly progress (0..1), mirroring the
// RobotArm choreography in components/RobotArm.jsx. Progress is driven
// ONLY by the pinned Projects section scroll (App.jsx): 0 through hero +
// about, 0->1 across the tall Projects stage, so every window below
// plays out while the DOM grid is on screen.
//   InterviewAce: held through hero/about, settles into slot 0.145 -> 0.19
//   Rack cards:   WINDOWS[i], release at w0 + 0.91*len, placed at w1
// DOM landing window starts as the arm lowers the card into its DOM
// slot (direct placement, lg+) and completes exactly when placed;
// content fades in after release as the 3D card fades out.
export const WINDOWS = [null, [0.19, 0.375], [0.375, 0.56], [0.56, 0.745], [0.745, 0.93]]

export const PLACEMENT = WINDOWS.map((w, i) => {
  if (i === 0) return { start: 0.1, release: 0.145, placed: 0.19 }
  const [w0, w1] = w
  const len = w1 - w0
  return { start: w0 + 0.8 * len, release: w0 + 0.91 * len, placed: w1 }
})

export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const smoothstep = (x) => { x = clamp01(x); return x * x * (3 - 2 * x) }
// 0 = still in rack/being carried (skeleton), 1 = placed by the arm
export const landedAmount = (index, p) => {
  const { start, placed } = PLACEMENT[index]
  return smoothstep((p - start) / (placed - start))
}
