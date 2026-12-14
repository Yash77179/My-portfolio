// Quiet, tactile interface sounds, made in the browser (no files): a soft mechanical "tick" on hover,
// a low key-switch "thock" on press and a light "tack" on release. Meant to be felt more than heard.
// Off when the visitor asks for less motion, or with localStorage 'sfx' = 'off'.

const TARGET = 'button, a[href], [role="button"], [role="switch"], [role="tab"], [role="option"], summary, label[for], select'
let ctx = null
let out = null
let noise = null
let last = 0

function enabled() {
  try { if (localStorage.getItem('sfx') === 'off') return false } catch { /* private mode */ }
  return !matchMedia('(prefers-reduced-motion: reduce)').matches
}

function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    out = ctx.createGain()
    out.gain.value = 0.55
    out.connect(comp).connect(ctx.destination)
    // one second of noise, reused for every click
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

// a burst of filtered noise: the "click" of a switch
function click(c, t, { freq, q = 1.2, vol, len = 0.03, type = 'bandpass' }) {
  const src = c.createBufferSource()
  src.buffer = noise
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f).connect(g).connect(out)
  src.start(t, Math.random() * 0.5, len + 0.02)
}
// a short falling tone: the body of the key
function thock(c, t, { from, to, vol, len = 0.07 }) {
  const o = c.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + len)
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + len + 0.02)
}

export const sounds = {
  // a muted, dry "tk", like a finger just brushing a soft key: a few milliseconds of low-passed noise and nothing else
  hover(c) {
    const t = c.currentTime
    const src = c.createBufferSource()
    src.buffer = noise
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 1500
    f.Q.value = 0.7
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.16, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022)
    src.connect(f).connect(g).connect(out)
    src.start(t, Math.random() * 0.5, 0.04)
  },
  press(c, pitch = 1) {
    const t = c.currentTime
    thock(c, t, { from: 190 * pitch, to: 70 * pitch, vol: 0.2, len: 0.085 })
    click(c, t, { freq: 1500 * pitch, q: 0.9, vol: 0.2, len: 0.035 })
  },
  release(c, pitch = 1) {
    const t = c.currentTime
    click(c, t, { freq: 2900 * pitch, q: 1.6, vol: 0.09, len: 0.022 })
    thock(c, t, { from: 420 * pitch, to: 240 * pitch, vol: 0.04, len: 0.04 })
  },
}

// hover sounds are only for things that animate when you hover them (a transition or an animation on the element or inside it)
const moves = new WeakMap()
function animated(el) {
  if (moves.has(el)) return moves.get(el)
  const runs = (n) => {
    const s = getComputedStyle(n)
    return s.transitionDuration.split(',').some((d) => parseFloat(d) > 0) && s.transitionProperty !== 'none' || s.animationName !== 'none'
  }
  let yes = runs(el)
  if (!yes) for (const n of el.querySelectorAll('*')) { if (runs(n)) { yes = true; break } }
  moves.set(el, yes)
  return yes
}

const live = (el) => el && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
const pitchOf = (el) => (el.matches('[role="switch"], [aria-pressed], [aria-selected]') ? 1.18 : 1)

export function installSfx() {
  let over = null
  const play = (name, el) => {
    if (!enabled()) return
    const c = context()
    if (c) sounds[name](c, el ? pitchOf(el) : 1)
  }
  const onOver = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const el = e.target.closest?.(TARGET)
    if (!el || el === over || !live(el)) { if (!el) over = null; return }
    over = el
    const now = performance.now()
    if (now - last < 120) return // never a rattle when the mouse sweeps across many buttons
    last = now
    // browsers only allow sound after the first tap or key press; before that the hover stays silent
    if (ctx && ctx.state === 'running' && animated(el)) play('hover')
  }
  const onDown = (e) => {
    if (e.button > 0) return
    const el = e.target.closest?.(TARGET)
    if (live(el)) play('press', el)
  }
  const onUp = (e) => {
    const el = e.target.closest?.(TARGET)
    if (live(el)) play('release', el)
  }
  document.addEventListener('pointerover', onOver, true)
  document.addEventListener('pointerdown', onDown, true)
  document.addEventListener('pointerup', onUp, true)
  return () => {
    document.removeEventListener('pointerover', onOver, true)
    document.removeEventListener('pointerdown', onDown, true)
    document.removeEventListener('pointerup', onUp, true)
  }
}

