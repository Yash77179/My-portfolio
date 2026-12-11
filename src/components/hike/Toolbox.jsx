import { useEffect, useMemo, useRef, useState } from 'react'
import Matter from 'matter-js'
import { projects } from '../../data/portfolioData'
import { Label, Wipe } from './blocks'
import './toolbox.css'

// The tools every visit starts with: [name, words to look for in a project's own text].
// Anything a project lists in its `stack` that is not covered here is added automatically, so a new project needs no change in this file.
const BASE = [
  ['React', ['React']], ['TypeScript', ['TypeScript']], ['JavaScript', ['JavaScript']], ['Tailwind', ['Tailwind']], ['Vite', ['Vite']],
  ['Flutter', ['Flutter']], ['Node.js', ['Node.js']], ['Express', ['Express']], ['Django', ['Django']], ['JWT', ['JWT']],
  ['MongoDB', ['MongoDB']], ['PostgreSQL', ['PostgreSQL']], ['Firebase', ['Firebase']], ['AWS', ['AWS']], ['MySQL', ['MySQL']],
  ['GSAP', ['GSAP']], ['Three.js', ['Three.js']], ['C++', []], ['C', []], ['Java', []], ['Python', []], ['Git', []], ['GitHub', []],
]
// this portfolio is a project too, and its stack can be checked in the code
const OWN = { title: 'This portfolio', text: 'React Vite Tailwind GSAP Three.js JavaScript' }

const { Engine, Bodies, Body, Composite, Constraint } = Matter
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const two = (n) => String(n).padStart(2, '0')
const rx = (w) => new RegExp(`(^|[^A-Za-z])${w.replace(/[.+/]/g, '\\$&')}([^A-Za-z]|$)`, 'i')

