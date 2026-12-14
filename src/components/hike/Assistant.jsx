import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { offlineAnswer } from '../../../shared/retrieve.js'
import { takeMood } from '../../../shared/moods.js'
import Btn from './Btn'
import OrbGL from './OrbGL'
import AssistantLive from './AssistantLive'
import VoicePanel from './VoicePanel'
import { Recognition, speak, stopSpeaking } from './voice'
import { getVoice, recognitionLang, useVoicePrefs } from './voicePrefs'
import './assistant.css'
import './tour.css'

// the words drifting behind the orb on the welcome screen: the engineering stack Yash builds with
const POSTER = [['React', 'Node.js'], ['Express', 'MongoDB'], ['JavaScript', 'Java'], ['Tailwind', 'SQL'], ['REST APIs', 'Full-stack']]

// The assistant: an orb in the corner that opens into a ruled, numbered transcript in the site's own language.
// Questions are answered from the portfolio's knowledge base. With voice on, the words appear exactly as they are spoken.
// Live is a hands-free call. The microphone is a pill that opens with a timer and a waveform, with a red bubble to cancel.

const QUESTIONS = [
  'Why should we hire you?',
  'Tell me about Exanor',
  'What is CareerBridge?',
  'What are your skills?',
  'Where do you study?',
  'Are you available?',
]
const COMMANDS = [
  { name: '/ask', hint: 'Pick a question to ask' },
  { name: '/live', hint: 'Talk hands-free' },
  { name: '/new', hint: 'Start a new chat' },
]
const LABEL = { idle: 'Online', listening: 'Listening', thinking: 'Thinking', speaking: 'Answering' }
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const two = (n) => String(n).padStart(2, '0')
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const GAP = 14
// the microphone pill: how far it opens to the left of its button, the room for the cancel bubble, and how long closing takes
const PILL = 158
const SLOT = 38
const CLOSE_MS = 480