// Two bricks (or a brick and the floor) meeting. `power` is 0..1 from how hard they met (closing speed along the contact),
// `size` is how big the brick is (bigger = lower and heavier), `hard` is brick-on-brick (a dry plastic "clack") or brick-on-floor (a duller knock).
let lastImpact = 0
let recent = 0
export function impact(power, size = 1, hard = true) {
  if (!enabled() || power <= 0.02) return
  if (!ctx || ctx.state !== 'running') { context(); return } // sound is allowed after the first tap or click
  const now = performance.now()
  recent = now - lastImpact > 120 ? 0 : recent + 1
  lastImpact = now
  if (recent > 5) return // a pile settling must not turn into a roar
  const c = ctx
  const t = c.currentTime + 0.001
  const pitch = Math.pow(1 / Math.max(0.5, Math.min(2, size)), 0.45) * (0.93 + Math.random() * 0.14)
  const vol = 0.06 + 0.55 * Math.pow(power, 1.25)
  const body = 0.06 + 0.1 * power
  if (hard) {
    click(c, t, { freq: 2600 * pitch, q: 0.7, vol: vol * 0.9, len: 0.028 })            // the crack of the surfaces meeting
    click(c, t, { freq: 900 * pitch, q: 0.9, vol: vol * 0.7, len: 0.05 })              // the body of it
    thock(c, t, { from: 260 * pitch, to: 95 * pitch, vol: vol * 0.8, len: body })      // the weight
    thock(c, t, { from: 1850 * pitch, to: 1700 * pitch, vol: vol * 0.16, len: 0.07 }) // a short, dry ring of hard plastic
    thock(c, t, { from: 2930 * pitch, to: 2800 * pitch, vol: vol * 0.1, len: 0.05 })
  } else {
    click(c, t, { freq: 650 * pitch, q: 0.8, vol: vol * 0.8, len: 0.045, type: 'lowpass' })
    thock(c, t, { from: 150 * pitch, to: 55 * pitch, vol: vol * 1.0, len: body + 0.03 })
  }
}

