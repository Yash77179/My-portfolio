import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { registerDetails, registerScroller } from '../components/hike/tour'
import 'lenis/dist/lenis.css'
import { projects } from '../data/portfolioData'
import Opening from '../components/hike/Opening'
import useFit from '../components/hike/useFit'
import CaseRail from '../components/hike/CaseRail'
import ProjectReel from '../components/hike/ProjectReel'
import Btn, { MenuButton } from '../components/hike/Btn'
import { useTransition } from '../components/Transition'
import { EMAIL, RESUME } from '../components/hike/contact'
import ProjectDetails from '../components/hike/ProjectDetails'
import SiteMenu from '../components/hike/SiteMenu'
import Frame from '../components/hike/Frame'
import Stack from '../components/hike/Stack'
import ThemePicker from '../components/hike/ThemePicker'
import { TalkToMe, Ticker, Toolbox } from '../components/hike/extras'
import Assistant from '../components/hike/Assistant'
import { Cross, Label, Wipe, animateBlocks } from '../components/hike/blocks'
import certNetworks from '../assets/certificates/1.jpg'
import certDsa from '../assets/certificates/2.jpg'
import certGraph from '../assets/certificates/3.jpg'
import yashPhoto from '../assets/yash-id.jpeg'
import strapBand from '../assets/lanyard/strap-y.png'
import { installSfx } from '../components/hike/sfx'
import './hike.css'
import './home.css'
import './responsive.css'

// physics and 3D are heavy, so the lanyard only loads when the visitor gets near it
const Lanyard = lazy(() => import('../components/hike/LanyardCard'))

gsap.registerPlugin(ScrollTrigger)


const work = projects


const history = [
  { year: '2020', chapter: 'Trailhead', title: 'Secondary School (10th)', text: 'Meers MIT High School, Maharashtra. Finished with 91%.' },
  { year: '2022', chapter: 'Base camp', title: 'Higher Secondary (Science)', text: 'Jai Tuljabavani Science and Arts College, Maharashtra. Finished with 80%.' },
  { year: '2023', chapter: 'Base camp', title: 'B.Tech in Computer Science', text: 'Started at Lovely Professional University, Punjab. Current CGPA: 8.42.' },
]

const certificates = [
  { image: certNetworks, name: 'Computer Communications', by: 'University of Colorado · Coursera', link: 'https://coursera.org/share/65e34532c535a553be0109cfd6576887' },
  { image: certDsa, name: 'Data Structures & Algorithms', by: 'Cipher Schools · 150+ problems solved', link: 'https://cipher-other-assets.s3.ap-south-1.amazonaws.com/certificates/TC_yashbhosale8329%40gmail.com_CS2025-14755' },
  { image: certGraph, name: 'Social Networks & Graph Theory', by: 'NPTEL · IIT Ropar', link: 'https://archive.nptel.ac.in/content/noc/NOC25/SEM1/Ecertificates/106/noc25-cs65/Course/NPTEL25CS65S64750118404446871.pdf' },
]

const REEL = true

// The hanging badge is built once, a moment after the page has loaded, and then stays. Building it takes about a second of work,
// so it must never happen while you are scrolling, and it must not be torn down and rebuilt when you scroll away and back.
// It pauses its own drawing whenever it is off screen.
function HangingCard() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => installSfx(), [])
  useEffect(() => {
    // wait until the opening's own animations have finished, then build it when the browser has nothing else to do
    let idle = 0
    const start = () => setMounted(true)
    const wait = setTimeout(() => { idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 3000 }) : setTimeout(start, 500) }, 4500)
    return () => { clearTimeout(wait); if (idle && window.cancelIdleCallback) window.cancelIdleCallback(idle) }
  }, [])

  return (
    <div className="hanging">
      {mounted && (
        <Suspense fallback={null}>
          <Lanyard frontImage={yashPhoto} backImage="/logo.png" imageFit="cover" cardColor="#121210" strapImage={strapBand} finish="glossy" size={typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches ? 0.27 : 0.44} strapWidth={0.8} strapLength={typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches ? 0.35 : 0.8} />
        </Suspense>
      )}
    </div>
  )
}

