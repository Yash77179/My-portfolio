import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { projects } from '../../data/portfolioData'
import useFit from './useFit'
import { Cross, Grow, Label, Wipe, animateBlocks } from './blocks'
import Btn from './Btn'
import './details.css'

gsap.registerPlugin(ScrollTrigger)

// the floating screenshot gallery from the original portfolio
const FloatingGallery = lazy(() => import('../OverlayShadwayGallery'))

const SHOTS = {
  Exanor: import.meta.glob('../../assets/exanor/exanor-screenshots/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' }),
  'Recipe Sharing Portal': import.meta.glob('../../assets/Reciepe Sharing/rs/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' }),
  'Deadlock Detection Simulator': import.meta.glob('../../assets/deadlock-simulator/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' }),
}

// which screenshot goes where (position in the folder). Shapes are read from the files themselves,
// and a project without an entry here still works.
const LAYOUT = {
  Exanor: { big: 3, small: 15, wide: 1, rows: [4, 5, 16, 7] },
  'Recipe Sharing Portal': { big: 0, small: 2, wide: 12, rows: [1, 3, 5, 14] },
  'Deadlock Detection Simulator': { big: 9, small: 4, wide: 10, rows: [1, 7, 3, 11] },
}
const ANY = { big: 0, small: 1, wide: 2, rows: [3, 4, 5, 6] }

// the product pulled apart into its layers, drawn as thin slabs
function Layers({ parts }) {
  const gap = 520 / parts.length
  return (
    <svg className="cs-layers" viewBox="0 0 600 600" aria-hidden="true">
      {parts.map((part, i) => (
        <g className="slab" key={part.app} transform={`translate(${40 + gap * (i + 0.5) - 55} 0)`} data-x={40 + gap * (i + 0.5) - 55} data-stack={250 + (i - (parts.length - 1) / 2) * 26}>
          <path d="M0 40 L70 90 L70 540 L0 490 Z" />
          <path d="M0 40 L26 28 L96 78 L70 90" />
          <path d="M96 78 L96 528 L70 540" />
          <text transform="translate(26 470) rotate(-90)">{part.app}</text>
        </g>
      ))}
    </svg>
  )
}

