import { useCallback, useEffect, useRef, useState } from 'react'
import { ai } from './sfx'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Cross, Label, Wipe } from './blocks'
import './stack.css'

gsap.registerPlugin(ScrollTrigger)

// The artwork on one slab, drawn like a real processor package seen from above: a dark substrate with a gold-marked corner and fiducials, rows of
// tiny decoupling capacitors, and a brushed-metal heat spreader with the name laser-etched into it, plus a small data matrix and lot code.
// One SVG in a 400 x 300 box that stretches with the slab. Only the edge and the hover light use the theme colour; the materials are neutral.
const IHS = { x: 72, y: 52, w: 256, h: 196 }
// small ceramic capacitors in the gaps between the spreader and the edge; a few are left out so the rows are not machine-perfect
const skip = (i, n) => (i * 7 + n * 3) % 11 === 0
const CAPS_SIDE = [14, 34].flatMap((x) => Array.from({ length: 11 }, (_, r) => ({ x, y: 58 + r * 16.4 })))
const CAPS_TOP = [14, 31].flatMap((y) => Array.from({ length: 17 }, (_, c) => ({ x: 84 + c * 14.4, y })))
// a small data matrix: a solid L on two edges, a clocked pattern on the other two, noise inside
const MATRIX = Array.from({ length: 10 }, (_, r) => Array.from({ length: 10 }, (_, c) => {
  if (c === 0 || r === 9) return true
  if (r === 0) return c % 2 === 0
  if (c === 9) return r % 2 === 1
  return ((r * 5 + c * 3 + r * c) % 7) < 3
}))
function ChipArt({ name, n }) {
  const id = (s) => `${s}-${n}`
  return (
    <svg className="st-art" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id('sub')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a2d31" />
          <stop offset="0.5" stopColor="#1c1e21" />
          <stop offset="1" stopColor="#25282c" />
        </linearGradient>
        <linearGradient id={id('ihs')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e4e6e9" />
          <stop offset="0.28" stopColor="#b3b8be" />
          <stop offset="0.5" stopColor="#d3d6da" />
          <stop offset="0.74" stopColor="#979ca3" />
          <stop offset="1" stopColor="#b9bdc3" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f5f6" />
          <stop offset="1" stopColor="#6f747b" />
        </linearGradient>
        <pattern id={id('grain')} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <rect width="3" height="1" fill="#000" opacity="0.07" />
          <rect y="1.6" width="3" height="0.6" fill="#fff" opacity="0.1" />
        </pattern>
        <g id={id('cap-h')}><rect width="9" height="5" fill="#8c7757" /><rect width="2" height="5" fill="#cfcfcf" /><rect x="7" width="2" height="5" fill="#cfcfcf" /></g>
        <g id={id('cap-v')}><rect width="5" height="9" fill="#8c7757" /><rect width="5" height="2" fill="#cfcfcf" /><rect y="7" width="5" height="2" fill="#cfcfcf" /></g>
      </defs>

      <rect className="board" width="400" height="300" fill={`url(#${id('sub')})`} />
      <rect className="silk" x="6" y="6" width="388" height="288" />
      {CAPS_SIDE.map((c, i) => !skip(i, n) && (
        <g key={`l${i}`}><use href={`#${id('cap-h')}`} x={c.x} y={c.y} /><use href={`#${id('cap-h')}`} x={400 - c.x - 9} y={c.y} /></g>
      ))}
      {CAPS_TOP.map((c, i) => !skip(i + 3, n) && (
        <g key={`t${i}`}><use href={`#${id('cap-v')}`} x={c.x} y={c.y - 4} /><use href={`#${id('cap-v')}`} x={c.x} y={300 - c.y - 5} /></g>
      ))}
      <path className="gold" d="M12 12 L30 12 L12 30 Z" />
      {[[22, 150], [378, 150], [200, 22], [200, 278]].map(([x, y]) => <circle key={`${x}${y}`} className="fid" cx={x} cy={y} r="3" />)}

      <rect className="ihs-shadow" x={IHS.x + 2} y={IHS.y + 4} width={IHS.w} height={IHS.h} rx="9" />
      <rect className="ihs-rim" x={IHS.x} y={IHS.y} width={IHS.w} height={IHS.h} rx="9" fill={`url(#${id('rim')})`} />
      <rect className="ihs" x={IHS.x + 5} y={IHS.y + 5} width={IHS.w - 10} height={IHS.h - 10} rx="6" fill={`url(#${id('ihs')})`} />
      <rect x={IHS.x + 5} y={IHS.y + 5} width={IHS.w - 10} height={IHS.h - 10} rx="6" fill={`url(#${id('grain')})`} />
      <path className="ihs-glint" d={`M${IHS.x + 30} ${IHS.y + IHS.h - 5} L${IHS.x + 120} ${IHS.y + 5} H${IHS.x + 150} L${IHS.x + 60} ${IHS.y + IHS.h - 5} Z`} />

      <g className="etch">
        <text className="e-name" x={IHS.x + 24} y={IHS.y + 62}>{name.toUpperCase()}</text>
        <text className="e-line" x={IHS.x + 24} y={IHS.y + 80}>YP-0{n}  ·  FULL-STACK</text>
        <text className="e-line" x={IHS.x + 24} y={IHS.y + 92}>SERIES {n} OF 5  ·  REV A</text>
        <path className="e-rule" d={`M${IHS.x + 24} ${IHS.y + 106} H${IHS.x + IHS.w - 24}`} />
        <text className="e-small" x={IHS.x + 24} y={IHS.y + IHS.h - 36}>LOT 26W{n}41</text>
        <text className="e-small" x={IHS.x + 24} y={IHS.y + IHS.h - 24}>MADE IN INDIA</text>
        <g transform={`translate(${IHS.x + IHS.w - 76} ${IHS.y + IHS.h - 66})`}>
          {MATRIX.flatMap((row, r) => row.map((on, c) => on && <rect key={`${r}-${c}`} x={c * 4.4} y={r * 4.4} width="4" height="4" />))}
        </g>
      </g>
    </svg>
  )
}

const ROWS = [
  ['Web', 'React, TypeScript, JavaScript, Tailwind CSS and Vite', ['React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Vite']],
  ['Mobile', 'Flutter apps for store staff and shoppers', ['Flutter', 'Dart', 'Firebase']],
  ['Backend', 'Node.js, Express, REST APIs, JWT and role-based access', ['Node.js', 'Express', 'REST APIs', 'JWT', 'RBAC']],
  ['Data & cloud', 'MongoDB, PostgreSQL, MySQL, Firebase and AWS', ['MongoDB', 'PostgreSQL', 'MySQL', 'AWS']],
  ['Also', 'C++, C, Java, Python, Git and GitHub', ['C++', 'C', 'Java', 'Python', 'Git', 'GitHub']],
]

// The stack drawn like a technical plan. Each slab has an upright callout on a leader line, so the names always read;
// hover a slab, a callout or a row and that skill lights up while the rest recede.
const GLYPHS = '01<>/\\[]{}#%&*+=!?|_'
// text that glitches in: for half a second it flickers, a few letters corrupt and put themselves right, and a red and a cyan copy tear
// sideways through it in thin bands (the bands are drawn by the CSS on .gl); then it settles.
function Glitch({ text, on, delay = 0 }) {
  const [shown, setShown] = useState(text)
  const [live, setLive] = useState(false)
  useEffect(() => {
    if (!on || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(text); setLive(false); return undefined }
    const start = performance.now() + delay
    const length = 560
    let frame = 0
    let lastDraw = 0
    const tick = (now) => {
      const p = (now - start) / length
      if (p >= 1) { setShown(text); setLive(false); return }
      if (p >= 0 && now - lastDraw > 45) {
        lastDraw = now
        setLive(true)
        const chance = 0.5 * (1 - p) // the corruption dies down as it settles
        setShown([...text].map((ch) => (ch !== ' ' && Math.random() < chance ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : ch)).join(''))
      } else if (p < 0) setShown('\u00a0'.repeat(Math.max(1, text.length)))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [on, text, delay])
  return <span className={`gl${live ? ' go' : ''}`} data-t={shown} aria-label={text}>{shown}</span>
}

export default function Stack() {
  const sectionRef = useRef(null)
  const planRef = useRef(null)
  const lineRef = useRef(null)
  const [hover, setHover] = useState(null)

  // put each callout level with its slab, then draw the leader from the slab's corner to it
  const place = useCallback(() => {
    const plan = planRef.current
    if (!plan || plan.clientWidth < 700) return
    const box = plan.getBoundingClientRect()
    const pins = [...plan.querySelectorAll('.st-pin')]
    const calls = [...plan.querySelectorAll('.st-call')]
    const points = pins.map((pin, i) => {
      const r = pin.getBoundingClientRect()
      return { i, x: r.left - box.left, y: r.top - box.top }
    })
    // stack the labels by their real height, so an open one (with its tool tags) pushes the rest down instead of covering them
    const order = [...points].sort((a, b) => a.y - b.y)
    let next = 70
    order.forEach((pt) => {
      pt.top = Math.max(pt.y - 22, next)
      next = pt.top + calls[pt.i].offsetHeight + 12
    })
    const over = Math.max(0, next - 12 - (box.height - 24))
    const lx = box.width - 250
    const d = []
    points.forEach((pt) => {
      const top = pt.top - over
      calls[pt.i].style.transform = `translate(${lx}px, ${top}px)`
      d.push(`M${pt.x.toFixed(1)} ${pt.y.toFixed(1)} L${(pt.x + 36).toFixed(1)} ${(top + 22).toFixed(1)} L${lx - 6} ${(top + 22).toFixed(1)}`)
    })
    lineRef.current.querySelectorAll('path').forEach((path, i) => path.setAttribute('d', d[i]))
    lineRef.current.querySelectorAll('circle').forEach((dot, i) => {
      dot.setAttribute('cx', points[i].x)
      dot.setAttribute('cy', points[i].y)
    })
  }, [])

  useEffect(() => {
    const mm = gsap.matchMedia(sectionRef)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const root = sectionRef.current
      const rot = root.querySelector('[data-readout="rot"]')
      const gap = root.querySelector('[data-readout="gap"]')
      const model = gsap.timeline({
        scrollTrigger: {
          trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (self) => {
            const turn = self.progress
            rot.textContent = `${Math.round(60 * turn)}°`
            gap.textContent = `${Math.round(turn * 100)}%`
            place()
          },
        },
      })
      // the slabs begin standing upright and packed tight, like the leaves of one block turned a little to the left.
      // Scrolling leans the block back and fans the slabs apart until they lie as a spread-out stack seen from above.
      // The stage is held (sticky) while the turn plays, so the slabs finish fanning out before the page moves on; the short hold at the end lets them settle.
      model.fromTo('.st-model', { rotationY: -52, rotationX: 0, rotationZ: 0 }, { rotationY: 0, rotationX: 60, rotationZ: 10, ease: 'power1.inOut', duration: 1 }, 0)
      model.to({}, { duration: 0.2 }, 1)
      gsap.utils.toArray('.st-floor').forEach((floor, i, all) => {
        const mid = (all.length - 1) / 2
        // how far the slabs fan apart follows the size of the block, so a small block on a phone never spreads out of its box
        const fan = () => root.querySelector('.st-model').offsetWidth * 0.2
        model.fromTo(floor, { z: (mid - i) * 9 }, { z: () => (mid - i) * fan(), ease: 'power1.inOut', duration: 1 }, 0)
      })
      gsap.from('.st-rows > div', { autoAlpha: 0, y: 24, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.st-rows', start: 'top 85%' } })
    })
    window.addEventListener('resize', place)
    place()
    return () => {
      window.removeEventListener('resize', place)
      mm.revert()
    }
  }, [place])

  // the slab lifts and settles over about half a second: keep the callouts following it
  useEffect(() => {
    let frame = 0
    const end = performance.now() + 700
    const follow = () => {
      place()
      if (performance.now() < end) frame = requestAnimationFrame(follow)
    }
    frame = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(frame)
  }, [hover, place])

  // the voice of the readout: a Bumblebee-style radio chirp and servo whirr when it lights up, the servo folding back when it is let go
  const was = useRef(null)
  useEffect(() => {
    if (hover !== null) ai.bee(ROWS[hover][2].length)
    else if (was.current !== null) ai.beeOff()
    was.current = hover
  }, [hover])

  const on = (i) => ({
    onPointerEnter: () => setHover(i),
    onPointerLeave: () => setHover(null),
    onFocus: () => setHover(i),
    onBlur: () => setHover(null),
  })

  return (
    <section id="stack" className="st" ref={sectionRef}>
      <div className="st-stage">
        <div className="st-text">
          <div>
            <Label>Stack</Label>
            <Wipe lines={['One developer,', 'the whole', 'system']} />
          </div>
          <dl className="st-rows">
            {ROWS.map(([name, text], i) => (
              <div key={name} tabIndex={0} className={hover === i ? 'on' : ''} {...on(i)}>
                <dt><i>0{i + 1}</i>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className={`st-plan ${hover !== null ? 'has-on' : ''}`} ref={planRef}>
          <Cross />
          <div className="st-iso">
            <div className="st-model">
              {ROWS.map(([name], i) => (
                <div key={name} className={`st-floor ${hover === i ? 'on' : ''}`} aria-hidden="true" {...on(i)}>
                  <ChipArt name={name} n={i + 1} />
                  <i className="side t" /><i className="side b" /><i className="side l" /><i className="side r" />
                  <span className="st-pin" />
                  <b className="st-hud" />
                  <u />
                </div>
              ))}
            </div>
          </div>

          <svg className="st-lines" ref={lineRef} aria-hidden="true">
            {ROWS.map(([name], i) => (
              <g key={name} className={hover === i ? 'on' : ''}><path /><circle r="4" /></g>
            ))}
          </svg>
          {ROWS.map(([name, , tools], i) => (
            <div key={name} className={`st-call ${hover === i ? 'on' : ''}`} {...on(i)}>
              <p><i>0{i + 1}</i><Glitch text={name} on={hover === i} /></p>
              <ul>{tools.map((t, n) => <li key={t} style={{ '--n': n }}><Glitch text={t} on={hover === i} /></li>)}</ul>
            </div>
          ))}

          <div className="st-caption" aria-hidden="true">
            <img src="/logo.png" alt="" />
            <p><span>Plan</span><b>The full stack</b></p>
            <p><span>Floors</span><b>0{ROWS.length}</b></p>
            <p><span>Lean</span><b data-readout="rot">0°</b></p>
            <p><span>Exploded</span><b data-readout="gap">0%</b></p>
          </div>
        </div>
      </div>
    </section>
  )
}