// Toolbox: heavy bricks that fall into a box. Each brick is a tool and carries one square per project that used it.
// Bigger brick = more projects. Pick them up and throw them. Point at a project and its bricks fill.
export default function Toolbox() {
  const arenaRef = useRef(null)
  const shakeRef = useRef(() => {})
  const [focus, setFocus] = useState(null) // { kind: 'tool' | 'project', name }

  const { names, tools, usage, kit } = useMemo(() => {
    const pool = [...projects.map((p) => ({ title: p.title, stack: p.stack || [], text: JSON.stringify([p.stack, p.notes, p.ecosystem, p.solutionList]) })), { ...OWN, stack: [] }]
    const list = [...BASE]
    for (const project of pool) {
      for (const item of project.stack) {
        if (!list.some(([, words]) => words.some((w) => rx(w).test(item)))) list.push([item, [item]])
      }
    }
    const use = Object.fromEntries(list.map(([name, words]) => [name, words.length ? pool.filter((p) => words.some((w) => rx(w).test(p.text))).map((p) => p.title) : []]))
    const sorted = list.map(([n]) => n).sort((a, b) => use[b].length - use[a].length) // most used first, stable otherwise
    const kitMap = Object.fromEntries(pool.map((p) => [p.title, sorted.filter((n) => use[n].includes(p.title))]))
    return { names: pool.map((p) => p.title), tools: sorted, usage: use, kit: kitMap }
  }, [])


  useEffect(() => {
    const field = arenaRef.current
    if (calm()) return undefined
    field.classList.add('live')
    const engine = Engine.create({ gravity: { x: 0, y: 1.25 }, positionIterations: 10, velocityIterations: 8 })
    const world = engine.world
    let W = field.clientWidth
    let H = field.clientHeight
    let walls = []
    let ceiling = null
    let started = false
    let frame = 0
    let last = 0
    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.6, restitution: 0.15 })
    const buildWalls = () => {
      Composite.remove(world, walls)
      const t = 400
      walls = [wall(W / 2, H + t / 2, W * 4, t), wall(-t / 2, H / 2 - 600, t, H * 4), wall(W + t / 2, H / 2 - 600, t, H * 4)]
      Composite.add(world, walls)
      if (ceiling) { Composite.remove(world, ceiling); ceiling = wall(W / 2, -t / 2, W * 4, t); Composite.add(world, ceiling) }
    }
    buildWalls()
    const pieces = [...field.querySelectorAll('.tb-chip')].map((el, i) => {
      const w = el.offsetWidth
      const h = el.offsetHeight
      const body = Bodies.rectangle(w / 2 + 4 + ((i * 173) % Math.max(40, W - w - 8)), -h - i * 64, w, h, { restitution: 0.16, friction: 0.5, frictionStatic: 0.8, frictionAir: 0.02, density: 0.003, inertia: Infinity })
      return { el, body, w, h }
    })
    const byEl = new Map(pieces.map((p) => [p.el, p]))
    shakeRef.current = () => pieces.forEach(({ body }) => Body.setVelocity(body, { x: (Math.random() - 0.5) * 24, y: -10 - Math.random() * 20 }))
    let held = null
    const local = (e) => { const r = field.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const down = (e) => {
      const piece = byEl.get(e.currentTarget)
      if (!piece || held) return
      const p = local(e)
      const spring = Constraint.create({ pointA: p, bodyB: piece.body, pointB: { x: p.x - piece.body.position.x, y: p.y - piece.body.position.y }, stiffness: 0.14, damping: 0.16, length: 0 })
      Composite.add(world, spring)
      held = { spring, piece, at: performance.now(), from: p }
      piece.el.classList.add('held')
      piece.el.setPointerCapture(e.pointerId)
    }
    const move = (e) => {
      if (!held) return
      const p = local(e)
      held.spring.pointA = { x: Math.min(W - 16, Math.max(16, p.x)), y: Math.min(H - 16, Math.max(16, p.y)) }
    }
    const up = (e) => {
      if (!held) return
      Composite.remove(world, held.spring)
      held.piece.el.classList.remove('held')
      const p = local(e)
      if (performance.now() - held.at < 260 && Math.hypot(p.x - held.from.x, p.y - held.from.y) < 6) Body.setVelocity(held.piece.body, { x: (Math.random() - 0.5) * 5, y: -10 })
      held = null
    }
    pieces.forEach((p) => { p.el.addEventListener('pointerdown', down); p.el.addEventListener('pointerup', up); p.el.addEventListener('pointercancel', up) })
    field.addEventListener('pointermove', move)
    const draw = (now) => {
      Engine.update(engine, Math.min(32, last ? now - last : 16))
      last = now
      for (const { el, body, w, h } of pieces) {
        if (body.position.x < -80 || body.position.x > W + 80 || body.position.y > H + 120 || body.position.y < -1500) {
          Body.setPosition(body, { x: 80 + Math.random() * Math.max(10, W - 160), y: -60 })
          Body.setVelocity(body, { x: 0, y: 0 })
        }
        el.style.transform = `translate(${Math.round(body.position.x - w / 2)}px, ${Math.round(body.position.y - h / 2)}px)`
      }
      frame = requestAnimationFrame(draw)
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (!entry.isIntersecting) return
      if (!started) {
        started = true
        Composite.add(world, pieces.map((p) => p.body))
        setTimeout(() => { ceiling = wall(W / 2, -200, W * 4, 400); Composite.add(world, ceiling) }, 3400)
      }
      frame = requestAnimationFrame(draw)
    }, { threshold: 0.25 })
    observer.observe(field)
    const resized = new ResizeObserver(() => {
      W = field.clientWidth
      H = field.clientHeight
      buildWalls()
      pieces.forEach(({ body, w }) => { if (body.position.x > W - w / 2) Body.setPosition(body, { x: W - w / 2 - 2, y: body.position.y }) })
    })
    resized.observe(field)
    return () => {
      observer.disconnect(); resized.disconnect(); cancelAnimationFrame(frame)
      Composite.clear(world, false); Engine.clear(engine)
      field.removeEventListener('pointermove', move)
      pieces.forEach((p) => { p.el.removeEventListener('pointerdown', down); p.el.removeEventListener('pointerup', up); p.el.removeEventListener('pointercancel', up); p.el.style.transform = '' })
      field.classList.remove('live')
      shakeRef.current = () => {}
    }
  }, [])

  const cols = 5
  const litTools = focus?.kind === 'project' ? new Set(kit[focus.name]) : focus?.kind === 'tool' ? new Set([focus.name]) : null
  const litProjects = focus?.kind === 'tool' ? new Set(usage[focus.name]) : focus?.kind === 'project' ? new Set([focus.name]) : null

  const readout = focus?.kind === 'tool'
    ? [two(usage[focus.name].length), usage[focus.name].length ? `of ${two(names.length)} projects use ${focus.name}` : `${focus.name} is part of the everyday toolkit`]
    : focus?.kind === 'project'
      ? [two(kit[focus.name].length), `tools in ${focus.name}`]
      : [two(tools.filter((n) => usage[n].length).length), `tools shipped across ${two(names.length)} projects`]

  return (
    <section className="tb">
      <div className="tb-head">
        <div>
          <Label>Toolbox</Label>
          <Wipe lines={['What I build', 'with.']} />
        </div>
        <div className="tb-read" aria-live="polite">
          <b key={readout[0] + readout[1]}>{readout[0]}</b>
          <p key={readout[1]}>{readout[1]}</p>
        </div>
      </div>

      <ol className="tb-key" onPointerLeave={() => setFocus(null)}>
        {names.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              className={litProjects?.has(name) ? 'on' : ''}
              onPointerEnter={() => setFocus({ kind: 'project', name })}
              onFocus={() => setFocus({ kind: 'project', name })}
              onBlur={() => setFocus(null)}
              onClick={() => setFocus((f) => (f?.kind === 'project' && f.name === name ? null : { kind: 'project', name }))}
            >
              <span className="n">{two(i + 1)}</span>
              <span className="t">{name}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="tb-field" onPointerLeave={() => setFocus(null)}>
        <div className="tb-arena" ref={arenaRef}>
          {tools.map((name) => {
            const used = usage[name]
            const state = focus?.kind === 'project' ? (litTools.has(name) ? 'lit' : 'dim') : focus?.kind === 'tool' && focus.name === name ? 'lit' : ''
            return (
              <button
                key={name}
                type="button"
                className={`tb-chip t${Math.min(used.length, 4)} ${state}`}
                onPointerEnter={() => setFocus({ kind: 'tool', name })}
                onFocus={() => setFocus({ kind: 'tool', name })}
                onPointerDown={() => setFocus({ kind: 'tool', name })}
              >
                <span className="nm">{name}</span>
                <span className="sq" aria-hidden="true">{names.map((p) => <i key={p} className={used.includes(p) ? 'y' : ''} />)}</span>
              </button>
            )
          })}
        </div>
        <button type="button" className="tb-shake" onClick={(e) => {
          shakeRef.current()
          const el = e.currentTarget
          el.classList.remove('go'); void el.offsetWidth; el.classList.add('go')
        }}>
          <span className="l">Shake the box</span>
          <span className="ic" aria-hidden="true"><i /><i /><i /><i /></span>
        </button>
      </div>
    </section>
  )
}
