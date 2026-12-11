import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useTransition } from '../components/Transition'
import Btn, { MenuButton } from '../components/hike/Btn'
import SiteMenu from '../components/hike/SiteMenu'
import Frame from '../components/hike/Frame'
import ThemePicker from '../components/hike/ThemePicker'
import ProjectDetails from '../components/hike/ProjectDetails'
import { TalkToMe } from '../components/hike/extras'
import { Cross, Wipe, animateBlocks } from '../components/hike/blocks'
import { catalogue } from '../components/hike/projectMeta'
import { EMAIL, RESUME } from '../components/hike/contact'
import './hike.css'
import './home.css'
import './projects.css'

gsap.registerPlugin(ScrollTrigger)

const FILTERS = ['All', 'Web', 'Mobile']

// Every project in one list; /projects/:slug opens its case study.
export default function ProjectsPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const go = useTransition()
  const rootRef = useRef(null)
  const lenisRef = useRef(null)
  const [menu, setMenu] = useState(false)
  const [filter, setFilter] = useState('All')
  const open = catalogue.find((c) => c.slug === slug)
  const shown = catalogue.filter((c) => filter === 'All' || c.tags.includes(filter))

  useEffect(() => {
    window.scrollTo(0, 0)
    const lenis = new Lenis({ duration: 1.2 })
    lenisRef.current = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    const ctx = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      // wait out the cover, then bring the page in
      gsap.from('.pj-row', { y: 80, autoAlpha: 0, duration: 1, stagger: 0.12, ease: 'expo.out', delay: 0.5 })
      gsap.from('.pj-filters button', { y: 20, autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.45 })
      animateBlocks()
    }, rootRef)
    return () => {
      ctx.revert()
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [])

  useEffect(() => {
    if (menu || open) lenisRef.current.stop()
    else lenisRef.current.start()
    document.title = open ? `${open.project.title} · Yash Patil` : 'Projects · Yash Patil'
    return () => { document.title = 'Yash Patil' }
  }, [menu, open])

  const closeMenu = useCallback(() => setMenu(false), [])
  const close = useCallback(() => go('/projects'), [go])
  const jump = (id) => {
    setMenu(false)
    if (id === 'projects') return go('/projects')
    if (id === 'campfire') {
      lenisRef.current.start()
      return lenisRef.current.scrollTo('#campfire', { duration: 1.4 })
    }
    go(`/#${id}`)
  }

  return (
    <div id="hike" ref={rootRef}>
      <Frame />
      <header className="top">
        <ThemePicker />
        <MenuButton onClick={() => setMenu(true)} />
        <Btn tone="solid" onClick={() => jump('campfire')}>Talk to me</Btn>
      </header>
      <button className="brand" onClick={() => go('/')} aria-label="Home"><img src="/logo.png" alt="" /></button>
      {menu && (
        <SiteMenu projects={catalogue.map((c) => c.project)} resume={RESUME} onJump={jump}
          onProject={(p) => { setMenu(false); go(`/projects/${catalogue.find((c) => c.project === p).slug}`) }} onClose={closeMenu} />
      )}

      <main className="eb pj">
        <div className="pj-head">
          <div>
            <Wipe as="h1" lines={['Projects']} />
            <p>Everything I&rsquo;ve built and shipped, from a retail platform to a systems simulator.</p>
          </div>
          <Cross />
        </div>
        <div className="pj-filters" role="group" aria-label="Filter projects">
          {FILTERS.map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
        <ul className="pj-list">
          {shown.map(({ project, slug: to, code, kind }) => (
            <li className="pj-row" key={project.title}>
              <button onClick={() => go(`/projects/${to}`)}>
                <span className="pj-title"><small>{code}</small><b>{project.title}</b></span>
                <span className="pj-meta">
                  <span><strong>Type</strong>{kind} · {project.timeline}</span>
                  <span><strong>Built with</strong>{project.stack.slice(0, 4).join(', ')}</span>
                </span>
                <span className="thumb"><img src={project.image} alt="" /></span>
              </button>
            </li>
          ))}
        </ul>
        <div className="pj-back"><Btn onClick={() => go('/')} icon="←">Back to home</Btn></div>
        <TalkToMe email={EMAIL} resume={RESUME} />
      </main>

      {open && (
        <ProjectDetails key={open.slug} project={open.project} onClose={close}
          onOpen={(p) => navigate(`/projects/${catalogue.find((c) => c.project === p).slug}`)} />
      )}
    </div>
  )
}
