import { useEffect, useState } from 'react'
import { BODIES, COLOURS, setBot, useBot } from './botMoods'
import { ai } from './sfx'

// every shape has a small silhouette, made from the rig itself; it is tinted with the colour you have chosen
const pics = import.meta.glob('../../assets/bot/shape-*.png', { eager: true, query: '?url', import: 'default' })
const pic = (i) => pics[`../../assets/bot/shape-${String(i).padStart(2, '0')}.png`]

// Choose the bot's shape and colour, in the same frame as the language and voice picker. Every tap changes the bot at once; Done goes back to the call.
export default function BotPicker({ onClose }) {
  const bot = useBot()
  const [tab, setTab] = useState('shape')
  const hex = COLOURS[bot.color][1]
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="as-vp as-bp" role="dialog" aria-label="Choose your bot" style={{ '--c': hex }}>
      <div className="as-vp-head">
        <div className="as-vp-tabs" role="tablist">
          <button type="button" role="tab" aria-label="Shape" aria-selected={tab === 'shape'} onClick={() => setTab('shape')}><svg className="as-vp-ic as-vp-ic-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="5.5" /><path d="M8.7 10v3M15.3 10v3" strokeWidth="2" /></svg><b>No. {bot.body + 1}</b></button>
          <button type="button" role="tab" aria-label="Colour" aria-selected={tab === 'colour'} onClick={() => setTab('colour')}><svg className="as-vp-ic as-vp-ic-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2.5C6.7 2.5 2.5 6.7 2.5 12S6.7 21.5 12 21.5c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-1 .8-1.8 1.8-1.8h2c3 0 5.4-2.4 5.4-5.4C22.1 6.2 17.6 2.5 12 2.5z" /><circle cx="7.5" cy="11.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="9.5" cy="7.3" r="1.1" fill="currentColor" stroke="none" /><circle cx="14.5" cy="6.8" r="1.1" fill="currentColor" stroke="none" /><circle cx="18" cy="10.5" r="1.1" fill="currentColor" stroke="none" /></svg><b>{COLOURS[bot.color][0]}</b></button>
        </div>
        <button type="button" className="as-vp-end as-bp-done" onClick={onClose} aria-label="Done" title="Done (Esc)"><b>Done</b><kbd>esc</kbd></button>
      </div>
      {tab === 'shape' ? (
        <div className="as-bp-grid shapes" role="radiogroup" aria-label="Shape" data-lenis-prevent>
          {Array.from({ length: BODIES }, (_, i) => (
            <button key={i} type="button" role="radio" aria-checked={bot.body === i} aria-label={`Shape ${i + 1}`} onClick={() => { setBot({ body: i }); ai.release() }}>
              <i style={{ '--m': `url(${pic(i)})` }} />
              <small>{String(i + 1).padStart(2, '0')}</small>
            </button>
          ))}
        </div>
      ) : (
        <div className="as-bp-grid colours" role="radiogroup" aria-label="Colour" data-lenis-prevent>
          {COLOURS.map(([name, value], i) => (
            <button key={name} type="button" role="radio" aria-checked={bot.color === i} aria-label={name} onClick={() => { setBot({ color: i }); ai.reveal(2 + (i % 4)) }} style={{ '--c': value }}>
              <i />
              <small>{name}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
