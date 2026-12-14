import { useEffect, useRef, useState } from 'react'
import { stateIndex } from './botMoods'
import { fitRig, getRig, onRig, waitLeft, warmRig } from './botRig'

// The Grok Bot rig (see botRig.js). The file is a whole inspector page (1440 x 960); the bot itself sits in a 600 x 600 window of it, so the canvas is drawn at
// full page size and a square frame shows only that window. Everything it does is driven through its view model: `state` (which of the 53 moods), `body`,
// `color`, and one-shot triggers.
export default function RiveBot({ state = 'idle', body = 15, color = 11, cue = null, className = '', onFail, onReady }) {
  const frame = useRef(null)
  const [ready, setReady] = useState(() => !!getRig()?.ready)
  const [shown, setShown] = useState(false)

  // take the shared canvas into this frame (and start it if nothing has yet)
  useEffect(() => {
    const rig = warmRig()
    if (rig.failed) { onFail?.(); return undefined }
    const box = frame.current
    box.appendChild(rig.canvas)
    rig.rive?.play()
    fitRig()
    const sync = () => { const r = getRig(); if (r.failed) onFail?.(); else if (r.ready) setReady(true) }
    sync()
    const off = onRig(sync)
    const watch = new ResizeObserver(fitRig)
    watch.observe(rig.canvas)
    return () => {
      off(); watch.disconnect()
      if (rig.canvas.parentNode === box) box.removeChild(rig.canvas)
      if (waitLeft() === 0) rig.rive?.pause() // nothing is drawn while there is no call
    }
  }, [])

  // fade the bot in as soon as the rig's title card is over (at once, if the chat has been open a while)
  useEffect(() => {
    if (!ready) return undefined
    const t = setTimeout(() => { setShown(true); onReady?.() }, waitLeft())
    return () => clearTimeout(t)
  }, [ready])

  const rig = ready ? getRig() : null
  useEffect(() => { if (rig?.inst) rig.inst.number('state').value = stateIndex(state) }, [rig, state])
  useEffect(() => { if (rig?.inst) rig.inst.number('body').value = body }, [rig, body])
  useEffect(() => { if (rig?.inst) rig.inst.number('color').value = color }, [rig, color])
  useEffect(() => { if (rig?.inst && cue) { try { rig.inst.trigger(`trigger_${cue.name}`).trigger() } catch { /* no such action */ } } }, [rig, cue])

  return <span ref={frame} className={`as-rive${shown ? ' on' : ''} ${className}`} aria-hidden="true" />
}
