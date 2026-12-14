import { useEffect, useRef } from 'react'
import GradualBlur from './GradualBlur'
import './frame.css'

// Two thin vertical guide lines, down the inside of the page. The content sits between them.
// Their colour follows what is under them, light on dark sections and dark on light ones.
export default function Frame() {
  const ref = useRef(null)

  // Any block that has a horizontal rule and spans exactly the width between the lines steps out to the screen edges
  // (and puts the same padding back on itself), so its rule crosses the guide lines. It is done for whatever is on the page,
  // now or added later, so nobody has to remember it.
  useEffect(() => {
    const scope = document.querySelector('#hike main')
    if (!scope) return undefined
    const skip = '.op, .st, .cr-window, .pr-window, .cs, .lv, .x-ticker'
    let queued = 0
    const bleed = () => {
      const side = parseFloat(getComputedStyle(document.getElementById('hike')).getPropertyValue('--side')) || 0
      const vw = document.documentElement.clientWidth
      scope.querySelectorAll('*').forEach((el) => {
        if (el.matches(skip) || el.closest(skip)) return
        const done = el.dataset.bleed
        if (done) {
          // the side changed (a phone turned round, a window resized): put the original back and measure again
          if (Number(done) === side) return
          el.style.marginInline = ''
          el.style.paddingInline = ''
        }
        const style = getComputedStyle(el)
        const ruled = ['Top', 'Bottom'].some((edge) => parseFloat(style[`border${edge}Width`]) >= 1 && style[`border${edge}Style`] !== 'none' && !/, 0\)$/.test(style[`border${edge}Color`]))
        if (!ruled) { if (done) delete el.dataset.bleed; return }
        const r = el.getBoundingClientRect()
        const spans = Math.abs(r.left - side) < 1.5 && Math.abs(vw - r.right - side) < 1.5
        if (!spans || !side) { if (done) delete el.dataset.bleed; return }
        el.style.marginInline = `${-side}px`
        el.style.paddingInline = `${parseFloat(style.paddingLeft) + side}px ${parseFloat(style.paddingRight) + side}px`
        el.dataset.bleed = String(side)
      })
    }
    // scanning the whole page is expensive, so it only happens when it can matter and never during a scroll:
    // when elements are added or removed (not when a number or a word changes), after a resize, and now and then while the page is still settling
    const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 1500 }) : (fn) => setTimeout(fn, 200)
    let busy = 0
    const later = () => {
      clearTimeout(busy)
      busy = setTimeout(() => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => idle(bleed)) }, 250)
    }
    later()
    const watch = new MutationObserver((records) => {
      if (records.some((r) => [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1))) later()
    })
    watch.observe(scope, { childList: true, subtree: true })
    window.addEventListener('resize', later)
    const settle = setInterval(later, 5000) // pictures and fonts change heights
    return () => { watch.disconnect(); window.removeEventListener('resize', later); clearInterval(settle); clearTimeout(busy); cancelAnimationFrame(queued) }
  }, [])

  useEffect(() => {
    const root = ref.current
    let waiting = false
    const update = () => {
      waiting = false
      const side = parseFloat(getComputedStyle(root).getPropertyValue('--side-px')) || 0
      let el = document.elementFromPoint(Math.min(window.innerWidth - 4, side + 14), window.innerHeight * 0.5)
      let tone = 'light'
      const opening = el?.closest('.op')
      if (opening) {
        // the lime sheet lasts for roughly the first 58% of the opening, then it is the photograph
        const p = window.scrollY / Math.max(1, opening.offsetHeight - window.innerHeight)
        el = null
        tone = p < 0.58 ? 'light' : 'dark'
      }
      while (el && el !== document.documentElement) {
        const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)
        if (m && (m[4] === undefined || Number(m[4]) > 0.5)) {
          tone = (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 < 0.45 ? 'dark' : 'light'
          break
        }
        el = el.parentElement
      }
      root.dataset.tone = tone
    }
    // the colour under the lines only needs checking a few times a second while scrolling
    let lastRun = 0
    const queue = () => {
      if (waiting) return
      waiting = true
      const wait = Math.max(0, 120 - (performance.now() - lastRun))
      setTimeout(() => requestAnimationFrame(() => { lastRun = performance.now(); update() }), wait)
    }
    update()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    return () => {
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [])

  return (
    <div className="gr" ref={ref} data-tone="light" aria-hidden="true">
      <i className="v l" />
      <i className="v r" />
      <GradualBlur className="nav-blur" position="top" target="parent" height="7rem" strength={1.3} layers={6} curve="linear" exponential zIndex={1} />
      <GradualBlur className="edge-blur" position="bottom" target="parent" height="7rem" strength={1.3} layers={6} curve="linear" exponential zIndex={1} />
    </div>
  )
}
