# Jay Rana — 3D Portfolio

Robot-arm portfolio: a procedural white/orange industrial robot arm (React Three Fiber
primitives, no GLTF) assembles glass project cards as you scroll (GSAP ScrollTrigger scrub).

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
npm run preview    # preview the production build
```
On Windows PowerShell use `;` instead of `&&` between commands.

## Stack
React + Vite · Three.js via @react-three/fiber + @react-three/drei · GSAP + ScrollTrigger ·
Framer Motion · Tailwind CSS

## Micro-transitions included
Magnetic hero buttons · tab pill glide (skills) · skeleton handoff (project cards) ·
button-to-progress (contact submit, opens mailto) · origin-aware mobile menu ·
velocity tilt (cards) · toggle squash (dark/light).

## TODO
- [ ] Point "Download Resume" to a hosted resume PDF (currently links to LinkedIn).
- [ ] Deploy (AWS Amplify Gen 3 $0 Basic was the candidate) — not deployed yet.
- [ ] Optional: project screenshots on cards; code-split Three.js chunk (~480 kB gzip).
