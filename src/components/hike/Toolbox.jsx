import { useEffect, useMemo, useRef, useState } from 'react'
import Matter from 'matter-js'
import * as THREE from 'three'
import { projects } from '../../data/portfolioData'
import { Wipe } from './blocks'
import { impact } from './sfx'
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

const { Engine, Bodies, Body, Composite, Constraint, Events, Query } = Matter
const THICK = 40 // how thick a brick is drawn, in pixels (the physics is one flat layer, so bricks never pass behind one another)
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


  // Physics is flat and cheap (Matter: one layer, so bricks can never fall behind one another). The picture is drawn by one small WebGL
  // scene: real slabs with thickness, light and perspective, a texture per brick, and a render only while something is moving.
  const paintRef = useRef(() => {})
  const stateRef = useRef(() => '')
  stateRef.current = (name) => (focus?.kind === 'project' ? (litTools?.has(name) ? 'lit' : 'dim') : focus?.kind === 'tool' && focus.name === name ? 'lit' : '')
  useEffect(() => { paintRef.current() }, [focus])

  useEffect(() => {
    const field = arenaRef.current
    if (calm()) return undefined
    field.classList.add('live')
    // how hard this machine can be pushed: a modest one (few cores, little memory) starts on the lightest settings, and any machine that cannot keep up steps down by itself
    let level = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4 ? 1 : 0
    const engine = Engine.create({ gravity: { x: 0, y: 1.25 }, positionIterations: 6, velocityIterations: 4 })
    const world = engine.world
    let W = field.clientWidth
    let H = field.clientHeight
    let walls = []
    let ceiling = null
    let started = false
    let frame = 0
    let last = 0
    let idle = 0
    let running = false
    let flip = false
    let slow = { n: 0, t: 0 }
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
      const body = Bodies.rectangle(w / 2 + 4 + ((i * 173) % Math.max(40, W - w - 8)), -h - i * 64, w, h, { restitution: 0.16, friction: 0.5, frictionStatic: 0.8, frictionAir: 0.02, density: 0.003, chamfer: { radius: 1 } })
      Body.setInertia(body, body.inertia * 3) // they turn over slowly, like heavy things, and come to rest flat
      Body.setAngle(body, (Math.random() - 0.5) * 0.5)
      return { el, body, w, h, name: el.dataset.name, tier: Number(el.dataset.tier), yaw: 0, pitch: 0 }
    })

    // ── the picture ── (built the first time the box is on screen, so it does not hold a graphics context while it is far down the page)
    let gl = null
    const initGL = () => {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: level === 0, alpha: true, powerPreference: 'low-power', depth: true, stencil: false })
      const ratio = () => (level === 0 ? Math.min(window.devicePixelRatio || 1, 1.5) : level === 1 ? 1 : 0.8)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      renderer.setPixelRatio(ratio())
      renderer.domElement.className = 'tb-gl'
      field.appendChild(renderer.domElement)
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(26, 1, 10, 6000)
      // no lights at all: every face is a flat colour already shaded (top light, sides darker), which is the cheapest thing a GPU can draw
      const geo = new THREE.BoxGeometry(1, 1, 1)
      const css = () => { const s = getComputedStyle(field); return { ink: s.getPropertyValue('--ink').trim() || '#efeee9', paper: s.getPropertyValue('--paper').trim() || '#121210', hot: s.getPropertyValue('--hot').trim() || '#c8ff00', blk: s.getPropertyValue('--blk').trim() || '#121210' } }
      const aniso = renderer.capabilities.getMaxAnisotropy()
      // one brick's face: the same design as the flat brick, drawn onto a small canvas
      const drawFace = (piece, state, c) => {
        const { w, h, name, tier, tex } = piece
        const ctx = tex.image.getContext('2d')
        const k = tex.image.width / w
        ctx.setTransform(k, 0, 0, k, 0, 0)
        const lit = state === 'lit'
        const bg = lit ? c.hot : tier === 4 ? c.hot : tier === 3 ? c.ink : '#121210'
        const fg = lit || tier === 4 ? c.blk : tier === 3 ? c.paper : c.ink
        const line = lit ? c.hot : tier >= 1 ? c.ink : 'rgba(239,238,233,0.55)'
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
        if (tier === 2 && !lit) { ctx.fillStyle = 'rgba(239,238,233,0.1)'; ctx.fillRect(0, 0, w, h) }
        ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1)
        const big = w > 130
        ctx.fillStyle = fg
        ctx.font = `500 ${big ? 20 : 16}px 'Inter Tight', Arial, sans-serif`
        ctx.textBaseline = 'alphabetic'
        ctx.fillText(name, big ? 12 : 10, h - (big ? 12 : 10))
        if (piece.used) { ctx.font = `500 ${big ? 11 : 10}px 'Inter Tight', Arial, sans-serif`; ctx.globalAlpha = 0.75; ctx.textAlign = 'right'; ctx.fillText(`×${piece.used}`, w - (big ? 12 : 9), big ? 20 : 17); ctx.textAlign = 'left'; ctx.globalAlpha = 1 }
        if (state === 'dim') { ctx.fillStyle = 'rgba(18,18,16,0.66)'; ctx.fillRect(0, 0, w, h) }
        tex.needsUpdate = true
        // the sides take their colour from the face, a little lighter or darker
        const side = new THREE.Color(bg).lerp(new THREE.Color(lit || tier >= 3 ? bg : c.ink), lit || tier >= 3 ? 0 : 0.1)
        const k2 = state === 'dim' ? 0.45 : tier >= 3 || lit ? 0.78 : 1
        const m = piece.mats
        m.t.color.copy(side).multiplyScalar(1.25 * k2)
        m.r.color.copy(side).multiplyScalar(0.8 * k2)
        m.l.color.copy(side).multiplyScalar(0.62 * k2)
        m.b.color.copy(side).multiplyScalar(0.45 * k2)
        m.k.color.copy(side).multiplyScalar(0.5 * k2)
      }
      const colours = css()
      for (const piece of pieces) {
        piece.used = Number(piece.el.dataset.used) || 0
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(piece.w * dpr * (level === 0 ? 1.4 : 1.1))
        canvas.height = Math.round(piece.h * dpr * (level === 0 ? 1.4 : 1.1))
        const tex = new THREE.CanvasTexture(canvas)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = aniso
        piece.tex = tex
        const flat = () => new THREE.MeshBasicMaterial({ color: 0x222222 })
        piece.mats = { r: flat(), l: flat(), t: flat(), b: flat(), k: flat() }
        piece.faceMat = new THREE.MeshBasicMaterial({ map: tex })
        const mesh = new THREE.Mesh(geo, [piece.mats.r, piece.mats.l, piece.mats.t, piece.mats.b, piece.faceMat, piece.mats.k])
        mesh.matrixAutoUpdate = true
        mesh.scale.set(piece.w, piece.h, THICK)
        mesh.visible = false
        scene.add(mesh)
        piece.mesh = mesh
        drawFace(piece, '', colours)
      }
      const size = () => {
        renderer.setSize(W, H, false)
        renderer.domElement.style.width = `${W}px`
        renderer.domElement.style.height = `${H}px`
        camera.aspect = W / H
        camera.position.z = (H / 2) / Math.tan((camera.fov * Math.PI) / 360) // the flat layer maps one to one onto the screen
        camera.updateProjectionMatrix()
      }
      size()
      const render = () => {
        for (const p of pieces) {
          const { body, mesh } = p
          mesh.visible = true
          // a heavy slab leans into its motion a little and rights itself: that is what makes it read as solid
          const vx = body.velocity.x, vy = body.velocity.y
          p.yaw += (Math.max(-0.5, Math.min(0.5, vx * 0.05)) - p.yaw) * 0.12
          p.pitch += (Math.max(-0.4, Math.min(0.4, -vy * 0.025)) - p.pitch) * 0.12
          mesh.position.set(body.position.x - W / 2, H / 2 - body.position.y, 0)
          mesh.rotation.set(0.16 + p.pitch, p.yaw, -body.angle, 'ZYX')
        }
        renderer.render(scene, camera)
      }
      gl = {
        render, size,
        paint: () => { const c = css(); for (const p of pieces) drawFace(p, stateRef.current(p.name), c); render() },
        setRatio: () => { renderer.setPixelRatio(ratio()); size() },
        dispose: () => { pieces.forEach((p) => { p.tex.dispose(); Object.values(p.mats).forEach((m) => m.dispose()); p.faceMat.dispose() }); geo.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove() },
      }
      field.classList.add('gl')
      // if the browser takes the graphics context away (too many on the page), the flat bricks come back at once instead of nothing
      renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); field.classList.remove('gl'); gl = null })
      // the fonts may arrive after the first drawing
      document.fonts?.ready.then(() => gl && gl.paint())
    } catch {
      gl = null // no WebGL: the flat bricks are shown as they always were
      field.classList.remove('gl')
    }
    }
    paintRef.current = () => { if (gl) gl.paint() }

    Events.on(engine, 'collisionStart', ({ pairs }) => {
      for (const { bodyA, bodyB, collision } of pairs) {
        const n = collision.normal
        const along = Math.abs((bodyA.velocity.x - bodyB.velocity.x) * n.x + (bodyA.velocity.y - bodyB.velocity.y) * n.y)
        if (along < 1.4) continue
        const moving = [bodyA, bodyB].filter((b) => !b.isStatic)
        impact(Math.min(1, along / 20), Math.max(...moving.map((b) => b.area)) / 4200, moving.length === 2)
      }
    })

    const wake = () => { idle = 0; if (!running && started && visible) { running = true; last = 0; frame = requestAnimationFrame(draw) } }
    let visible = false
    shakeRef.current = () => { pieces.forEach(({ body }) => Body.setVelocity(body, { x: (Math.random() - 0.5) * 24, y: -10 - Math.random() * 20 })); wake() }
    // the pointer is worked out in code (which brick is under it), so no element has to follow each brick around the page
    const bodies = pieces.map((p) => p.body)
    const owner = new Map(pieces.map((p) => [p.body.id, p]))
    const pick = (p) => { const hit = Query.point(bodies, p)[0]; return hit ? owner.get(hit.id) : null }
    let held = null
    let hover = ''
    const local = (e) => { const r = field.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const down = (e) => {
      if (held || e.button > 0) return
      const p = local(e)
      const piece = pick(p)
      if (!piece) return
      const spring = Constraint.create({ pointA: p, bodyB: piece.body, pointB: { x: p.x - piece.body.position.x, y: p.y - piece.body.position.y }, stiffness: 0.14, damping: 0.16, length: 0 })
      Composite.add(world, spring)
      held = { spring, piece, at: performance.now(), from: p }
      piece.el.classList.add('held')
      field.style.cursor = 'grabbing'
      try { field.setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
      setFocus({ kind: 'tool', name: piece.name })
      wake()
    }
    const move = (e) => {
      const p = local(e)
      if (!held) {
        const over = pick(p)
        field.style.cursor = over ? 'grab' : ''
        if (over && over.name !== hover) { hover = over.name; setFocus({ kind: 'tool', name: over.name }) }
        // a breath of wind: bricks near the pointer are pushed gently away as it sweeps through the pile
        let pushed = false
        for (const { body } of pieces) {
          const dx = body.position.x - p.x
          const dy = body.position.y - p.y
          const d = Math.hypot(dx, dy)
          if (d < 130 && d > 1) { pushed = true; Body.applyForce(body, body.position, { x: (dx / d) * 0.0042 * (1 - d / 130), y: (dy / d) * 0.0042 * (1 - d / 130) - 0.0012 }) }
        }
        if (pushed) wake()
        return
      }
      held.spring.pointA = { x: Math.min(W - 16, Math.max(16, p.x)), y: Math.min(H - 16, Math.max(16, p.y)) }
      wake()
    }
    const up = (e) => {
      if (!held) return
      Composite.remove(world, held.spring)
      held.piece.el.classList.remove('held')
      field.style.cursor = ''
      const p = local(e)
      if (performance.now() - held.at < 260 && Math.hypot(p.x - held.from.x, p.y - held.from.y) < 6) Body.setVelocity(held.piece.body, { x: (Math.random() - 0.5) * 5, y: -10 })
      held = null
      wake()
    }
    field.addEventListener('pointerdown', down)
    field.addEventListener('pointerup', up)
    field.addEventListener('pointercancel', up)
    field.addEventListener('pointermove', move)

    function draw(now) {
      const dt = last ? now - last : 16
      Engine.update(engine, Math.min(32, dt))
      last = now
      let calmNow = !held
      for (const piece of pieces) {
        const { el, body, w, h } = piece
        if (body.position.x < -80 || body.position.x > W + 80 || body.position.y > H + 120 || body.position.y < -1500) {
          Body.setPosition(body, { x: 80 + Math.random() * Math.max(10, W - 160), y: -60 })
          Body.setVelocity(body, { x: 0, y: 0 })
          Body.setAngularVelocity(body, 0)
        }
        if (Math.abs(body.velocity.x) + Math.abs(body.velocity.y) > 0.12 || Math.abs(body.angularVelocity) > 0.006) calmNow = false
        // only the flat fallback needs an element to follow each brick; the 3D picture does not touch the page at all
        if (!gl) el.style.transform = `translate(${(body.position.x - w / 2).toFixed(1)}px, ${(body.position.y - h / 2).toFixed(1)}px) rotate(${body.angle.toFixed(4)}rad)`
      }
      // on a modest machine the picture is drawn every other frame (the physics still runs every frame, so motion stays true)
      flip = !flip
      if (gl && (level === 0 || flip || calmNow)) gl.render()
      // if frames are taking too long, step down a level: smaller picture, then softer edges
      if (!calmNow && level < 2) {
        slow.n++
        slow.t += dt
        if (slow.n >= 40) {
          if (slow.t / slow.n > 24) { level++; gl?.setRatio() }
          slow = { n: 0, t: 0 }
        }
      } else slow = { n: 0, t: 0 }
      // nothing is moving: stop drawing altogether until something is touched
      idle = calmNow && started ? idle + 1 : 0
      if (idle > 60 && ceiling) { running = false; return }
      frame = requestAnimationFrame(draw)
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      running = false
      last = 0
      visible = entry.isIntersecting
      if (!visible) return
      if (!started) {
        started = true
        // measure again now: when the page was first built the box may not have had its size yet
        W = field.clientWidth
        H = field.clientHeight
        buildWalls()
        pieces.forEach(({ body, w, h }, i) => Body.setPosition(body, { x: w / 2 + 4 + ((i * 173) % Math.max(40, W - w - 8)), y: -h - i * 64 }))
        initGL()
        Composite.add(world, pieces.map((p) => p.body))
        setTimeout(() => { ceiling = wall(W / 2, -200, W * 4, 400); Composite.add(world, ceiling) }, 3400)
      }
      wake()
    }, { threshold: 0.25 })
    observer.observe(field)
    const resized = new ResizeObserver(() => {
      W = field.clientWidth
      H = field.clientHeight
      buildWalls()
      gl?.size()
      pieces.forEach(({ body, w }) => { if (body.position.x > W - w / 2) Body.setPosition(body, { x: W - w / 2 - 2, y: body.position.y }) })
      wake()
    })
    resized.observe(field)
    return () => {
      observer.disconnect(); resized.disconnect(); cancelAnimationFrame(frame)
      Composite.clear(world, false); Engine.clear(engine)
      field.removeEventListener('pointermove', move)
      field.removeEventListener('pointerdown', down)
      field.removeEventListener('pointerup', up)
      field.removeEventListener('pointercancel', up)
      field.style.cursor = ''
      pieces.forEach((p) => { p.el.style.transform = '' })
      gl?.dispose()
      field.classList.remove('live', 'gl')
      paintRef.current = () => {}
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
    <section id="toolbox" className="tb">
      <div className="tb-head">
        <div>
          <Wipe lines={['Toolbox']} />
        </div>
        <div className="tb-right">
          <button type="button" className="tb-shake" onClick={(e) => {
            shakeRef.current()
            const el = e.currentTarget
            el.classList.remove('go'); void el.offsetWidth; el.classList.add('go')
          }}>
            <span className="l">Shake the box</span>
            <span className="ic" aria-hidden="true"><i /><i /><i /><i /></span>
          </button>
          <div className="tb-read" aria-live="polite">
            <b key={readout[0] + readout[1]}>{readout[0]}</b>
            <p key={readout[1]}>{readout[1]}</p>
          </div>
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
                data-name={name} data-tier={Math.min(used.length, 4)} data-used={used.length}
                onPointerEnter={() => setFocus({ kind: 'tool', name })}
                onFocus={() => setFocus({ kind: 'tool', name })}
                onPointerDown={() => setFocus({ kind: 'tool', name })}
              >
                <span className="nm">{name}</span>
                {used.length > 0 && <span className="x" aria-hidden="true">×{used.length}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
