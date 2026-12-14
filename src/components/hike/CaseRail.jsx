import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Btn from './Btn'
import useFit from './useFit'
import { Wipe } from './blocks'
import { catalogue } from './projectMeta'
import './caserail.css'

gsap.registerPlugin(ScrollTrigger)

// The case studies: photo cards with an info box beside each. Scrolling down moves them sideways.
export default function CaseRail({ onOpen, onAll, onStep }) {
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const trackRef = useRef(null)
  const [ends, setEnds] = useState({ start: true, end: false })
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
      gsap.to(track, {
        x: () => -travel(),
        ease: 'none',
        scrollTrigger: {
          trigger: stage, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
          onUpdate: (self) => {
            const start = self.progress < 0.01
            const end = self.progress > 0.99
            setEnds((now) => (now.start === start && now.end === end ? now : { start, end }))
          },
        },
      })
      return () => {
        ScrollTrigger.removeEventListener('refreshInit', size)
        resized.disconnect()
        stage.style.height = ''
      }
    })
    return () => mm.revert()
  }, [])

  const step = (direction) => onStep(direction * trackRef.current.firstElementChild.offsetWidth)

  return (
    <section id="projects" ref={sectionRef} className="cr">
      <div ref={stageRef}>
        <div className="cr-window">
          <div className="cr-head">
            <Wipe lines={['Projects']} />
            <div className="cr-tools">
              {/* a prompt before the sideways scroll begins; it steps aside as soon as the work starts to move */}
              <p className={`cr-hint${ends.start ? '' : ' gone'}`} aria-hidden="true"><span>Keep scrolling, the work slides sideways</span><i /></p>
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
                  <button className="cr-card" data-fit onClick={() => onOpen(project)} aria-label={`${project.title} case study`}>
                    <img src={project.image} alt="" />
                    <span className="cr-code">{code}</span>
                    <span className="cr-name"><span data-text={project.title}>{project.title}</span></span>
                    <span className="cr-plus" aria-hidden="true" />
                  </button>
                  <div className="cr-info">
                    <p className="cr-kind">{kind} · {project.timeline}</p>
                    <p className="cr-summary">{project.summary}</p>
                    <ul>{project.stack.slice(0, 5).map((s) => <li key={s}>{s}</li>)}</ul>
                    <div className="cr-links">
                      <Btn onClick={() => onOpen(project)}>View case study</Btn>
                      <Btn href={project.link} icon="↗">Visit</Btn>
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
