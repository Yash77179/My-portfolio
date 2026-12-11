import gsap from 'gsap'

// The shared pieces of the grid language, used by the home page and the case studies.

// a label that settles out of random letters
export const Label = ({ children }) => (
  <p className="cs-label"><span data-scramble={children}>{children}</span><i /></p>
)

// headline whose lines are uncovered by a solid block
export const Wipe = ({ lines, as: Tag = 'h2' }) => (
  <Tag className="cs-wipe">
    {lines.map((line) => <span className="line" key={line}><span className="text">{line}</span><i className="block" /></span>)}
  </Tag>
)

// a frame that grows with the scroll and reports its own size
export const Grow = ({ src, alt = '', className = '', children }) => (
  <div className={`cs-slot ${className}`} data-fit>
    <div className="cs-grow">
      <div className="cs-crop">{children || <img src={src} alt={alt} />}</div>
      <b className="x">X: 0</b>
      <b className="y">Y: 0</b>
    </div>
  </div>
)

// an empty grid cell with a crosshair that follows the pointer
export function Cross() {
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left
    const y = e.clientY - box.top
    e.currentTarget.style.setProperty('--x', `${x}px`)
    e.currentTarget.style.setProperty('--y', `${y}px`)
    e.currentTarget.firstChild.textContent = `X: ${Math.round(x)}  Y: ${Math.round(y)}`
  }
  return <div className="cs-cross" onPointerMove={move} aria-hidden="true"><span>X: 0  Y: 0</span></div>
}

// Scroll animations for the pieces above. Call inside a gsap context; `scroller` is left out for the page itself.
export function animateBlocks(scroller) {
  const once = (trigger, start = 'top 85%') => ({ trigger, scroller, start })

  gsap.utils.toArray('[data-scramble]').forEach((el) => {
    const word = el.dataset.scramble
    const state = { p: 0 }
    gsap.to(state, {
      p: 1,
      duration: 1,
      ease: 'none',
      scrollTrigger: once(el),
      onUpdate: () => {
        const done = Math.floor(state.p * word.length)
        el.textContent = word.slice(0, done) + [...word.slice(done)].map((c) => (c === ' ' ? c : 'ABCDEFGHJKLMNPRSTUVXZ'[Math.floor(Math.random() * 21)])).join('')
      },
    })
  })

  gsap.utils.toArray('.cs-wipe').forEach((title) => {
    const timeline = gsap.timeline({ scrollTrigger: once(title) })
    title.querySelectorAll('.line').forEach((line, i) => {
      const block = line.querySelector('.block')
      const text = line.querySelector('.text')
      timeline
        .set(text, { opacity: 0 }, 0)
        .fromTo(block, { scaleX: 0, transformOrigin: 'left' }, { scaleX: 1, duration: 0.45, ease: 'power3.inOut' }, i * 0.12)
        .set(text, { opacity: 1 }, i * 0.12 + 0.45)
        .set(block, { transformOrigin: 'right' }, i * 0.12 + 0.45)
        .to(block, { scaleX: 0, duration: 0.55, ease: 'power3.inOut' }, i * 0.12 + 0.46)
    })
  })

  // frames grow out of their corner; the whole picture is always inside them
  gsap.utils.toArray('.cs-slot').forEach((slot) => {
    const frame = slot.querySelector('.cs-grow')
    const x = frame.querySelector('.x')
    const y = frame.querySelector('.y')
    const report = () => {
      x.textContent = `X: ${frame.offsetWidth}`
      y.textContent = `Y: ${frame.offsetHeight}`
    }
    gsap.fromTo(frame, { width: '28%', height: '28%' }, { width: '100%', height: '100%', ease: 'none', onUpdate: report, scrollTrigger: { trigger: slot, scroller, start: 'top 92%', end: 'top 18%', scrub: true } })
    report()
  })

  // rows draw their rule, then their words rise
  gsap.utils.toArray('.cs-line').forEach((row) => {
    const timeline = gsap.timeline({ scrollTrigger: once(row, 'top 90%') })
    timeline.from(row.querySelector('.rule'), { scaleX: 0, transformOrigin: 'left', duration: 1, ease: 'expo.inOut' })
    timeline.from(row.querySelectorAll('.rise'), { y: 28, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out' }, 0.35)
  })
}
