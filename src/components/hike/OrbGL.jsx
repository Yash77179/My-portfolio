import { useEffect, useState } from 'react'
import Strands from './Strands'

// The assistant's face: the Strands orb from the CareerBridge assistant (Bridge), ported as it is, with its colours made from this page's theme.
// It reacts to what is happening:
//   idle       a slow, quiet drift
//   listening  moves like a voice while you speak
//   thinking   gathers energy and speeds up while the request is out
//   speaking   "talks" while the answer is written or read aloud
const MOODS = {
  idle: { energy: 0.45, speed: 0.85, glow: 1.05 },
  listening: { energy: 0.35, speed: 1.15, glow: 1.15, listening: true },
  thinking: { energy: 0.78, speed: 1.9, glow: 1.25 },
  speaking: { energy: 0.45, speed: 1.2, glow: 1.15, listening: true },
}

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

// hex -> [h, s, l] and back, so seven colours can be laid out around the accent
function toHsl(hex) {
  const v = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  const r = ((v >> 16) & 255) / 255
  const g = ((v >> 8) & 255) / 255
  const b = (v & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h = (h / 6 + 1) % 1
  }
  return [h, s, l]
}
function toHex(h, s, l) {
  const hh = ((h % 1) + 1) % 1
  const a = s * Math.min(l, 1 - l)
  const f = (n) => {
    const k = (n + hh * 12) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

// Strands wants seven colours, warm to cool: edge, body, highlight, core, glow, bright, deep. Bridge's are violets; these sit around the theme's accent the same way.
function colorsFor(hot) {
  const [h, s0] = toHsl(hot || '#ff5a45')
  const s = Math.max(0.8, s0)
  return [toHex(h + 0.05, s, 0.6), toHex(h, s, 0.6), toHex(h, s, 0.74), toHex(h, 0.9, 0.93), toHex(h - 0.1, s, 0.66), toHex(h - 0.08, s, 0.57), toHex(h - 0.07, 0.6, 0.3)]
}

function useThemeColors() {
  const [colors, setColors] = useState(() => colorsFor(css('--hot')))
  useEffect(() => {
    // the colour picker writes --hot on <html>
    const read = () => setColors((was) => { const next = colorsFor(css('--hot')); return was.join() === next.join() ? was : next })
    const watch = new MutationObserver(read)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    read()
    return () => watch.disconnect()
  }, [])
  return colors
}

export function OrbCss({ mood = 'idle', className = '' }) {
  return <span className={`as-orb ${className}`} data-mood={mood} aria-hidden="true"><span className="as-core" /><span className="as-ring r1" /><span className="as-ring r2" /><span className="as-ring r3" /><span className="as-shine" /></span>
}

export default function OrbGL({ mood = 'idle', className = '' }) {
  const colors = useThemeColors()
  const m = MOODS[mood] || MOODS.idle
  return (
    <span className={`as-gl ${className}`} data-mood={mood} aria-hidden="true">
      <Strands colors={colors} energy={m.energy} speed={m.speed} glow={m.glow} saturation={1.25} intensity={1.1} listening={!!m.listening} lightMode maxDevicePixelRatio={2} />
    </span>
  )
}
