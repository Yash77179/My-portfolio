import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { THEMES, applyTheme, savedTheme } from './themes'
import './themes.css'

// Swatches. The new colours spread out in a circle from wherever you clicked.
export default function ThemePicker({ inline = false }) {
  const [current, setCurrent] = useState(savedTheme)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const away = (e) => !ref.current.contains(e.target) && setOpen(false)
    const key = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', key)
    }
  }, [open])

  const pick = (id, e) => {
    const root = document.documentElement
    root.style.setProperty('--from-x', `${e.clientX}px`)
    root.style.setProperty('--from-y', `${e.clientY}px`)
    const change = () => flushSync(() => {
      applyTheme(id)
      setCurrent(id)
    })
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change)
    else change()
  }

  const swatches = (
    <div className="th-list" role="group" aria-label="Colour theme">
      {THEMES.map((t, i) => (
        <button
          type="button"
          key={t.id}
          style={{ '--a': t.hot, '--b': t.ink, '--i': i }}
          aria-pressed={current === t.id}
          onClick={(e) => pick(t.id, e)}
        >
          <i />{t.name}
        </button>
      ))}
    </div>
  )

  if (inline) return <div className="th-inline"><p>Pick a colour</p>{swatches}</div>

  return (
    <div className="th" ref={ref}>
      <button type="button" className="th-open" aria-expanded={open} aria-label="Change colour theme" onClick={() => setOpen(!open)}><i /></button>
      {open && swatches}
    </div>
  )
}
