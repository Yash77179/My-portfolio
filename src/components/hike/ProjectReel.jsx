import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Btn from './Btn'
import useFit from './useFit'
import { Wipe } from './blocks'
import { catalogue } from './projectMeta'
import './caserail.css'
import './projectreel.css'

gsap.registerPlugin(ScrollTrigger)

// The projects as one pinned horizontal reel, laid out like the earlier card rail: a heading with the back, next and all-projects buttons above,
// and the work below. Each project is two pages side by side: its cover (one picture, shaped by the picture so nothing is stretched or cut) and a text page
// with the name in large type. The cover drifts slightly against the scroll and the words rise in as their page arrives.
// The list comes from the project data, so a new project adds its own pages.
export default function ProjectReel({ onOpen, onAll, onStep }) {
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const trackRef = useRef(null)
  const [ends, setEnds] = useState({ start: true, end: false })
  const [now, setNow] = useState(0)
  useFit(sectionRef)

  useEffect(() => {
    const mm = gsap.matchMedia(sectionRef)
    mm.add('(min-width: 761px) and (min-height: 541px) and (prefers-reduced-motion: no-preference)', () => {
      const stage = stageRef.current
      const track = trackRef.current
      const travel = () => Math.max(0, track.scrollWidth - stage.clientWidth)
      const size = () => { stage.style.height = `${travel() + window.innerHeight}px` }
      size()
      ScrollTrigger.addEventListener('refreshInit', size)
      const resized = new ResizeObserver(size)
      resized.observe(track)

      const move = gsap.to(track, {
        x: () => -travel(),
        ease: 'none',
        scrollTrigger: {
          trigger: stage, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
          onUpdate: (self) => {
            const start = self.progress < 0.01
            const end = self.progress > 0.99
            setEnds((was) => (was.start === start && was.end === end ? was : { start, end }))
            const { lefts } = starts()
            const here = self.progress * travel()
            setNow(Math.max(0, lefts.reduce((hit, left, i) => (left <= here + 40 ? i : hit), 0)))
          },
        },
      })
      // covers drift against the scroll while they cross the screen
      gsap.utils.toArray('.pr-cover').forEach((card) => {
        gsap.fromTo(card.querySelector('img'), { xPercent: -5 }, {
          xPercent: 5, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: move, start: 'left right', end: 'right left', scrub: true },
        })
      })
      // every project plays its own entrance as it arrives: the cover is uncovered from the left while it settles from a zoom,
      // then the kind, the name (rising out of a mask), the summary, the tools and the buttons follow one after another
      gsap.utils.toArray('.cr-item').forEach((item) => {
        const at = { trigger: item, containerAnimation: move, start: 'left 82%', toggleActions: 'play none none reverse' }
        const tl = gsap.timeline({ scrollTrigger: at })
        tl.fromTo(item.querySelector('.pr-cover'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'expo.out' }, 0)
          .from(item.querySelector('.pr-cover img'), { scale: 1.3, duration: 1.5, ease: 'expo.out' }, 0)
          .from(item.querySelectorAll('.pr-line'), { scaleX: 0, transformOrigin: 'left', duration: 1.1, ease: 'expo.out', stagger: 0.12 }, 0.25)
          .from(item.querySelectorAll('.pr-bar > *'), { autoAlpha: 0, y: 12, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0.35)
          .from(item.querySelectorAll('.pr-name .m > span'), { yPercent: 115, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.45)
          .from(item.querySelector('.pr-ghost'), { autoAlpha: 0, x: 40, duration: 1.2, ease: 'expo.out' }, 0.45)
          .from(item.querySelectorAll('.pr-row'), { autoAlpha: 0, y: 22, duration: 0.8, ease: 'power3.out', stagger: 0.14 }, 0.7)
          .from(item.querySelectorAll('.pr-stack li'), { autoAlpha: 0, y: 12, duration: 0.5, ease: 'power3.out', stagger: 0.05 }, 0.95)
          .from(item.querySelector('.pr-links'), { autoAlpha: 0, y: 16, duration: 0.6, ease: 'power3.out' }, 1.1)
      })
      return () => {
        ScrollTrigger.removeEventListener('refreshInit', size)
        resized.disconnect()
        stage.style.height = ''
      }
    })
    return () => mm.revert()
  }, [])

  // where each project starts along the track, in pixels from the first one; the track moves one pixel for every pixel scrolled
  const starts = () => {
    const items = [...trackRef.current.children]
    const base = items[0].offsetLeft
    const travel = Math.max(0, trackRef.current.scrollWidth - stageRef.current.clientWidth)
    return { lefts: items.map((item) => Math.min(item.offsetLeft - base, travel)), travel }
  }
  // one step goes to the start of the next (or previous) project, whatever width each one is
  const step = (direction) => {
    const { lefts, travel } = starts()
    const stageTop = stageRef.current.getBoundingClientRect().top + window.scrollY
    const here = Math.min(Math.max(window.scrollY - stageTop, 0), travel)
    const target = direction > 0
      ? lefts.find((left) => left > here + 6) ?? travel
      : [...lefts].reverse().find((left) => left < here - 6) ?? 0
    onStep(stageTop + target - window.scrollY)
  }

  return (
    <section id="projects" ref={sectionRef} className="cr pr">
      <div ref={stageRef}>
        <div className="cr-window">
          <div className="cr-head">
            <Wipe lines={['Projects']} />
            <div className="cr-tools">
              {/* a prompt before the sideways scroll begins; it steps aside as soon as the work starts to move */}
              <p className={`cr-hint${ends.start ? '' : ' gone'}`} aria-hidden="true"><span>Keep scrolling, the work slides sideways</span><i /></p>
              <p className="pr-count" aria-live="polite"><b>{String(now + 1).padStart(2, '0')}</b> / {String(catalogue.length).padStart(2, '0')}</p>
              <div className="cr-controls">
                <button className="cr-arrow" onClick={() => step(-1)} disabled={ends.start} aria-label="Previous project"><span data-text="←">←</span></button>
                <button className="cr-arrow" onClick={() => step(1)} disabled={ends.end} aria-label="Next project"><span data-text="→">→</span></button>
                <Btn className="cr-all" onClick={onAll}>All projects</Btn>
              </div>
            </div>
          </div>
          <div className="cr-view">
            <div className="cr-track" ref={trackRef}>
              {catalogue.map(({ project, code, kind }) => (
                <article className="cr-item" key={project.title}>
                  <button className="cr-card pr-cover" data-fit onClick={() => onOpen(project)} aria-label={`${project.title}, open the case study`}>
                    <img src={project.image} alt="" />
                    <span className="cr-code">{code}</span>
                  </button>
                  <div className="pr-text">
                    <div className="pr-in">
                      <div className="pr-bar">
                        <p className="pr-kind">{kind} · {project.timeline}</p>
                        <span className="pr-code">{code}</span>
                      </div>
                      <i className="pr-line" aria-hidden="true" />
                      <div className="pr-hero">
                        <span className="pr-ghost" aria-hidden="true">{code.replace(/\D/g, '')}</span>
                        <h3 className="pr-name">{project.title.split(' ').map((word, w) => <span className="m" key={w}><span>{word}</span> </span>)}</h3>
                      </div>
                      <i className="pr-line" aria-hidden="true" />
                      <div className="pr-row"><span className="pr-label">About</span><p className="pr-summary">{project.summary}</p></div>
                      <i className="pr-line" aria-hidden="true" />
                      <div className="pr-row"><span className="pr-label">Built with</span><ul className="pr-stack">{project.stack.slice(0, 5).map((t) => <li key={t}>{t}</li>)}</ul></div>
                      <i className="pr-line" aria-hidden="true" />
                      <div className="pr-links">
                        <Btn onClick={() => onOpen(project)}>View case study</Btn>
                        <Btn href={project.link} icon="↗">Visit</Btn>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