export default function HikePage() {
  const go = useTransition()
  const rootRef = useRef(null)
  const lenisRef = useRef(null)
  const [menu, setMenu] = useState(false)
  const [open, setOpen] = useState(null)

  useEffect(() => {
    window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    const lenis = new Lenis({ duration: 1.45, smoothWheel: true })
    lenisRef.current = lenis
    const unregister = registerScroller(lenis)
    lenis.scrollTo(0, { immediate: true, force: true })
    requestAnimationFrame(() => window.scrollTo(0, 0))
    lenis.on('scroll', ScrollTrigger.update)
    // the header steps aside while reading down and returns on the way up
    lenis.on('scroll', ({ direction, scroll }) => {
      if (direction) rootRef.current?.querySelector('.top').classList.toggle('away', direction === 1 && scroll > rootRef.current.querySelector('.op').offsetHeight)
      // the soft veil behind the header is there whenever the header is, only after the opening has been scrolled through
      const gr = rootRef.current?.querySelector('.gr')
      // the bottom edge blur stays on for the whole page after the opening, whichever way you scroll
      if (gr) gr.dataset.edge = scroll > rootRef.current.querySelector('.op').offsetHeight - 80 ? 'on' : ''
      // the top blur stays on for the whole page after the opening too; switching it on and off with the header made it rebuild its layers
      // every time the header came back, which is a hitch on every upward scroll
      if (gr) gr.dataset.nav = scroll > rootRef.current.querySelector('.op').offsetHeight - 80 ? 'on' : ''
    })
    const tick = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)

    const target = window.location.hash.slice(1)
    const arrive = target && setTimeout(() => {
      ScrollTrigger.refresh()
      lenis.scrollTo(`#${target}`, { immediate: true, force: true })
    }, 120)

    const mm = gsap.matchMedia(rootRef)

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray('.rise').forEach((el) => {
        gsap.fromTo(el, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } })
      })

      animateBlocks()
    })

    // Late-loading media changes the page height, so re-measure the scroll triggers when it does.
    let settle
    const resized = new ResizeObserver(() => {
      clearTimeout(settle)
      settle = setTimeout(() => ScrollTrigger.refresh(), 200)
    })
    resized.observe(rootRef.current.querySelector('main'))

    return () => {
      resized.disconnect()
      clearTimeout(settle)
      clearTimeout(arrive)
      mm.revert()
      gsap.ticker.remove(tick)
      unregister()
      lenis.destroy()
    }
  }, [])

  useFit(rootRef)

  // stopping scroll hides the scrollbar and would widen the page; hold the same width while it is stopped
  const lock = () => {
    const root = document.documentElement
    root.style.setProperty('--sbw', `${window.innerWidth - root.clientWidth}px`)
    lenisRef.current.stop()
  }
  const unlock = () => {
    lenisRef.current.start()
    document.documentElement.style.setProperty('--sbw', '0px')
  }

  const showDetails = (p) => {
    lock()
    setMenu(false)
    setOpen(p)
  }

  const openMenu = () => {
    lock()
    setMenu(true)
  }

  const closeMenu = useCallback(() => {
    unlock()
    setMenu(false)
  }, [])

  const closeDetails = useCallback(() => {
    unlock()
    setOpen(null)
  }, [])

  // the assistant can open and close a project's case study during a guided tour
  const detailsApi = useRef({})
  detailsApi.current = { work, showDetails, closeDetails }
  useEffect(() => registerDetails({
    open: (name) => {
      const re = { exanor: /exanor/i, careerbridge: /career ?bridge/i, recipe: /recipe/i, deadlock: /deadlock/i }[name]
      const project = detailsApi.current.work.find((p) => re?.test(p.title))
      if (!project) return false
      detailsApi.current.showDetails(project)
      return true
    },
    close: () => detailsApi.current.closeDetails(),
  }), [])

  const jump = (id) => {
    setMenu(false)
    const lenis = lenisRef.current
    lenis.start()
    go(() => {
      lenis.scrollTo(`#${id}`, { immediate: true, force: true })
      ScrollTrigger.update()
    })
  }

  return (
    <div id="hike" ref={rootRef}>
      <Frame />
      <header className="top">
        <ThemePicker />
        <MenuButton onClick={openMenu} />
        <Btn tone="solid" onClick={() => jump('campfire')}>Talk to me</Btn>
      </header>
      <button className="brand" onClick={() => jump('top')} aria-label="Back to the start"><img src="/logo.png" alt="" /></button>


      {menu && <SiteMenu projects={work} resume={RESUME} onJump={jump} onProject={showDetails} onClose={closeMenu} />}

      <main id="top">
        <Opening />


        <div className="eb">
        <section id="hiker" className="eb-about">
          <div className="portrait"><HangingCard /></div>
          <div className="story-col">
            <div className="lead">
              <Label>About</Label>
              <Wipe lines={['Full-stack developer', 'with an eye for', 'good design']} />
              <p className="rise">
                Full-stack dev blending hard-core logic with killer aesthetics. I build digital experiences that are
                fast, scalable, and stupidly good-looking.
              </p>
            </div>
            <div className="cards">
              <div>
                <Label>Studying</Label>
                <p>B.Tech in Computer Science, Lovely Professional University. CGPA 8.42.</p>
                <Btn href={RESUME}>Resume</Btn>
              </div>
              <div>
                <Label>Status</Label>
                <p>Four projects shipped. Available for internships and full-time roles.</p>
                <Btn href="https://www.linkedin.com/in/yash-patil-dev">LinkedIn</Btn>
              </div>
            </div>
          </div>
        </section>

        <Ticker />

        <Stack />

        <Toolbox />

        </div>

        {/* the horizontal reel is the projects section; set REEL to false at the top of this file to get the earlier card rail back */}
        {REEL ? (
          <ProjectReel
            onOpen={showDetails}
            onAll={() => go('/projects')}
            onStep={(distance) => lenisRef.current.scrollTo(window.scrollY + distance, { duration: 1.2 })}
          />
        ) : (
          <CaseRail
            onOpen={showDetails}
            onAll={() => go('/projects')}
            onStep={(distance) => lenisRef.current.scrollTo(window.scrollY + distance, { duration: 1.2 })}
          />
        )}

        <div className="eb">
        <section id="history" className="eb-trail">
          <div className="aside">
            <div><Label>Journey</Label><Wipe lines={['The trail', 'so far']} /></div>
            <Cross />
          </div>
          <ol>
            {history.map((h) => (
              <li key={h.title} className="rise">
                <div>
                  <b>{h.year}</b>
                  <h3>{h.title}</h3>
                  <p>{h.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="proof" className="eb-certs">
          <div className="head"><Label>Certificates</Label><Wipe lines={['Checked and', 'verified']} /></div>
          <ul>
            {certificates.map((c) => (
              <li key={c.name} className="rise">
                <a href={c.link} target="_blank" rel="noreferrer" aria-label={`Verify ${c.name}`}><img src={c.image} alt={`${c.name} certificate`} loading="lazy" /></a>
                <h3>{c.name}</h3>
                <p>{c.by}</p>
                <Btn href={c.link} icon="↗">Verify</Btn>
              </li>
            ))}
          </ul>
        </section>

        <TalkToMe email={EMAIL} resume={RESUME} />

        <footer>
          <div className="blocks">
            <div>
              <Label>BLCK. 01</Label>
              <button onClick={() => jump('hiker')}>About</button>
              <button onClick={() => jump('stack')}>Stack</button>
              <button onClick={() => jump('projects')}>Projects</button>
              <button onClick={() => jump('history')}>Journey</button>
            </div>
            <div>
              <Label>BLCK. 02</Label>
              <a href={RESUME} target="_blank" rel="noreferrer">Resume</a>
              <Link to="/classic">Classic site</Link>
              <Link to="/os">Yash.OS</Link>
            </div>
            <div>
              <Label>BLCK. 03</Label>
              <a href="https://github.com/Yash77179" target="_blank" rel="noreferrer">GitHub</a>
              <a href="https://www.linkedin.com/in/yash-patil-dev" target="_blank" rel="noreferrer">LinkedIn</a>
              <a href="https://leetcode.com/u/yash7717/" target="_blank" rel="noreferrer">LeetCode</a>
            </div>
          </div>
          <div className="mark" aria-label="Yash Patil">{[...'Yash Patil'].map((c, i) => <span key={i} aria-hidden="true">{c === ' ' ? '\u00a0' : c}</span>)}</div>
          <div className="legal"><span>© 2026 Yash Patil</span><button onClick={() => jump('top')}>Back to top ↑</button></div>
        </footer>
        </div>
      </main>

      {open && <ProjectDetails key={open.title} project={open} onOpen={setOpen} onClose={closeDetails} />}
      <Assistant />
    </div>
  )
}
