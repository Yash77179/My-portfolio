import { createContext, useCallback, useContext, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import gsap from 'gsap'

// The page change: coral closes in from two opposite corners, the page changes unseen, it opens again.
const Context = createContext(() => {})
export const useTransition = () => useContext(Context)

const half = {
  position: 'fixed', inset: -1, background: 'var(--hot)', zIndex: 80, pointerEvents: 'none', transform: 'scale(0)',
}

export default function TransitionProvider({ children }) {
  const a = useRef(null)
  const b = useRef(null)
  const busy = useRef(false)
  const navigate = useNavigate()

  // `to` is a path, or a function to run while the screen is covered
  const go = useCallback((to) => {
    const act = () => (typeof to === 'function' ? to() : navigate(to))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return act()
    if (busy.current) return
    busy.current = true
    const both = [a.current, b.current]
    gsap.timeline({ onComplete: () => { busy.current = false } })
      .to(both, { scale: 1, duration: 0.6, ease: 'expo.inOut' })
      .add(act)
      .to(both, { scale: 0, duration: 0.75, ease: 'expo.inOut' }, '+=0.3')
  }, [navigate])

  return (
    <Context.Provider value={go}>
      {children}
      <i ref={a} aria-hidden="true" style={{ ...half, transformOrigin: '0 0', clipPath: 'polygon(0 0, 100.3% 0, 0 100.3%)' }} />
      <i ref={b} aria-hidden="true" style={{ ...half, transformOrigin: '100% 100%', clipPath: 'polygon(100% -0.3%, 100% 100%, -0.3% 100%)' }} />
    </Context.Provider>
  )
}
