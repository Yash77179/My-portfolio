import { useEffect, useRef, useState } from 'react'
import { useVoicePrefs, voicesFor } from './voicePrefs'
import { stopSpeaking } from './voice'

// Language and voice for the call, one step at a time: the languages (searchable), then the voices for that language.
// It sits inside the call screen, scrolls inside itself and never wider than the panel.
export default function VoicePanel({ onClose, onChange }) {
  const prefs = useVoicePrefs()
  const [tab, setTab] = useState('language')
  const [query, setQuery] = useState('')
  const [gender, setGender] = useState('all')
  const [previewing, setPreviewing] = useState('')
  const player = useRef(null)
  const list = useRef(null)
  const q = query.trim().toLowerCase()
  const languages = q ? prefs.languages.filter((l) => `${l.label} ${l.native} ${l.code}`.toLowerCase().includes(q)) : prefs.languages
  const voices = gender === 'all' ? prefs.voices : prefs.voices.filter((v) => v.gender === gender)

  const hush = () => { player.current?.pause(); player.current = null; setPreviewing('') }
  useEffect(() => { stopSpeaking(); return hush }, [])
  // Esc closes this first, not the call
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  useEffect(() => { list.current?.querySelector('[aria-selected="true"], [aria-pressed="true"]')?.scrollIntoView({ block: 'center' }) }, [tab])

  const preview = (v) => {
    stopSpeaking()
    if (previewing === v.id) return hush()
    hush()
    if (!v.preview) return
    setPreviewing(v.id)
    const a = new Audio(v.preview)
    player.current = a
    a.onended = a.onerror = () => setPreviewing((p) => (p === v.id ? '' : p))
    a.play().catch(() => setPreviewing(''))
  }

  const pickLanguage = (l) => {
    stopSpeaking()
    hush()
    prefs.pick(l.code)
    onChange?.()
    setQuery('')
    setGender('all')
    // a language with only one voice has nothing more to choose
    if (voicesFor(l.code).length < 2) onClose()
    else setTab('voice')
  }
  const pickVoice = (v) => {
    stopSpeaking()
    hush()
    prefs.pick(prefs.lang, v.id)
    onChange?.()
    setTimeout(onClose, 180)
  }

  return (
    <div className="as-vp" role="dialog" aria-label="Language and voice">
      <div className="as-vp-head">
        <div className="as-vp-tabs" role="tablist">
          <button type="button" role="tab" aria-label="Language" aria-selected={tab === 'language'} onClick={() => { hush(); setTab('language') }}><svg className="as-vp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" /></svg><b>{prefs.language.native}</b></button>
          <button type="button" role="tab" aria-label="Voice" aria-selected={tab === 'voice'} onClick={() => { hush(); setTab('voice') }} disabled={!prefs.voices.length}><svg className="as-vp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 10v4M9 6v12M13 9v6M17 4v16M21 11v2" /></svg><b>{prefs.voice?.name || 'Default'}</b></button>
        </div>
        <button type="button" className="as-vp-end" onClick={onClose} aria-label="Cancel and go back" title="Cancel (Esc)"><b>Cancel</b><kbd>esc</kbd></button>
      </div>

      {tab === 'language' ? (
        <>
          <label className="as-vp-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
            <input type="text" inputMode="search" autoComplete="off" spellCheck="false" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={prefs.languages.length > 1 ? `Search ${prefs.languages.length} languages` : 'Loading languages…'} aria-label="Search languages" />
            {query && <button type="button" className="as-vp-clear" onClick={() => setQuery('')} aria-label="Clear search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg></button>}
          </label>
          <div className="as-vp-list" ref={list} role="listbox" aria-label="Languages" data-lenis-prevent>
            {languages.map((l) => (
              <button key={l.code} type="button" role="option" aria-selected={l.code === prefs.lang} onClick={() => pickLanguage(l)}>
                <span>{l.native}</span><em>{l.label}</em><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
              </button>
            ))}
            {languages.length === 0 && <p className="as-vp-none">No language matches “{query}”.</p>}
          </div>
        </>
      ) : (
        <>
          <div className="as-vp-bar">
            <div className="as-vp-sex" role="group" aria-label="Show voices">
              {['all', 'female', 'male'].map((g) => {
                const n = g === 'all' ? prefs.voices.length : prefs.voices.filter((v) => v.gender === g).length
                return <button key={g} type="button" aria-pressed={gender === g} disabled={!n} onClick={() => setGender(g)}><span>{g}</span><b>{n}</b></button>
              })}
            </div>
          </div>
          <div className="as-vp-list" ref={list} data-lenis-prevent>
            {voices.map((v) => (
              <div key={v.id} className="as-vp-row" data-on={v.id === prefs.voiceId}>
                <button type="button" aria-pressed={v.id === prefs.voiceId} onClick={() => pickVoice(v)}>
                  <span>{v.name}</span><em>{[v.gender, ...v.tags].join(' · ')}</em><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
                </button>
                <button type="button" className={`as-vp-play${previewing === v.id ? ' on' : ''}`} onClick={() => preview(v)} disabled={!v.preview} aria-label={previewing === v.id ? `Stop ${v.name}` : `Hear ${v.name}`}>
                  {previewing === v.id
                    ? <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="6" width="3.6" height="12" /><rect x="13.4" y="6" width="3.6" height="12" /></svg>
                    : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
