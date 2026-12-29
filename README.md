# Jay Rana — 3D Portfolio

Robot-arm portfolio: a procedural white/graphite robot arm with Digital Sky blue accents
(React Three Fiber primitives, no GLTF) picks glass project cards from a queue rack and
places them into the DOM grid as you scroll (GSAP ScrollTrigger scrub). Clicking a landed
card opens its detail overlay (#project/<slug>). Live: https://jay-portfolio.amplify.app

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
button-to-progress (contact submit via Web3Forms) · origin-aware mobile menu ·
velocity tilt (cards) · toggle squash (dark/light).

## Notes
- Deployed on AWS Amplify (auto-deploys on push to main).
- Three.js scene is lazy-loaded; hero paints before the 3D chunk.
- Choreography is hard-coded for exactly five projects (see src/data.js assert).
- `npm test` — placement/choreography math tests.
