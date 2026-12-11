// What the assistant is allowed to know about Yash. Every line comes from this portfolio or from the project's own docs.
// Plain JavaScript with no imports, so the same file runs in the browser and in the serverless function.
// To teach the bot something new, add a chunk here. Anything not written here, it will say it does not know.

export const CONTACT = {
  email: 'yashbhosale8329@gmail.com',
  github: 'https://github.com/Yash77179',
  linkedin: 'https://www.linkedin.com/in/yash-patil-dev',
  leetcode: 'https://leetcode.com/u/yash7717/',
  resume: 'https://cv-f10ffb.tiiny.site/',
}

// id, title, keywords (extra words people use when asking), text (given to the model), brief (the answer when no model is available)
export const CHUNKS = [
  {
    id: 'about',
    title: 'Who Yash is',
    keywords: 'who about introduce yourself name developer student background summary',
    text: 'Yash Kisan Patil is a full-stack developer and a B.Tech Computer Science student at Lovely Professional University (LPU), Punjab, with a CGPA of 8.42. He builds web apps in React and TypeScript, mobile apps in Flutter, and the Node.js and Django services behind them. His own words: full-stack dev blending hard-core logic with killer aesthetics, building digital experiences that are fast, scalable, and stupidly good-looking.',
    brief: 'Yash Patil is a full-stack developer and B.Tech Computer Science student at Lovely Professional University (CGPA 8.42). He builds web apps in React and TypeScript, Flutter mobile apps, and the Node.js and Django back ends behind them.',
  },
  {
    id: 'education',
    title: 'Education',
    keywords: 'education study studying college university school degree cgpa marks percentage grades 10th 12th btech lpu',
    text: 'Education: Secondary school (10th) at Meers MIT High School, Maharashtra, finished with 91 percent (2020). Higher secondary (Science) at Jai Tuljabavani Science and Arts College, Maharashtra, finished with 80 percent (2022). B.Tech in Computer Science at Lovely Professional University, Punjab, started in 2023, current CGPA 8.42.',
    brief: 'Education: 10th at Meers MIT High School with 91 percent, 12th (Science) at Jai Tuljabavani Science and Arts College with 80 percent, and a B.Tech in Computer Science at Lovely Professional University since 2023 with a CGPA of 8.42.',
  },
  {
    id: 'skills',
    title: 'Skills and tools',
    keywords: 'skills tech stack technologies languages tools frameworks know use react flutter node python java cpp database cloud aws',
    text: 'Web: React, TypeScript, JavaScript, Tailwind CSS and Vite. Mobile: Flutter. Backend: Node.js, Express, REST APIs, JWT and role-based access control; also Python with Django and Django REST Framework. Data and cloud: MongoDB, PostgreSQL, MySQL, Firebase and AWS (EC2 and S3). Languages and tools: C++, C, Java, Python, Git and GitHub. For motion and 3D on the web he also uses GSAP, Three.js and WebGL, as in this portfolio.',
    brief: 'Web: React, TypeScript, JavaScript, Tailwind CSS, Vite. Mobile: Flutter. Backend: Node.js, Express, REST APIs, JWT, plus Django REST Framework. Data and cloud: MongoDB, PostgreSQL, MySQL, Firebase, AWS. Also C++, C, Java, Python, Git and GitHub.',
  },
  {
    id: 'exanor',
    title: 'Project: Exanor',
    keywords: 'exanor project commerce billing inventory marketplace flutter retail ai biggest best main',
    text: 'Exanor (2026) is a global-ready commerce and operations platform that helps businesses run retail operations digitally while selling online through an integrated marketplace. Billing, accounting, inventory and delivery tracking work as one connected system. Stack: Flutter, React, TypeScript, Node.js, Express.js, Firebase and AWS. It is an ecosystem of four parts: a store app in Flutter for staff and managers (billing, inventory, operations), a user app in Flutter for customers (browse, order, track in real time), a React web app for fast ordering and QR entry, and a Node.js and AWS backend that manages business rules, AI anomaly detection for billing fraud, and CI/CD. The problem it solves: businesses bill in one place and track stock in another, so mismatches and manual reconciliation waste hours daily. Result: reduced manual billing and inventory workload by 30 to 40 percent through AI-driven automation and real-time data sync. AI features: automatic item detection and smart cataloguing, demand forecasting with stock recommendations, and fraud and anomaly detection in billing. Auth uses JWT and role-based access control, and the marketplace takes 0 percent commission.',
    brief: 'Exanor is a commerce and operations platform: billing, accounting, inventory and delivery tracking as one connected system, plus a 0 percent commission marketplace. It spans a Flutter store app, a Flutter shopper app, a React web app and a Node.js and AWS backend with AI fraud detection. It cut manual billing and inventory workload by 30 to 40 percent.',
  },
  {
    id: 'recipe',
    title: 'Project: Recipe Sharing Portal',
    keywords: 'recipe portal sharing cooking food mongodb community react',
    text: 'Recipe Sharing Portal (2025) is a community-driven web platform where people create, publish, discover and save recipes in a clean, searchable experience. Stack: React, Node.js, Express.js, MongoDB and cloud storage. Creators publish structured recipes (ingredients, method, prep time); readers filter by cuisine, difficulty, time and dietary limits; users save recipes into personal collections; ratings and comments let the best recipes rise. The back end is a Node.js API with a JWT auth layer that keeps private saved recipes private. Result: structured cooking workflows, faster recipe discovery and better retention through saved collections. Live at recipesharingportal.vercel.app.',
    brief: 'Recipe Sharing Portal is a React, Node.js and MongoDB web app where people publish structured recipes, search and filter them by cuisine, difficulty, time and diet, save collections, and rate and comment. It improved recipe discovery and retention through saved collections.',
  },
  {
    id: 'deadlock',
    title: 'Project: Deadlock Detection Simulator',
    keywords: 'deadlock detection simulator operating systems os algorithm banker visualization learning',
    text: 'Deadlock Detection Simulator (2025) is an interactive tool that helps students understand, visualise and verify deadlocks in operating systems by simulating processes, resources and allocation. Stack: React, JavaScript, Tailwind CSS and Vite. Users define processes, resource types and the Allocation, Request and Available vectors, run a matrix-based deadlock detection (Banker-style safety checks), and get either a safe completion sequence or the exact set of deadlocked processes. Changing allocations updates the outcome instantly. It turns abstract OS concepts into a testable flow. It is hosted on GitHub Pages.',
    brief: 'Deadlock Detection Simulator is a React tool where you enter processes, resources and allocation vectors, run matrix-based deadlock detection, and see a safe sequence or the exact deadlocked processes, updating live as you change the numbers.',
  },
  {
    id: 'careerbridge',
    title: 'Project: CareerBridge',
    keywords: 'careerbridge career bridge internship placement portal hackathon sih ayush django nextjs next postgresql skill matching assistant bridge student recruiter university',
    text: 'CareerBridge (2026) is an academia-industry internship and placement portal built for Smart India Hackathon problem SIH26044 (Ministry of Ayush). It connects students, companies and universities through skill mapping, internship discovery, application tracking and placement analytics. Stack: Django and Django REST Framework for the API, Next.js with TypeScript, Tailwind CSS and shadcn/ui for the front end, PostgreSQL in production (SQLite locally), JWT authentication, Recharts for charts. Three roles: students (profile, skills with proficiency, browse and apply, track applications, see a skill-match percentage), company recruiters (post internships, review applicants, shortlist, add notes), and universities (placement analytics such as top skills, applications, placements and placement rate). The skill-matching algorithm is rule-based and weighted: required skills count three times as much as preferred ones. Application status flows from Applied to Under Review to Shortlisted to Selected or Rejected, and database constraints prevent duplicate applications. Security: email OTP verification (6-digit codes, hashed, 10-minute expiry, limited attempts, resend cooldown), three-step password reset, Google sign-in verified on the server. It also has an AI career assistant called Bridge that answers only from the site data, replies in the language the visitor uses, and recommends internships that really exist on the platform. The backend is deployed on Render and the front end on Vercel. Code: github.com/Yash77179/ayush_portal.',
    brief: 'CareerBridge is a Smart India Hackathon internship and placement portal (SIH26044, Ministry of Ayush) built with Django REST Framework and Next.js. It has three roles (student, recruiter, university), a weighted skill-match score, application tracking, placement dashboards, email OTP and Google sign-in, and an AI assistant called Bridge.',
  },
  {
    id: 'certificates',
    title: 'Certificates',
    keywords: 'certificates certifications courses coursera nptel cipher schools verified verify dsa algorithms graph networks',
    text: 'Yash has three certificates, each with a verification link on the portfolio: Computer Communications, a four-course specialization from the University of Colorado on Coursera; Data Structures and Algorithms from Cipher Schools, with 150+ problems solved; and Social Networks and Graph Theory from NPTEL, IIT Ropar.',
    brief: 'Three verifiable certificates: Computer Communications (University of Colorado, Coursera), Data Structures and Algorithms (Cipher Schools, 150+ problems solved) and Social Networks and Graph Theory (NPTEL, IIT Ropar).',
  },
  {
    id: 'problem-solving',
    title: 'Problem solving and fundamentals',
    keywords: 'dsa data structures algorithms leetcode competitive coding problem solving fundamentals interview',
    text: 'Yash has a solid grounding in fundamentals: 150+ problems solved in Data Structures and Algorithms through Cipher Schools, an NPTEL course in Social Networks and Graph Theory, a Coursera specialization in computer networking, and a LeetCode profile (leetcode.com/u/yash7717). His Deadlock Detection Simulator is an applied operating-systems algorithm project.',
    brief: 'Fundamentals: 150+ DSA problems solved, an NPTEL graph theory course, a Coursera networking specialization, a LeetCode profile, and an operating-systems algorithm project (the Deadlock Detection Simulator).',
  },
  {
    id: 'availability',
    title: 'Availability and contact',
    keywords: 'available availability hire hiring contact email reach intern internship job full-time role opportunity resume cv linkedin github phone talk',
    text: 'Yash is available for internships and full-time roles. Contact: email yashbhosale8329@gmail.com, GitHub github.com/Yash77179, LinkedIn linkedin.com/in/yash-patil-dev, LeetCode leetcode.com/u/yash7717, and a resume linked from the portfolio. The Talk to me section on the portfolio can also open a pre-filled email.',
    brief: 'Yash is available for internships and full-time roles. Email yashbhosale8329@gmail.com, or find him on GitHub (Yash77179), LinkedIn (yash-patil-dev) and LeetCode (yash7717). His resume is linked on the portfolio.',
  },
  {
    id: 'why-hire',
    title: 'Why hire Yash',
    keywords: 'why hire hiring should we choose strengths strength reasons fit benefit value stand out different best candidate pick select recruit worth',
    text: 'The case for hiring Yash, each point backed by something real: (1) He ships end to end. He has built web (React and TypeScript), mobile (Flutter), back end (Node.js, Express, Django REST), databases (MongoDB, PostgreSQL, MySQL) and cloud (AWS, Firebase) in real projects, so one person can carry a feature from the interface to the database. (2) He has built real products with a measurable outcome. His Exanor platform cut manual billing and inventory workload by 30 to 40 percent through automation and real-time sync, across four connected apps. (3) He has four shipped projects: Exanor, Recipe Sharing Portal, Deadlock Detection Simulator and CareerBridge, a Smart India Hackathon portal with three user roles, skill matching and placement analytics. (4) He builds securely: JWT, role-based access control, email OTP verification and Google sign-in, with database constraints that prevent bad data. (5) He has strong fundamentals: CGPA 8.42 at LPU, 150+ DSA problems solved, and verified certificates in networking and graph theory. (6) He cares about the interface as much as the logic; this portfolio, with its animation, 3D lanyard and custom design, is the proof. (7) He is available now for internships and full-time roles, and can be reached at yashbhosale8329@gmail.com.',
    brief: 'Why hire Yash: he ships end to end (React, Flutter, Node.js, Django, databases, AWS); his Exanor platform cut manual billing and inventory work by 30 to 40 percent; he has four shipped projects, including a hackathon portal with three user roles; he builds securely with JWT, role-based access and OTP; he has strong fundamentals (CGPA 8.42, 150+ DSA problems, verified certificates); he cares about design, and this portfolio shows it; and he is available now for internships and full-time roles.',
  },
  {
    id: 'portfolio',
    title: 'How this portfolio is built',
    keywords: 'portfolio website site built made how animation 3d lanyard gsap webgl react vite design theme',
    text: 'This portfolio is a React 19 and Vite single-page site. Motion comes from GSAP and ScrollTrigger with Lenis smooth scrolling; the opening flies through a Y-shaped cut-out drawn on canvas; the hanging ID card is a 3D physics scene in React Three Fiber with Rapier; the toolbox section has its own small physics. It has six colour themes, a projects page with a case study for every project, and this assistant, which retrieves from a curated knowledge base and answers with a language model.',
    brief: 'This portfolio is a React 19 and Vite site with GSAP and ScrollTrigger animation, Lenis smooth scrolling, a canvas Y cut-out opening, a 3D physics ID card in React Three Fiber, six colour themes and a case study for every project.',
  },
]
