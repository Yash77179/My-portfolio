// One Lenis setup for every page, so the scroll feels the same everywhere: the same easing and speed, and it is driven by GSAP's own
// ticker (one animation loop for Lenis and ScrollTrigger together, with lag smoothing off) so pinned sections and scrubbed animations never lag behind the scroll.
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const expo = (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))

export function smoothScroll(options = {}) {
  const lenis = new Lenis({
    duration: 1.2,
    easing: expo,
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.6,
    ...options,
  })
  const onScroll = () => ScrollTrigger.update()
  lenis.on('scroll', onScroll)
  const tick = (time) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  const destroy = () => {
    lenis.off('scroll', onScroll)
    gsap.ticker.remove(tick)
    lenis.destroy()
  }
  return { lenis, destroy }
}
