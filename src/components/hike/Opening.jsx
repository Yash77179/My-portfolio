import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './opening.css'

gsap.registerPlugin(ScrollTrigger)

// the three pieces of the Y logo, traced from the logo file
const PIECES = [
  'M360 312 H515 Q555 312 573 348 L635 468 L556 608 Q528 602 512 575 Z',
  'M945 312 H808 Q752 312 728 356 L580 675 L762 580 Q800 560 822 523 Z',
  'M580 675 L772 615 L663 810 Q634 862 580 862 H460 Z',
].map((d) => new Path2D(d))

// The opening: a coral sheet with the Y cut out of it. Scrolling flies through the letter into the photo.
export default function Opening() {
  const rootRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const look = { zoom: 1, grow: 1, alpha: 1 }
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
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--hot').trim() || '#c6ff1a'
      ctx.fillRect(0, 0, w, h)
      // logo units to pixels: the letter (about 485 x 550 units) sits inside the box the four rules make, with air around it,
      // and the middle of the letter is the middle of the screen
      const k = Math.min(h / 1250, (w * 0.5) / 485)
      const s = look.zoom
      const g = look.grow
      // zoom from a point inside the lower stroke; grow settles the letter in at the start
      ctx.translate(w / 2 + (650 - 652) * k, h / 2 + (700 - 587) * k)
      ctx.scale(k * s * g, k * s * g)
      ctx.translate(-650, -700)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = look.alpha
      PIECES.forEach((piece) => ctx.fill(piece))
      ctx.globalAlpha = 1
    }
    draw()
    window.addEventListener('resize', draw)

    const mm = gsap.matchMedia(rootRef)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const header = document.querySelectorAll('#hike .top, #hike .brand')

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
