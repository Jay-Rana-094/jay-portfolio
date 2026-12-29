export const projects = [
  { name:'InterviewAce AI', icon:'🎤', category:'AI • MEMORY', slug:'interviewace-ai', status:'Live', tag:'AI mock interviews with memory', desc:'AI mock interviews with a per-user memory layer and own-NLP resume scoring — explainable, point by point, deployed live on AWS EC2.', stack:['React','Node.js','MongoDB','AWS','Own NLP'], live:'https://interviewace-ai.duckdns.org', github:'https://github.com/Jay-Rana-094/InterviewAce-AI', color:'#2f8cff', gradient:['#0061FF','#60EFFF'],
    problem:'Mock-interview tools forget you between sessions, and resume scores are black boxes — a number with no explanation you can act on.',
    built:[
      'AI mock interviews deployed live on AWS EC2',
      'Own-NLP resume analyzer (TF-IDF, Naive Bayes, LSA) — no API for core scoring, explainable point by point, AI only as fallback',
      'Per-user memory layer (critic / booster / utilizer) that remembers weak topics and injects them into the next session',
      'Job-description matching against the resume',
    ],
    hardPart:'Scoring resumes without an LLM. I built classical NLP from scratch, trained it, and shipped the retraining scripts in the repo — so every point of the score can be explained, instead of trusting a black-box API.',
  },
  { name:'AURA', icon:'🎙', category:'VOICE AI', slug:'aura', status:'Built', tag:'Windows voice assistant', desc:'A Windows PC voice assistant with Hinglish mode, automatic Groq conversational fallback, and Spotify control — commands always win.', stack:['Python','Groq','Speech','Windows'], github:'https://github.com/Jay-Rana-094/AURA-AI', color:'#7a6fd0', gradient:['#667EEA','#764BA2'],
    problem:'Desktop assistants don\'t understand how people here actually speak — Hinglish commands get misheard or ignored.',
    built:[
      'Windows voice assistant, built and confirmed on my own PC through Phase 10.1',
      'Hinglish mode, so mixed Hindi-English commands work as spoken',
      'Commands always win — Groq conversational fallback only runs when no command matches',
      'Spotify control via a one-click browser fallback (the Free-account API limit, handled honestly instead of stopping at the 403)',
    ],
    hardPart:'Keeping command reliability above conversational cleverness. A voice assistant that chats well but misses "open Spotify" is a toy, so exact commands take priority and the LLM only fills the gaps.',
  },
  { name:'Nexture', icon:'🛍', category:'E-COMMERCE', slug:'nexture', status:'In progress', tag:'Gaming accessories e-commerce', desc:'E-commerce storefront for gaming accessories — product catalog and cart built for speed, payment gateway in progress.', stack:['React','Node.js','MongoDB'], color:'#1fb6e8', gradient:['#4FACFE','#00F2FE'],
    problem:'A gaming-accessories storefront built for speed — fast catalog, fast cart, no bloat.',
    built:[
      'Product catalog and cart in React / Node.js / MongoDB',
      'Storefront built for speed',
    ],
    hardPart:'Honest status: payment gateway integration is the remaining piece before deploy. It is labelled "In progress" because checkout is not finished yet — no claiming a completed flow that isn\'t there.',
  },
  { name:'SentinelAI', icon:'🛡', category:'AI SECURITY', slug:'sentinelai', status:'Built', tag:'AI security tooling', desc:'Face recognition and behaviour analysis with SMTP/Twilio alerts, built with a protected collaboration workflow.', stack:['AI','Security','GitHub'], detailStack:['Face Recognition','Behaviour Analysis','SMTP','Twilio','GitHub'], github:'https://github.com/Jay-Rana-094/SentinelAI', color:'#6f7bf7', gradient:['#9BF8F4','#6F7BF7'],
    problem:'Camera security that alerts on who and what it sees — locally, without sending footage to someone else\'s cloud.',
    built:[
      'Face recognition and behaviour analysis on camera',
      'SMTP / Twilio alerts when something is detected',
      'Protected collaboration workflow — branch-protected main, code-owner review before merge',
    ],
    hardPart:'Building detection that is useful without being noisy, and keeping the codebase safe to collaborate on — every change lands through review, so the security tool itself has a guarded supply chain.',
    roadmap:'Planned (not done yet): a Mirage local vision model for object labels, masks and OCR text shown below objects on camera — testing next, with the existing face recognition staying alongside.',
  },
  { name:'AirSketch', icon:'✋', category:'COMPUTER VISION', slug:'airsketch', status:'Built', tag:'Hand-gesture presentation control', desc:'Control presentation slides with hand gestures — real-time hand tracking with Python and OpenCV, no clicker needed.', stack:['Python','OpenCV','Hand Tracking'], color:'#8a6bc0', gradient:['#764BA2','#667EEA'],
    problem:'Presenting without a clicker — walking back to the laptop for every slide breaks the flow.',
    built:[
      'Hand-gesture slide control, no clicker needed',
      'Real-time hand tracking with Python and OpenCV',
    ],
    hardPart:'Reading intent from a camera feed in real time: the tracking has to be steady enough that a gesture means "next slide" exactly when you mean it, not whenever your hand moves.',
  },
]
export const skills = {
  Frontend:['React','JavaScript','Tailwind CSS','Three.js / R3F','GSAP','Framer Motion'],
  Backend:['Node.js','Express','MongoDB','REST APIs','Python'],
  AI:['Own NLP (TF-IDF, Naive Bayes, LSA)','Groq / LLM APIs','OpenCV','Prompt Engineering'],
  Cloud:['AWS EC2','Nginx','PM2','DuckDNS / HTTPS','GitHub Actions'],
}

// The arm choreography is hard-coded for exactly five projects
// (RobotArm CARD_POSES / SLOT_TIP / card refs, placement WINDOWS).
// Adding a sixth without extending those breaks placement silently,
// so fail loudly here instead — extend the choreography first.
if (projects.length !== 5) {
  throw new Error(`projects must contain exactly 5 entries for the arm choreography, got ${projects.length}`)
}