// Full-screen case study for one project.
export default function ProjectDetails({ project, onClose, onOpen }) {
  const rootRef = useRef(null)
  const scrollRef = useRef(null)
  const closeRef = useRef(null)
  const [shape, setShape] = useState('whole')

  const found = Object.values(SHOTS[project.title] || {})
  const files = found.length ? found : [project.image]
  const videos = [project.galleryVideo, project.galleryVideo2, project.galleryVideo3].filter(Boolean)
  const plan = LAYOUT[project.title] || ANY
  const shot = (i) => files[i % files.length]
  useFit(rootRef)
  const number = projects.indexOf(project) + 1

  useEffect(() => {
    closeRef.current.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const scroller = scrollRef.current
    const lenis = new Lenis({ wrapper: scroller, content: scroller.firstElementChild, autoRaf: true, lerp: 0.09 })

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const at = (trigger, start, end, extra) => ({ trigger, scroller, start, end, scrub: true, ...extra })

        // hero: it arrives, then drifts slower than the page
        gsap.from('.cs-hero .whole', { scale: 1.08, duration: 1.8, ease: 'expo.out' })
        gsap.from('.cs-hero h1 span, .cs-card', { yPercent: 40, autoAlpha: 0, duration: 1.1, stagger: 0.12, ease: 'expo.out', delay: 0.15 })
        gsap.to('.cs-hero .media', { yPercent: 28, ease: 'none', scrollTrigger: at('.cs-hero', 'top top', 'bottom top') })

        animateBlocks(scroller)

        // the statement is inked in word by word as it is read
        gsap.fromTo('.cs-statement span', { opacity: 0.14 }, { opacity: 1, stagger: 0.05, ease: 'none', scrollTrigger: at('.cs-statement', 'top 90%', 'bottom 55%') })

        // the layers start as one block and come apart
        const exploded = gsap.timeline({ scrollTrigger: at('.cs-parts', 'top 70%', 'bottom bottom') })
        gsap.utils.toArray('.slab').forEach((slab) => {
          exploded.fromTo(slab, { x: Number(slab.dataset.stack) }, { x: Number(slab.dataset.x), ease: 'power1.inOut' }, 0)
          exploded.fromTo(slab.querySelector('text'), { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.4)
        })

        gsap.fromTo('.cs-wide img', { scale: 0.86 }, { scale: 1, ease: 'none', scrollTrigger: at('.cs-wide', 'top bottom', 'center center') })

        gsap.from('.cs-word', { yPercent: 60, ease: 'none', scrollTrigger: at('.cs-end', 'top bottom', 'bottom bottom') })
      })
    }, rootRef)

    return () => {
      ctx.revert()
      lenis.destroy()
    }
  }, [])

  return (
    <div className="cs" ref={rootRef} role="dialog" aria-modal="true" aria-label={project.title}>
      <div className="cs-bar">
        <img src="/logo.png" alt="" />
        <Btn href={project.link} tone="white" className="cs-visit">Visit project</Btn>
        <button ref={closeRef} type="button" className="xb xb-light" onClick={onClose}><span className="xb-text"><span data-text="Close">Close</span></span><span className="xb-icon" aria-hidden="true"><span data-text="✕">✕</span></span></button>
      </div>

      {/* data-lenis-prevent keeps the page's scroller out of this panel */}
      <div className="cs-scroll" ref={scrollRef} data-lenis-prevent>
        <div>
          <header className="cs-hero">
            <div className="media">
              <img className="fill" src={project.image} alt="" />
              {/* a cover whose shape is close to the screen fills the whole area; anything very tall or very wide is shown whole instead of being cropped */}
              <img className="whole" src={project.image} alt="" data-shape={shape} onLoad={(e) => { const r = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight; setShape(r >= 1.3 && r <= 2.6 ? 'cover' : 'whole') }} />
            </div>
            <div className="front">
              <p className="kind">Case study · {project.timeline}</p>
              <h1><span>{project.title}</span></h1>
              <div className="cs-card">
                <div>
                  <h3>{project.coreFocus.slice(0, 2).join(' and ')}</h3>
                  <p>{project.stack.join(' · ')}</p>
                </div>
                <div className="mark"><b>0{number}</b></div>
              </div>
            </div>
          </header>

          <section className="cs-intro">
            <div className="main">
              <Label>Intro</Label>
              <p className="cs-statement">{project.summary.split(' ').map((word, i) => <span key={i}>{word} </span>)}</p>
            </div>
            <Cross />
          </section>

          <section className={`cs-grid ${found.length ? '' : 'plain'}`}>
            {found.length > 0 && <Grow className="big" src={shot(plan.big)} />}
            <div className="aside">
              <Label>The problem</Label>
              <p>{project.problem}</p>
              {found.length > 0 && <Grow className="small" src={shot(plan.small)} />}
            </div>
          </section>

          <section className="cs-stack">
            <div className="head">
              <div><Label>What it does</Label><Wipe lines={['Features and', 'key benefits']} /></div>
              <Cross />
            </div>
            {project.solutionList.map((item, i) => (
              <article key={item.name} style={{ '--i': i }} className={found.length ? '' : 'plain'}>
                <b className="no">0{i + 1} /</b>
                {found.length > 0 && <div className="shot" data-fit><img src={shot(plan.rows[i])} alt="" loading="lazy" /></div>}
                <div className="copy">
                  <p className="tag">{project.coreFocus[i]}</p>
                  <h3>{item.name}</h3>
                  <p>{item.desc}</p>
                </div>
              </article>
            ))}
          </section>

          <section className="cs-parts">
            <div className="stage">
              <div className="text">
                <Wipe lines={['One product,', `${project.ecosystem.length} layers`]} />
                <ul>
                  {project.ecosystem.map((e) => <li key={e.app}><b>{e.app}</b>{e.role}</li>)}
                </ul>
              </div>
              <Layers parts={project.ecosystem} />
            </div>
          </section>

          {found.length > 0 && <div className="cs-wide" data-fit><img src={shot(plan.wide)} alt="" /></div>}

          <section className="cs-result">
            <Wipe lines={['The result']} />
            <div className="card">
              <Label>Outcome</Label>
              <div className="cs-line"><i className="rule" /><h3 className="rise">{project.timeline}</h3><p className="rise">{project.result}</p></div>
              <div className="cs-line">
                <i className="rule" /><h3 className="rise">Built with</h3>
                <p className="rise">{project.stack.join(', ')}</p>
              </div>
            </div>
          </section>

          <section className="cs-process">
            <Wipe lines={['How it', 'was built']} />
            {project.notes.map((note, i) => (
              <div className="cs-line" key={note}><i className="rule" /><b className="rise">0{i + 1}</b><p className="rise">{note}</p></div>
            ))}
          </section>

          {videos.length > 0 && (
          <section className="cs-motion">
            <Wipe lines={['In motion']} />
            {videos.map((v, i) => (
              <Grow key={v} className={`v${i}`}><video src={v} autoPlay muted loop playsInline controls /></Grow>
            ))}
          </section>
          )}

          {found.length > 0 && (
          <section className="cs-screens">
            <Wipe lines={['Every screen']} />
            <p>Keep scrolling to fly through them</p>
            <div className="floating"><Suspense fallback={null}><FloatingGallery project={project} /></Suspense></div>
          </section>
          )}

          <section className="cs-end">
            <Label>More projects</Label>
            {projects.filter((p) => p !== project).map((p) => (
              <button className="cs-line" key={p.title} onClick={() => onOpen(p)}>
                <i className="rule" />
                <h3 className="rise">{p.title}</h3>
                <p className="rise">{p.timeline}<br />{p.stack.slice(0, 3).join(' · ')}</p>
                <img className="rise" src={p.image} alt="" loading="lazy" />
              </button>
            ))}
            <div className="cs-word">{project.title.split(' ')[0]}</div>
          </section>
        </div>
      </div>
    </div>
  )
}
