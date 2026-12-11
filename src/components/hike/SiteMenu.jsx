import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import ThemePicker from './ThemePicker'

const ITEMS = [['hiker', 'About'], ['stack', 'Stack'], ['projects', 'Projects'], ['history', 'Journey'], ['campfire', 'Talk to me']]

// A white sheet that sweeps in from the right: coral block first, then the sheet, then the links one by one.
export default function SiteMenu({ projects, resume, onJump, onProject, onClose }) {
  const [expanded, setExpanded] = useState(false)
  const [peek, setPeek] = useState(null)
  const rootRef = useRef(null)
  const timeline = useRef(null)
  const closeRef = useRef(null)

  // play the entrance backwards, then do whatever was asked for
  const leave = useCallback((then) => {
    const t = timeline.current
    if (!t) return then()
    // a tick later, so what follows is not part of this menu's gsap context and cleaned up with it
    t.eventCallback('onReverseComplete', () => setTimeout(then))
    t.timeScale(1.9).reverse()
  }, [])

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      timeline.current = gsap.timeline()
        .fromTo('.veil', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 0)
        .fromTo('.flash', { xPercent: 105 }, { xPercent: 0, duration: 0.55, ease: 'expo.inOut' }, 0)
        .fromTo('.sheet', { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.65, ease: 'expo.inOut' }, 0.18)
        .fromTo('.row > button > span', { yPercent: 115, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07 }, 0.5)
        .fromTo('.rule', { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'expo.inOut', stagger: 0.07 }, 0.4)
        .fromTo('.foot > div > *, .head > *', { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.03 }, 0.7)
    }, rootRef)
    closeRef.current.focus()
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && leave(onClose)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [leave, onClose])

  const go = (id) => leave(() => onJump(id))

  return (
    <div className="eb-menu" ref={rootRef}>
      <div className="veil" onClick={() => leave(onClose)}>
        {peek && <img key={peek.title} src={peek.image} alt="" />}
      </div>
      <div className="flash" />
      <nav className="sheet" aria-label="Main" data-lenis-prevent>
        <div className="head">
          <img src="/logo.png" alt="" />
          <button ref={closeRef} className="x" onClick={() => leave(onClose)} aria-label="Close menu"><i /><i /></button>
        </div>
        <ul>
          {ITEMS.map(([id, label], i) => (
            <li className="row" key={id}>
              {id === 'projects' ? (
                <>
                  <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    <span><em>0{i + 1}</em>{label}<b className={expanded ? 'open' : ''}>+</b></span>
                  </button>
                  <div className={`sub ${expanded ? 'open' : ''}`} inert={!expanded}>
                    <div>
                      <button onClick={() => go('projects')}>All projects</button>
                      {projects.map((p) => (
                        <button
                          key={p.title}
                          onPointerEnter={() => setPeek(p)}
                          onPointerLeave={() => setPeek(null)}
                          onClick={() => leave(() => onProject(p))}
                        >
                          {p.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <button onClick={() => go(id)}><span><em>0{i + 1}</em>{label}<b>→</b></span></button>
              )}
              <i className="rule" />
            </li>
          ))}
        </ul>
        <ThemePicker inline />
        <div className="foot">
          <div>
            <a href={resume} target="_blank" rel="noreferrer">Resume</a>
            <button onClick={() => go('proof')}>Certificates</button>
            <Link to="/classic">Classic site</Link>
            <Link to="/os">Yash.OS</Link>
          </div>
          <div>
            <a href="https://github.com/Yash77179" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://www.linkedin.com/in/yash-patil-dev" target="_blank" rel="noreferrer">LinkedIn</a>
            <a href="https://leetcode.com/u/yash7717/" target="_blank" rel="noreferrer">LeetCode</a>
          </div>
        </div>
      </nav>
    </div>
  )
}
