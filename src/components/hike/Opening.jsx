import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './opening.css'

gsap.registerPlugin(ScrollTrigger)

// the three pieces of the Y logo, traced from the logo file
const PIECE_D = [
  'M360 312 H515 Q555 312 573 348 L635 468 L556 608 Q528 602 512 575 Z',
  'M945 312 H808 Q752 312 728 356 L580 675 L762 580 Q800 560 822 523 Z',
  'M580 675 L772 615 L663 810 Q634 862 580 862 H460 Z',
]
const PIECES = PIECE_D.map((d) => new Path2D(d))
// the outline of each piece as a ring of points, so the letter can flow and bend (made on first use)
let RINGS = null
const rings = () => {
  if (RINGS) return RINGS
  RINGS = PIECE_D.map((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', d)
    const length = path.getTotalLength()
    const n = Math.max(32, Math.ceil(length / 5))
    return Array.from({ length: n }, (_, i) => { const pt = path.getPointAtLength((length * i) / n); return [pt.x, pt.y] })
  })
  return RINGS
}
const CX = 650
const CY = 700

// The opening: a coral sheet with the Y cut out of it. Scrolling flies through the letter into the photo.
export default function Opening() {
  const rootRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const look = { zoom: 1, grow: 1, alpha: 1 }
    // the living letter: a slow liquid flow along its edge, a bulge and ripples where the pointer is, and a 3D tilt toward the pointer
    const fx = { t: 0, on: 0, onTo: 0, lx: CX, ly: CY, tx: 0, ty: 0, tilt: [0, 0], tiltTo: [0, 0], live: false }
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio, 1.5)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--hot').trim() || '#ff5a45'
      ctx.fillRect(0, 0, w, h)
      // logo units to pixels: the letter (about 485 x 550 units) sits inside the box the four rules make, with air around it,
      // and the middle of the letter is the middle of the screen
      const k = Math.min(h / 1250, (w * 0.5) / 485) * 1.12
      const s = look.zoom
      const g = look.grow
      // zoom from a point inside the lower stroke; grow settles the letter in at the start
      ctx.translate(w / 2 + (650 - 652) * k, h / 2 + (700 - 587) * k)
      ctx.scale(k * s * g, k * s * g)
      ctx.translate(-650, -700)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = look.alpha
      if (fx.live && look.zoom < 1.06) {
        const R = 190
        const tilt = fx.tilt
        ctx.beginPath()
        rings().forEach((ring) => {
          const pts = ring.map(([x, y]) => {
            // slow flow along the edge, always on
            let wx = x + Math.sin(y * 0.014 + fx.t * 1.15) * 5 + Math.sin(x * 0.021 - fx.t * 0.8) * 3
            let wy = y + Math.cos(x * 0.012 + fx.t * 0.95) * 5 + Math.cos(y * 0.019 - fx.t * 0.7) * 3
            // the pointer pulls the edge toward it, with ripples running outward from it
            const dx = fx.lx - wx
            const dy = fx.ly - wy
            const d = Math.hypot(dx, dy)
            const near = Math.exp(-((d / R) ** 2)) * fx.on
            wx += dx * 0.36 * near + (d ? (-dx / d) * Math.sin(d * 0.075 - fx.t * 7) * 18 * near : 0)
            wy += dy * 0.36 * near + (d ? (-dy / d) * Math.sin(d * 0.075 - fx.t * 7) * 18 * near : 0)
            // 3D: lean toward the pointer with a little perspective
            const rx = wx - CX
            const ry = wy - CY
            const z = rx * tilt[0] * 1.5 - ry * tilt[1] * 1.5
            const f = 1 / (1 - z / 1100)
            return [CX + rx * f + tilt[0] * 44, CY + ry * f + tilt[1] * 44]
          })
          const n = pts.length
          const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
          const start = mid(pts[n - 1], pts[0])
          ctx.moveTo(start[0], start[1])
          for (let i = 0; i < n; i++) {
            const m = mid(pts[i], pts[(i + 1) % n])
            ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1])
          }
          ctx.closePath()
        })
        ctx.fill()
      } else {
        PIECES.forEach((piece) => ctx.fill(piece))
      }
      ctx.globalAlpha = 1
    }
    draw()
    window.addEventListener('resize', draw)

    const mm = gsap.matchMedia(rootRef)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const header = document.querySelectorAll('#hike .top, #hike .brand')
      const root = rootRef.current

      // pointer: where it is in the letter's own units, and how far from the middle of the screen (for the tilt and the photo's depth)
      const move = (e) => {
        if (look.zoom > 1.06) return
        const box = canvas.getBoundingClientRect()
        const w = box.width
        const h = box.height
        const k = Math.min(h / 1250, (w * 0.5) / 485) * 1.12
        const sc = k * look.zoom * look.grow
        fx.lx = (e.clientX - box.left - (w / 2 + (650 - 652) * k)) / sc + CX
        fx.ly = (e.clientY - box.top - (h / 2 + (700 - 587) * k)) / sc + CY
        fx.onTo = 1
        fx.tiltTo = [((e.clientX - box.left) / w - 0.5) * 2, ((e.clientY - box.top) / h - 0.5) * 2]
      }
      const leave = () => { fx.onTo = 0; fx.tiltTo = [0, 0] }
      root.addEventListener('pointermove', move)
      root.addEventListener('pointerleave', leave)
      fx.live = true
      let raf = 0
      const t0 = performance.now()
      const loop = (now) => {
        raf = requestAnimationFrame(loop)
        if (document.hidden) return
        if (look.zoom > 1.06) {
          if (fx.on || fx.tilt[0] || fx.tilt[1]) { fx.on = 0; fx.tilt = [0, 0]; root.style.setProperty('--px', '0'); root.style.setProperty('--py', '0') }
          return
        }
        fx.t = (now - t0) / 1000
        fx.on += (fx.onTo - fx.on) * 0.1
        fx.tilt = [fx.tilt[0] + (fx.tiltTo[0] - fx.tilt[0]) * 0.07, fx.tilt[1] + (fx.tiltTo[1] - fx.tilt[1]) * 0.07]
        root.style.setProperty('--px', (-fx.tilt[0] * 16).toFixed(2))
        root.style.setProperty('--py', (-fx.tilt[1] * 12).toFixed(2))
        draw()
      }
      raf = requestAnimationFrame(loop)

      // arrival: rules draw, the letter settles, words rise
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('.op-lines i:nth-child(odd)', { scaleY: 0, duration: 1.4, stagger: 0.1 }, 0)
        .from('.op-lines i:nth-child(even)', { scaleX: 0, duration: 1.4, stagger: 0.1 }, 0.1)
        .fromTo(look, { grow: 0.7, alpha: 0 }, { grow: 1, alpha: 1, duration: 1.4, onUpdate: draw }, 0.2)
        .from('.op-copy .mask > span', { yPercent: 110, duration: 1.1, stagger: 0.08 }, 0.4)

      gsap.timeline({ scrollTrigger: { trigger: rootRef.current, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } })
        .to('.op-copy, .op-lines', { autoAlpha: 0, duration: 0.18 }, 0)
        // grow from a point inside the lower stroke, so solid letter ends up covering the screen
        .fromTo(look, { zoom: 1 }, { zoom: 55, ease: 'power3.in', duration: 1, onUpdate: draw }, 0)
        .to('.op-sheet', { autoAlpha: 0, duration: 0.15 }, 0.85)
        .fromTo('.op-photo > img', { scale: 1.18 }, { scale: 1.02, ease: 'power1.out', duration: 1.2 }, 0)
        // softening is a crossfade to pre-blurred copies of the same two layers, so nothing has to blur live
        .fromTo('.op-photo > .soft', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 1.15)
        .fromTo('.op-card', { yPercent: 105 }, { yPercent: 0, duration: 0.3, ease: 'power2.out' }, 1)
        .fromTo('.op-chapters li', { yPercent: 101 }, { yPercent: 0, duration: 0.3, stagger: 0.08, ease: 'power2.out' }, 1.05)
        // the outline is there from the start, in ink on the sheet, and turns pale over the photograph
        .to('.op-frame', { borderColor: 'rgba(239, 238, 234, 0.35)', duration: 0.15 }, 0.85)
        .fromTo(header, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, 1)
        .to({}, { duration: 0.25 })
      return () => {
        fx.live = false
        cancelAnimationFrame(raf)
        root.removeEventListener('pointermove', move)
        root.removeEventListener('pointerleave', leave)
      }
    })
    return () => {
      window.removeEventListener('resize', draw)
      mm.revert()
    }
  }, [])

  return (
    <section className="op" ref={rootRef}>
      <div className="op-pin">
        {/* forest, then the name, then the cut-out in front of the name: one picture */}
        <div className="op-photo">
          <img src="/hike/rock-1600.webp" alt="Yash resting on a rock in a sunlit forest" />
          <img className="soft" src="/hike/rock-soft-1600.webp" alt="" />
          <p className="op-giant" aria-hidden="true"><span>Yash</span> <span>Patil</span></p>
          <img src="/hike/rock-person-1600.webp" alt="" />
          <img className="soft" src="/hike/rock-person-soft-1600.webp" alt="" />
          <div className="crt" aria-hidden="true"><i /></div>
        </div>
        <h1 className="sr-only">Yash Patil, full-stack developer</h1>

        <i className="op-frame" aria-hidden="true" />
        <div className="op-card">
          <div>
            <h2>I build web and mobile products, from the interface to the database.</h2>
            <p>Full-stack developer · web &amp; mobile</p>
          </div>
          <img src="/logo.png" alt="" />
        </div>
        <ul className="op-chapters">
          <li><b>Base camp</b>2020 — 2023</li>
          <li><b>The climb</b>2024 — 2025</li>
          <li><b>Summit</b>2026 — Today</li>
        </ul>

        <canvas className="op-sheet" ref={canvasRef} aria-hidden="true" />
        <div className="op-lines" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="op-copy">
          <p className="a"><span className="mask"><span>Full-stack</span></span><span className="mask"><span>developer</span></span></p>
          <p className="b"><span className="mask"><span>Web &amp; mobile products,</span></span><span className="mask"><span>interface to database.</span></span></p>
          <p className="c"><span className="mask"><span>Scroll to enter ↓</span></span></p>
        </div>
      </div>
    </section>
  )
}