// the small bit of markdown a model might still write: **bold**, `code`, [links](https://…) and "- " lists
const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|`[^`]+`)/g
function inline(text, key) {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null
    const k = `${key}-${i}`
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={k}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={k}>{part.slice(1, -1)}</code>
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/)
    if (link) return <a key={k} href={link[2]} target="_blank" rel="noreferrer noopener">{link[1]}</a>
    return <Fragment key={k}>{part}</Fragment>
  })
}
function Prose({ text, caret }) {
  const tail = caret ? <i className="as-caret" /> : null
  const blocks = []
  const lines = text.replace(/\r/g, '').split('\n')
  for (let i = 0; i < lines.length;) {
    if (!lines[i].trim()) { i++; continue }
    if (/^\s*[-*•]\s+/.test(lines[i])) {
      const items = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ''))
      const end = i >= lines.length
      blocks.push(<ul key={`u${i}`}>{items.map((t, j) => <li key={j}>{inline(t, `l${i}${j}`)}{end && j === items.length - 1 && tail}</li>)}</ul>)
      continue
    }
    const para = []
    while (i < lines.length && lines[i].trim() && !/^\s*[-*•]\s+/.test(lines[i])) para.push(lines[i++])
    blocks.push(<p key={`p${i}`}>{inline(para.join(' '), `p${i}`)}{i >= lines.length && tail}</p>)
  }
  return <>{blocks}</>
}

// while it works: a small grid of lights circling, and the seconds so far
function Thinking({ label = 'Thinking' }) {
  const [s, setS] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setS((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const ring = [0, 1, 2, 5, 8, 7, 6, 3]
  return (
    <div className="as-think" role="status" aria-label={label}>
      <span className="as-lattice">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--d': ring.indexOf(i) }} />)}</span>
      <span>{label}{s > 1 ? ` · ${s}s` : ''}</span>
    </div>
  )
}

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false) // built on first open, then kept
  const [log, setLog] = useState([])
  const [typed, setTyped] = useState(0)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [aloud, setAloud] = useState(false)
  const [speaking, setSpeaking] = useState(-1)
  const [copied, setCopied] = useState(-1)
  const [hearing, setHearing] = useState(false)
  const [closing, setClosing] = useState(false)
  const [heard, setHeard] = useState('')
  const [secs, setSecs] = useState(0)
  const [talking, setTalking] = useState(false)
  const [live, setLive] = useState(false)
  const [touring, setTouring] = useState(false)
  const [picker, setPicker] = useState(false)
  const voicePrefs = useVoicePrefs()
  const [sel, setSel] = useState(0)
  const [peek, setPeek] = useState(false)
  const peekTimer = useRef(0)
  const pinned = useRef(false) // the questions drawer was opened by a click, so it stays until chosen from or closed
  const [liveMood, setLiveMood] = useState('idle')
  const launcher = useRef(null)
  // start the live call's bot in the background once the chat has been opened, so it is ready when a call begins
  useEffect(() => { if (mounted) import('./botRig').then((m) => m.warmRig()).catch(() => {}) }, [mounted])
  const boxRef = useRef(null)
  const listRef = useRef(null)
  const padRef = useRef(null)
  const fieldRef = useRef(null)
  const voice = useRef(null)
  const request = useRef(null)
  const listener = useRef(null)
  const closeTimer = useRef(0)
  const anchored = useRef(-1)
  const logRef = useRef(log)
  logRef.current = log
  const last = log[log.length - 1]
  const waiting = !!last?.waiting
  const revealing = !!last && !last.pending && !waiting && typed < last.a.length
  const mood = live ? liveMood : hearing ? 'listening' : busy || waiting ? 'thinking' : revealing || speaking >= 0 ? 'speaking' : 'idle'

  const stopVoice = useCallback(() => {
    voice.current?.stop()
    voice.current = null
    setSpeaking(-1)
  }, [])
  const cardText = useRef(null)
  useEffect(() => { const el = cardText.current; if (el) el.scrollTop = el.scrollHeight }, [heard, hearing])
  const endListening = useCallback(() => {
    const l = listener.current
    listener.current = null
    if (l) {
      clearTimeout(l.pause)
      clearInterval(l.clock)
      l.recognition.onresult = null
      l.recognition.onend = null
      l.recognition.onerror = null
      try { l.recognition.abort() } catch { /* already stopped */ }
      setHearing(false)
      setClosing(true)
      clearTimeout(closeTimer.current)
      closeTimer.current = setTimeout(() => setClosing(false), CLOSE_MS)
    }
    setHeard('')
    setTalking(false)
  }, [])

  const endLive = useCallback(() => {
    setTouring(false)
    // hanging up: the voice, the microphone and any answer still being fetched all stop right now
    stopSpeaking()
    request.current?.abort()
    setLive(false)
    setLiveMood('idle')
    setBusy(false)
  }, [])
  // where the orb has to travel to so that it lands exactly where the big orb sits inside the panel (it becomes that orb as the box grows around it)
  useEffect(() => {
    const el = launcher.current
    if (!el) return
    const place = () => {
      const phone = window.innerWidth <= 560
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const pw = phone ? window.innerWidth - 20 : Math.min(31 * rem, window.innerWidth - 20)
      const ph = phone ? window.innerHeight - 20 : Math.min(640, window.innerHeight - 48)
      const edge = phone ? 14 : 24
      const gap = phone ? 10 : 24
      const cx = window.innerWidth - gap - pw / 2 // centre of the panel
      const cy = window.innerHeight - gap - ph * 0.675 // where the big orb sits in it
      const ox = window.innerWidth - edge - 36
      const oy = window.innerHeight - edge - 36
      el.style.setProperty('--ox', `${Math.round(cx - ox)}px`)
      el.style.setProperty('--oy', `${Math.round(cy - oy)}px`)
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  // the corner orb stays alive while the panel grows out of it, and is only let go once it has faded
  const [seed, setSeed] = useState(true)
  useEffect(() => {
    if (!open) { setSeed(true); return undefined }
    const t = setTimeout(() => setSeed(false), 900)
    return () => clearTimeout(t)
  }, [open])
  const close = useCallback(() => { endLive(); setOpen(false); launcher.current?.focus({ preventScroll: true, focusVisible: false }) }, [endLive])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (live) endLive()
      else if (listener.current) endListening()
      else close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, live, close, endLive, endListening])
  // on a phone the keyboard must not pop up by itself: the visitor taps the box when they want to type
  useEffect(() => { if (open && !live && !window.matchMedia('(hover: none) and (pointer: coarse)').matches) setTimeout(() => fieldRef.current?.focus({ preventScroll: true }), 320) }, [open, live])

  // the answer writes itself in, a few letters at a time (when it is being spoken, the voice sets the pace instead)
  useEffect(() => {
    if (!revealing || last.voiced) return undefined
    const timer = setTimeout(() => setTyped((n) => (calm() ? last.a.length : n + 3)), 14)
    return () => clearTimeout(timer)
  }, [typed, revealing, last])

  // Your question sits at the top and the answer grows underneath it; the view never chases the text down.
  // The spacer gives the newest question room to sit at the top even while the answer is still short.
  useLayoutEffect(() => {
    const box = boxRef.current
    const list = listRef.current
    const pad = padRef.current
    if (!box || !list || !pad) return
    const asked = log.length - 1
    const row = asked >= 0 ? list.querySelector(`[data-n="${asked}"]`) : null
    if (!row) { pad.style.height = '0px'; return }
    const top = (n) => n.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const below = top(list) + list.offsetHeight - top(row)
    pad.style.height = `${Math.max(0, box.clientHeight - GAP - below)}px`
    if (anchored.current !== asked) {
      anchored.current = asked
      box.scrollTo({ top: top(row) - GAP, behavior: calm() ? 'auto' : 'smooth' })
    }
  }, [log, typed, open, live])

  useEffect(() => () => { stopVoice(); endListening(); request.current?.abort(); clearTimeout(closeTimer.current) }, [stopVoice, endListening])

  // Say an answer. `sync` ties the text to the voice: nothing is shown until the voice has begun, then each word appears as it is spoken.
  const say = (answer, index, sync = false) => {
    stopVoice()
    setSpeaking(index)
    const words = answer.split(/\s+/).filter(Boolean)
    const ends = []
    let at = 0
    words.forEach((w) => { at = answer.indexOf(w, at) + w.length; ends.push(at) })
    const upTo = (n) => setTyped(ends[Math.max(0, Math.min(n, words.length - 1))] ?? answer.length)
    let began = 0
    let gotWord = false
    let clockTick = 0
    let giveUp = 0
    const patch = (change) => setLog((old) => old.map((m, i) => (i === index ? { ...m, ...change } : m)))
    const spoken = speak(answer, {
      onStart: () => {
        if (!sync) return
        clearTimeout(giveUp)
        patch({ waiting: false })
        began = performance.now()
        upTo(0)
        // a voice that does not report words (the browser's own) is followed by the clock
        clockTick = setInterval(() => { if (!gotWord) upTo(Math.floor(((performance.now() - began) / 1000) * 2.6)) }, 120)
      },
      onWord: (n) => { if (sync) { gotWord = true; upTo(n) } },
    })
    voice.current = spoken
    if (sync) {
      // if the voice never starts, show the text anyway rather than leaving the answer hidden
      giveUp = setTimeout(() => { spoken.stop(); patch({ waiting: false, voiced: false }); setTyped(0) }, 8000)
    }
    spoken.done.then(() => {
      clearInterval(clockTick)
      clearTimeout(giveUp)
      if (sync) { patch({ waiting: false }); setTyped(answer.length) }
      if (voice.current === spoken) setSpeaking(-1)
    })
  }

  const aloudRef = useRef(aloud)
  aloudRef.current = aloud
  const ask = async (question, { quiet = false } = {}) => {
    const q = question.trim()
    if (!q || busy) return ''
    stopVoice()
    const history = logRef.current.filter((m) => !m.pending).flatMap((m) => [{ role: 'user', content: m.q }, { role: 'assistant', content: m.a }])
    const index = logRef.current.length
    const began = performance.now()
    setLog((old) => [...old, { q, a: '', sources: [], pending: true }])
    setText('')
    if (fieldRef.current) fieldRef.current.style.height = 'auto'
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    let result
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q, history, language: getVoice().language.name, gender: getVoice().voice?.gender }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000)]),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'failed')
      result = data
    } catch {
      if (controller.signal.aborted) {
        setLog((old) => old.map((m, i) => (i === index ? { ...m, a: '', pending: false, stopped: true } : m)))
        setBusy(false)
        return ''
      }
      // no server, no network or a rate limit: answer from the same knowledge base right here in the browser
      result = offlineAnswer(q)
    }
    request.current = null
    // whatever the source, no emotion command can ever reach the screen or the voice
    { const t = takeMood(result.answer); if (t.text) result = { ...result, answer: t.text, ...(result.beats ? {} : t.mood ? { mood: t.mood, beats: t.beats } : {}), ...(result.stops ? {} : t.stops?.length ? { stops: t.stops } : {}) } }
    const voiced = aloudRef.current && !quiet
    setTyped(quiet ? result.answer.length : 0)
    setLog((old) => old.map((m, i) => (i === index ? { q, a: result.answer, sources: result.sources || [], mode: result.mode, ms: performance.now() - began, voiced, waiting: voiced } : m)))
    setBusy(false)
    if (voiced) say(result.answer, index, true)
    lastMood.current = { mood: result.mood || null, beats: result.beats || [], stops: result.stops || [] }
    return result.answer
  }
  // the live call keeps asking through the latest version of ask
  const askRef = useRef(ask)
  askRef.current = ask
  // the live call also gets the face the model chose for its answer
  const lastMood = useRef(null)
  const askLive = useCallback(async (q) => {
    lastMood.current = null
    const answer = await askRef.current(q, { quiet: true })
    return { answer, mood: lastMood.current?.mood || null, beats: lastMood.current?.beats || [], stops: lastMood.current?.stops || [] }
  }, [])

  const stopAll = () => {
    request.current?.abort()
    stopVoice()
    setTyped(Infinity)
  }
  const fresh = () => {
    request.current?.abort()
    stopVoice()
    endListening()
    setLog([])
    setTyped(0)
    setBusy(false)
    anchored.current = -1
    if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) fieldRef.current?.focus()
  }
  const openPanel = () => { if (mounted) setOpen(true); else { setMounted(true); requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true))) } }
  const startLive = () => {
    stopVoice()
    endListening()
    setLive(true)
  }

  // dictation: tap the mic and talk; the words appear in a floating card. "Done" puts them in the message box to read, change and send yourself; "Cancel" throws them away.
  const finishListening = () => {
    const said = listener.current?.final || ''
    endListening()
    if (said) {
      setText((t) => `${t ? `${t} ` : ''}${said}`.slice(0, 400))
      requestAnimationFrame(() => { const el = fieldRef.current; if (el) { el.focus(); fit(el); el.setSelectionRange(el.value.length, el.value.length) } })
    }
  }
  const listen = () => {
    if (!Recognition || busy) return
    if (listener.current) return finishListening()
    stopVoice()
    clearTimeout(closeTimer.current)
    setClosing(false)
    const recognition = new Recognition()
    recognition.lang = recognitionLang(getVoice().lang)
    recognition.continuous = true
    recognition.interimResults = true
    const l = { recognition, final: '', pause: 0, clock: 0, quiet: 0 }
    listener.current = l
    setSecs(0)
    l.clock = setInterval(() => setSecs((n) => n + 1), 1000)
    recognition.onresult = (e) => {
      let said = ''
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript
      l.final = said.trim()
      setHeard(l.final)
      setTalking(true)
      clearTimeout(l.quiet)
      l.quiet = setTimeout(() => setTalking(false), 500)
      clearTimeout(l.pause)
    }
    recognition.onerror = () => { if (listener.current === l) endListening() }
    recognition.onend = () => { if (listener.current === l) endListening() }
    try { recognition.start(); setHearing(true) } catch { endListening() }
  }

  const copy = async (answer, i) => {
    try { await navigator.clipboard.writeText(answer); setCopied(i); setTimeout(() => setCopied(-1), 1600) } catch { /* clipboard unavailable */ }
  }
  const fit = (el) => { if (el) el.scrollLeft = el.scrollWidth } // one line only: long text slides along instead of making the box taller
  const submit = (e) => { e?.preventDefault(); if (options.length) return choose(options[at]); if (!busy && text.trim()) ask(text) }

  // typing "/" opens a small menu: /ask lists the questions, /live and /new run
  const cmd = text.trim().toLowerCase()
  const asking = !hearing && /^\/ask(\s|$)/.test(cmd)
  const needle = asking ? cmd.slice(4).trim() : ''
  const peeking = peek && !text && !hearing
  // a click or tap anywhere outside the questions pop-up (and its /ask tab) closes it, and so does Escape
  useEffect(() => {
    if (!peek) return undefined
    const away = (e) => {
      if (e.target.closest?.('.as-menu, .as-ask-chip')) return
      pinned.current = false
      clearTimeout(peekTimer.current)
      setPeek(false)
    }
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); away({ target: document.body }) } }
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc, true) }
  }, [peek])
  const options = peeking ? QUESTIONS.map((q) => ({ name: q, hint: '', kind: 'question' })) : hearing ? [] : asking
    ? QUESTIONS.filter((q) => q.toLowerCase().includes(needle)).map((q) => ({ name: q, hint: '', kind: 'question' }))
    : cmd.startsWith('/') ? COMMANDS.filter((c) => c.name.startsWith(cmd)).map((c) => ({ ...c, kind: 'command' })) : []
  const at = Math.min(sel, Math.max(0, options.length - 1))
  const choose = (o) => {
    if (!o) return
    pinned.current = false
    if (o.kind === 'question') { setText(''); setPeek(false); ask(o.name); return }
    if (o.name === '/ask') { setText('/ask '); setSel(0); fieldRef.current?.focus(); return }
    setPeek(false)
    setText('')
    if (o.name === '/live') startLive()
    else if (o.name === '/new') fresh()
  }

  const empty = log.length === 0
  const micRoom = hearing || closing

  return (
    <>
      {mounted && (
        <section className="as" role="dialog" aria-label="Ask Yash's assistant" data-open={open ? '' : undefined} data-empty={empty && !live ? '' : undefined} data-tour={live && touring ? '' : undefined} inert={!open}>
          <header className="as-head">
            <div className="as-id">
              <p className="as-title">{live ? 'Live' : 'Ask Yash'}</p>
              <p className="as-sub" aria-live="polite">{live ? 'a hands-free conversation' : mood === 'idle' ? 'his portfolio, answered.' : `${LABEL[mood].toLowerCase()}…`}</p>
            </div>
            {!live && (
              <button type="button" className="as-cell as-cell-live" onClick={startLive} aria-label="Start Live: talk hands-free" title="Live: talk hands-free">
                <span className="as-eq" aria-hidden="true"><i /><i /><i /><i /><i /></span>
                <span>Live</span>
              </button>
            )}
            {!live && !empty && (
              <button type="button" className="as-cell as-cell-new" onClick={fresh} aria-label="New chat" title="New chat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6" /><path d="M17.5 3.5a1.8 1.8 0 0 1 2.6 2.6L12 14l-3.5.9L9.4 11z" /></svg>
                <span>New</span>
              </button>
            )}
            <button type="button" className="as-cell as-cell-close" onClick={close} aria-label="Close" title="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13" /></svg>
              <span>Close</span>
            </button>
          </header>

          {live ? (
            <AssistantLive ask={askLive} onEnd={endLive} onMood={setLiveMood} onTour={setTouring} />
          ) : (
            <>
              <div className="as-box" ref={boxRef} data-lenis-prevent>
                {empty ? (
                  <div className="as-welcome">
                    <div className="as-poster" aria-hidden="true">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
                        <div key={r} className={`as-poster-row${r % 2 ? ' rev' : ''}`}>
                          <span>{[...Array(2)].map((_, k) => POSTER[(r * 2) % POSTER.length].concat(POSTER[(r * 2 + 1) % POSTER.length]).map((w, j) => <b key={`${k}-${j}`}>{w}<i>✦</i></b>))}</span>
                        </div>
                      ))}
                    </div>
                    <div className="as-stage" aria-hidden="true" />
                    <h2>Ask me anything<br /><i>about Yash.</i></h2>
                    <p>His projects, skills and education, or why to hire him. Answers come only from what is on this portfolio.</p>
                    
                  </div>
                ) : (
                  <>
                    <div className="as-log" ref={listRef} role="log" aria-live="polite">
                      {log.map((m, i) => {
                        const isLast = i === log.length - 1
                        const shown = isLast ? Math.min(typed, m.a.length) : m.a.length
                        const done = !m.pending && !m.waiting && shown >= m.a.length
                        const working = m.pending || m.waiting || (isLast && !done)
                        return (
                          <article className="as-turn" key={i} data-n={i}>
                            <p className="as-k as-you">You</p>
                            <h3 className="as-q">{m.q}</h3>
                            <div className="as-bot">
                              <div className="as-k as-who">
                                <span className={`as-logo${working ? ' busy' : ''}`} aria-hidden="true"></span>
                                <b>Yash’s assistant</b>
                                <em>{m.pending ? 'Thinking' : m.waiting ? 'Voice' : !working && !m.stopped && m.ms >= 100 ? `${(m.ms / 1000).toFixed(1)}s` : ''}</em>
                              </div>
                              <div className="as-card">
                              {m.pending ? <Thinking /> : m.waiting ? <Thinking label="Getting the voice ready" /> : m.stopped ? <p className="as-note">Stopped.</p> : (
                                <div className="as-say"><Prose text={m.a.slice(0, shown)} caret={!done} /></div>
                              )}
                                                            </div>
                              {done && !m.stopped && (
                                <div className="as-acts">
                                  <button type="button" className={`as-act${speaking === i ? ' on' : ''}`} onClick={() => (speaking === i ? stopVoice() : say(m.a, i))} aria-label={speaking === i ? 'Stop reading aloud' : 'Read aloud'}>
                                    <svg className="as-ico as-ico-play" viewBox="0 0 24 24" aria-hidden="true"><path className="l" d="M6 4L12 8V16L6 20Z" /><path className="r" d="M12 8L19 12V12L12 16Z" /></svg>
                                    <span>{speaking === i ? 'Pause' : 'Listen'}</span>
                                  </button>
                                  <button type="button" className={`as-act${copied === i ? ' on' : ''}`} onClick={() => copy(m.a, i)} aria-label="Copy answer">
                                    <svg className="as-ico as-ico-copy" viewBox="0 0 24 24" aria-hidden="true"><rect className="back" x="9" y="9" width="11" height="11" rx="1.5" /><rect className="front" x="4" y="4" width="11" height="11" rx="1.5" /><path className="tick" d="M7.5 9.5l2.2 2.2 4-4.4" /></svg>
                                    <span>{copied === i ? 'Copied' : 'Copy'}</span>
                                  </button>
                                  
                                </div>
                              )}
                              {m.sources?.length > 0 && <p className="as-src"><b>Based on</b> {m.sources.map((x) => x.replace('Project: ', '')).slice(0, 2).join(' · ')}</p>}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                    <div ref={padRef} aria-hidden="true" />
                  </>
                )}
              </div>

              <form className="as-foot" onSubmit={submit}>
                {options.length > 0 && (
                  <div className="as-menu" role="listbox" onMouseEnter={() => { clearTimeout(peekTimer.current); setPeek(true) }} onMouseLeave={() => { if (!pinned.current) peekTimer.current = setTimeout(() => setPeek(false), 260) }} aria-label={asking || peeking ? 'Questions' : 'Commands'}>
                    <p className="as-menu-h">{peeking ? 'Recommended' : asking ? 'Ask Yash' : 'Commands'}<span>↑↓ · Enter</span></p>
                    {options.map((o, i) => (
                      <button key={o.name} type="button" role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => choose(o)}>
                        {o.kind === 'question' && <i>{two(i + 1)}</i>}
                        <span className={o.kind === 'command' ? 'cmd' : ''}>{o.name}</span>
                        {o.hint && <em>{o.hint}</em>}
                        <b aria-hidden="true">↵</b>
                      </button>
                    ))}
                  </div>
                )}
                {hearing && <p className="as-dict" role="status" aria-live="polite" ref={cardText}>{heard || <em>Go ahead, I am listening…</em>}</p>}
                {!hearing && (
                  <button type="button" className={`as-ask-chip${peeking ? ' open' : ''}`} onClick={() => { if (peeking) { pinned.current = false; setPeek(false) } else { pinned.current = true; setPeek(true) } }} aria-expanded={peeking} aria-label="Questions to try" data-tip="Questions to try">/ask</button>
                )}
                <div className={`as-field${hearing ? ' hear' : ''}`}>
                  <label htmlFor="as-q" className="as-hide">Your question</label>
                  <textarea
                    id="as-q"
                    ref={fieldRef}
                    rows={1}
                    wrap="off"
                    value={text}
                    readOnly={hearing}
                    maxLength={400}
                    placeholder={hearing ? '' : 'Ask about Yash…'}
                    onChange={(e) => { setText(e.target.value); setSel(0); fit(e.target) }}
                    onKeyDown={(e) => {
                      if (options.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setSel((at + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length); return }
                      if (options.length && e.key === 'Tab') { e.preventDefault(); const o = options[at]; setText(o.kind === 'question' ? o.name : `${o.name} `); return }
                      if (e.key === 'Escape' && text) { e.stopPropagation(); setText(''); return }
                      if (e.key === 'Enter' && !e.shiftKey) submit(e)
                    }}
                  />
                  {Recognition && (
                    // The pill opens to the left of the mic with a timer and a waveform, and a red bubble splits off it to cancel (a gooey cell division); closing runs it backwards.
                    <div className="as-micarea" style={{ paddingLeft: hearing ? PILL + SLOT : 0 }}>
                      <svg aria-hidden="true" width="0" height="0" className="as-goosvg">
                        <defs>
                          <filter id="as-goo" colorInterpolationFilters="sRGB">
                            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b" />
                            <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
                          </filter>
                        </defs>
                      </svg>
                      <div className="as-goo" aria-hidden="true" style={{ animation: hearing ? 'as-goo-open 1050ms linear both' : closing ? `as-goo-close ${CLOSE_MS}ms linear both` : 'none' }}>
                        <span className="as-gs" style={{ right: PILL, opacity: closing ? 0 : 1 }} />
                        <span className="as-gs" style={{ right: 0, opacity: closing ? 1 : 0 }} />
                        <span
                          className="as-gb"
                          style={{
                            right: PILL + 3,
                            transform: hearing ? `translateX(-${SLOT - 6}px) scale(1)` : closing ? `translateX(${PILL}px) scale(0.5)` : 'translateX(0) scale(0.55)',
                            transition: hearing ? 'transform 640ms cubic-bezier(0.34, 1.3, 0.64, 1) 140ms' : closing ? `transform ${CLOSE_MS - 60}ms cubic-bezier(0.55, 0, 0.25, 1) 60ms` : 'none',
                          }}
                        />
                      </div>
                      <button type="button" className={`as-cancel${hearing ? ' on' : ''}`} onClick={endListening} aria-label="Cancel recording" tabIndex={hearing ? 0 : -1} aria-hidden={!hearing}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M7 7l10 10M17 7L7 17" /></svg>
                      </button>
                      <button type="button" className={`as-mic${hearing ? ' open' : ''}`} onClick={listen} disabled={busy && !hearing} aria-label={hearing ? 'Finish: put what you said in the box' : 'Talk instead of typing'} title={hearing ? 'Tap to finish' : 'Talk'}>
                        <span className="as-pill-in" aria-hidden="true">
                          <span className="as-time">{clock(secs)}</span>
                          <span className={`as-wave${talking ? ' talk' : ''}`}>{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ '--n': i }} />)}</span>
                        </span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
                      </button>
                    </div>
                  )}
                  {hearing
                    ? <Btn key="done" tone="solid" type="button" className="xb-sm as-send as-done" icon="✓" onClick={finishListening}>Done</Btn>
                    : busy || revealing || waiting
                    ? <Btn key="stop" tone="line" className="xb-sm as-send" icon="■" onClick={stopAll}>Stop</Btn>
                    : <Btn key="send" tone="solid" className="xb-sm as-send" icon="↑" type="submit" disabled={!text.trim() || hearing}>Send</Btn>}
                </div>
                <div className="as-meta">
                  <button type="button" className="as-meta-lang" onClick={() => setPicker(true)} aria-haspopup="dialog" title="Language and voice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" /></svg>{voicePrefs.language.native}</button>
                  <button type="button" role="switch" aria-checked={aloud} onClick={() => { if (aloud) stopVoice(); setAloud(!aloud) }} title="Read answers aloud, with the words shown as they are spoken"><i />{aloud ? 'Voice on' : 'Voice off'}</button>
                </div>
              </form>
            </>
          )}
          <span className="as-seed" aria-hidden="true"><OrbGL mood={mood} className="as-gl-xl" /></span>
          {picker && <VoicePanel onClose={() => setPicker(false)} onChange={stopVoice} />}
        </section>
      )}

      <button
        ref={launcher}
        type="button"
        className={`as-launch${open ? ' away' : ''}`}
        onClick={openPanel}
        aria-label="Ask Yash's assistant"
        aria-expanded={open}
      >
        <span className="as-launch-orb">{seed && <OrbGL mood={mood} className="as-gl-md" />}</span>
        <span className="as-launch-text"><span data-text="Ask me">Ask me</span><b aria-hidden="true">↗</b></span>
      </button>
    </>
  )
}