// ── a quiet, J.A.R.V.I.S.-style voice for the chip readout: a rising "lock-on" sweep, a tiny data blip per skill as it is read out,
//    a soft two-note confirmation with a little echo, and a falling blip when the chip is let go. Synthesised, nothing is downloaded.
let echo = null
function echoBus(c) {
  if (echo) return echo
  const input = c.createGain()
  const delay = c.createDelay(0.5)
  delay.delayTime.value = 0.13
  const fb = c.createGain()
  fb.gain.value = 0.32
  const tone = c.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 3200
  input.connect(out)
  input.connect(delay)
  delay.connect(tone).connect(fb).connect(delay)
  tone.connect(out)
  echo = input
  return echo
}
function tone(c, bus, t, { type = 'sine', from, to = from, vol, attack = 0.004, len, lp = 5000 }) {
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + len)
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = lp
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(f).connect(g).connect(bus)
  o.start(t)
  o.stop(t + len + 0.03)
}
// a glassy two-operator tone: a sine carrier bent by a sine modulator, which gives the clean, synthetic "assistant" timbre
function glass(c, bus, t, { freq, ratio = 1.5, depth = 2, vol, len, attack = 0.01 }) {
  const car = c.createOscillator()
  const mod = c.createOscillator()
  const amt = c.createGain()
  car.frequency.value = freq
  mod.frequency.value = freq * ratio
  amt.gain.setValueAtTime(freq * depth, t)
  amt.gain.exponentialRampToValueAtTime(freq * 0.05, t + len) // the brightness fades faster than the volume: it "settles"
  mod.connect(amt).connect(car.frequency)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  car.connect(g).connect(bus)
  car.start(t); mod.start(t)
  car.stop(t + len + 0.03); mod.stop(t + len + 0.03)
}
// a swell of filtered noise that sweeps up or down: the sound of something "thinking"
function wash(c, bus, t, { from, to, vol, len, q = 1.4 }) {
  const src = c.createBufferSource()
  src.buffer = noise
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + len)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + len * 0.4)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f).connect(g).connect(bus)
  src.start(t, Math.random() * 0.5, len + 0.05)
}
let lastAi = 0
const ready = () => {
  if (!enabled()) return null
  if (!ctx || ctx.state !== 'running') { context(); return null }
  return ctx
}
export const ai = {
  // the whole readout at once, as ONE layered moment (a system lighting up): a swell of noise rising, a glassy chord, a dense cluster of
  // micro-ticks (as many as there are skills), a stuttering digital glitch, a low pulse underneath and a soft ping that rings out after.
  reveal(count = 4) {
    const c = ready()
    if (!c) return
    const now = performance.now()
    if (now - lastAi < 140) return
    lastAi = now
    const bus = echoBus(c)
    const t = c.currentTime + 0.001
    // 1. the swell and a low pulse
    wash(c, bus, t, { from: 450, to: 3600, vol: 0.055, len: 0.36, q: 1.1 })
    tone(c, out, t, { type: 'sine', from: 96, to: 58, vol: 0.1, len: 0.2 })
    // 2. the chord (root, fifth, ninth): clean and glassy
    glass(c, bus, t + 0.02, { freq: 440, ratio: 2, depth: 1.2, vol: 0.04, len: 0.5, attack: 0.04 })
    glass(c, bus, t + 0.03, { freq: 659, ratio: 3, depth: 0.9, vol: 0.026, len: 0.46, attack: 0.04 })
    glass(c, bus, t + 0.05, { freq: 988, ratio: 2, depth: 0.7, vol: 0.016, len: 0.42, attack: 0.05 })
    // 3. the cluster of ticks, spread across about a tenth of a second
    for (let i = 0; i < Math.min(12, count * 2); i++) {
      const at = t + 0.03 + Math.random() * 0.12
      click(c, at, { freq: 3600 + Math.random() * 3600, q: 4, vol: 0.04 + Math.random() * 0.03, len: 0.01 })
      glass(c, bus, at, { freq: 1800 + Math.random() * 1800, ratio: 3.01, depth: 0.6, vol: 0.008, len: 0.03, attack: 0.001 })
    }
    // 4. a digital stutter: high noise gated on and off very fast
    const src = c.createBufferSource()
    src.buffer = noise
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 5200
    const gate = c.createGain()
    gate.gain.value = 0
    for (let k = 0; k < 9; k++) gate.gain.setValueAtTime(k % 2 ? 0 : 0.03 * (1 - k / 11), t + 0.05 + k * 0.021)
    gate.gain.setValueAtTime(0, t + 0.05 + 9 * 0.021)
    src.connect(hp).connect(gate).connect(bus)
    src.start(t, Math.random() * 0.5, 0.35)
    // 5. the ping that rings out
    glass(c, bus, t + 0.22, { freq: 1318.5, ratio: 2, depth: 1, vol: 0.036, len: 0.75, attack: 0.008 })
  },
  // Bumblebee, the serious way: a low, restrained, cinematic "engage". A deep sub drop, a soft rush of air as the plates move, a dull metal
  // lock, a dark open fifth that swells and fades, and quiet low ticks, one per skill. No melody, no beeps: weight and control.
  bee(count = 4) {
    const c = ready()
    if (!c) return
    const now = performance.now()
    if (now - lastAi < 140) return
    lastAi = now
    const bus = echoBus(c)
    const t = c.currentTime + 0.001
    tone(c, out, t, { type: 'sine', from: 118, to: 52, vol: 0.14, attack: 0.006, len: 0.3, lp: 600 })              // the sub drop
    wash(c, out, t, { from: 260, to: 1700, vol: 0.032, len: 0.22, q: 0.8 })                                           // air and moving plates
    click(c, t + 0.13, { freq: 1300, q: 1.4, vol: 0.07, len: 0.02 })                                                  // the lock
    thock(c, t + 0.13, { from: 330, to: 150, vol: 0.09, len: 0.07 })
    tone(c, bus, t + 0.04, { type: 'sine', from: 196, to: 196, vol: 0.03, attack: 0.07, len: 0.6, lp: 1100 })       // a dark open fifth
    tone(c, bus, t + 0.04, { type: 'sine', from: 294, to: 294, vol: 0.022, attack: 0.09, len: 0.55, lp: 1100 })
    tone(c, bus, t + 0.05, { type: 'triangle', from: 98, to: 98, vol: 0.03, attack: 0.06, len: 0.6, lp: 700 })
    for (let i = 0; i < Math.min(6, count); i++) click(c, t + 0.2 + i * 0.04, { freq: 1700, q: 3, vol: 0.022, len: 0.012 })
  },
  // let go: the weight settles, a low note falling away
  beeOff() {
    const c = ready()
    if (!c) return
    const t = c.currentTime + 0.001
    tone(c, out, t, { type: 'sine', from: 140, to: 60, vol: 0.09, attack: 0.006, len: 0.2, lp: 600 })
    wash(c, out, t, { from: 1500, to: 280, vol: 0.022, len: 0.14, q: 0.8 })
  },
  // let go: the wash falls away
  release() {
    const c = ready()
    if (!c) return
    wash(c, out, c.currentTime + 0.001, { from: 2400, to: 400, vol: 0.035, len: 0.18, q: 1.2 })
  },
}
