import { Rive } from '@rive-app/canvas'
import riv from '../../assets/grok-bot.riv?url'

// One shared Grok Bot rig for the whole page. It is started (warmed) when the chat is first opened, so by the time a call begins its title card has long
// since played and the bot can be shown at once; the call just moves the canvas into its frame, and takes it out again when the call ends.
export const INTRO = 2300 // the rig plays a short Rive title card when it starts

let rig = null
const listeners = new Set()
const notify = () => listeners.forEach((l) => l())
export const onRig = (l) => { listeners.add(l); return () => listeners.delete(l) }

export function warmRig() {
  if (rig) return rig
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 960
  rig = { canvas, rive: null, inst: null, loadedAt: 0, failed: false, ready: false }
  try {
    rig.rive = new Rive({
      src: riv,
      canvas,
      autoplay: true,
      autoBind: false,
      stateMachines: 'Grok Bot Inspector',
      onLoad: () => {
        try {
          const vm = rig.rive.viewModelByName('GrokBot')
          rig.inst = vm.instanceByName('Default')
          rig.rive.bindViewModelInstance(rig.inst)
          rig.loadedAt = performance.now()
          rig.ready = true
        } catch { rig.failed = true }
        notify()
      },
      onLoadError: () => { rig.failed = true; notify() },
    })
  } catch { rig.failed = true }
  return rig
}
export const getRig = () => rig
// how long until the title card is over (0 once it is)
export const waitLeft = () => (rig?.ready ? Math.max(0, rig.loadedAt + INTRO - performance.now()) : INTRO)
export const fitRig = () => { try { rig?.rive?.resizeDrawingSurfaceToCanvas(Math.min(window.devicePixelRatio || 1, 1.5)) } catch { /* not attached yet */ } }
