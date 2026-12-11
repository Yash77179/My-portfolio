import { useCallback, useEffect, useRef, useState } from 'react'
import { Recognition, speak } from './voice'
import './live.css'

const OPENERS = [
  'Hi, I’m Yash’s assistant. Ask me anything about his work, or why you should hire him.',
  'Hello. I can tell you about Yash’s projects, his skills, or why he’s worth hiring. What would you like to know?',
  'Hey there. Go ahead and ask me about Yash.',
]

const STATUS = {
  starting: ['Connecting', 'One moment'],
  listening: ['I’m listening', 'Ask about his projects, skills, or why to hire him'],
  thinking: ['Thinking', 'Looking through what Yash has built'],
  speaking: ['Speaking', 'Tap the orb to interrupt'],
  muted: ['Microphone is muted', 'Unmute to keep talking'],
  blocked: ['Microphone is blocked', 'Allow microphone access in your browser, then try again'],
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

// A hands-free conversation, like a voice call: you talk, when you pause it answers aloud, then it listens again.
export default function LiveMode({ onAsk, onClose }) {
  const [state, setState] = useState('starting')
  const [heard, setHeard] = useState('')
  const [reading, setReading] = useState(null) // { words, at }
  const [muted, setMuted] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const live = useRef({ alive: true, muted: false, state: 'starting', recognition: null, silence: 0, said: null, text: '' })
  const closeRef = useRef(null)

  const go = (next) => {
    live.current.state = next
    setState(next)
  }

  const stopListening = useCallback(() => {
    const l = live.current
    clearTimeout(l.silence)
    if (l.recognition) {
      l.recognition.onend = null
      l.recognition.onresult = null
      l.recognition.onerror = null
      try { l.recognition.abort() } catch { /* already stopped */ }
      l.recognition = null
    }
  }, [])

  const say = useCallback(async (text) => {
    const l = live.current
    go('speaking')
    const spoken = speak(text, { onWord: (at) => l.alive && setReading({ words: text.split(/\s+/).filter(Boolean), at }) })
    l.said = spoken
    setReading({ words: spoken.words, at: 0 })
    await spoken.done
    l.said = null
    setReading(null)
  }, [])

  // a question was finished: stop listening, get the answer, say it, then listen again
  const submit = useCallback(async (question) => {
    const l = live.current
    stopListening()
    go('thinking')
    let answer = ''
    try {
      answer = await onAsk(question)
    } catch {
      answer = 'Sorry, I could not answer that just now. Try asking again.'
    }
    if (!l.alive) return
    await say(answer)
    if (l.alive && l.state === 'speaking') listen() // eslint-disable-line no-use-before-define
  }, [onAsk, say, stopListening])

  const listen = useCallback(() => {
    const l = live.current
    if (!l.alive) return
    if (l.muted) return go('muted')
    stopListening()
    l.text = ''
    setHeard('')
    go('listening')
    const recognition = new Recognition()
    recognition.lang = 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      l.text = text.trim()
      setHeard(l.text)
      // you have finished when there has been real silence; a little longer if you have only said a few words
      clearTimeout(l.silence)
      if (l.text) l.silence = setTimeout(() => l.alive && l.state === 'listening' && submit(l.text), l.text.split(/\s+/).length < 3 ? 2200 : 1400)
    }
    recognition.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { stopListening(); go('blocked') }
    }
    // the browser ends a session on its own after a while: quietly start another
    recognition.onend = () => { if (l.alive && l.state === 'listening') { try { recognition.start() } catch { /* already running */ } } }
    l.recognition = recognition
    try { recognition.start() } catch { go('blocked') }
  }, [stopListening, submit])

  // the call
  useEffect(() => {
    const l = live.current
    l.alive = true
    closeRef.current?.focus()
    ;(async () => {
      await say(OPENERS[Math.floor(Math.random() * OPENERS.length)])
      if (l.alive && l.state === 'speaking') listen()
    })()
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000)
    const key = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => {
      l.alive = false
      clearInterval(tick)
      window.removeEventListener('keydown', key)
      stopListening()
      l.said?.stop()
    }
  }, [])

  const tap = () => {
    const l = live.current
    if (l.state === 'speaking') { l.said?.stop(); setReading(null); listen() }
    else if (l.state === 'blocked') listen()
  }

  const mute = () => {
    const l = live.current
    l.muted = !l.muted
    setMuted(l.muted)
    if (l.muted) { stopListening(); if (l.state === 'listening') go('muted') }
    else if (l.state === 'muted') listen()
  }

  const [title, hint] = STATUS[state]
  const words = reading?.words || []

  return (
    <div className="lv" role="dialog" aria-modal="true" aria-label="Live conversation" data-state={state}>
      <i className="lv-line a" aria-hidden="true" /><i className="lv-line b" aria-hidden="true" />
      <header>
        <div>
          <p className="name">Live</p>
          <p className="time"><i />{clock(seconds)}</p>
        </div>
        <button type="button" className="x" onClick={onClose} aria-label="End the call"><i /><i /></button>
      </header>

      <div className="stage">
        <button type="button" className="orb" onClick={tap} aria-label={state === 'speaking' ? 'Interrupt and talk' : 'Orb'}>
          <span className="ring r1" /><span className="ring r2" /><span className="ring r3" />
          <span className="core" />
        </button>
        <h2 key={state} aria-live="polite">{title}</h2>
        <p className="hint">{hint}</p>

        <div className="captions">
          {heard && state !== 'speaking' && <p className="heard">&ldquo;{heard}&rdquo;</p>}
          {state === 'speaking' && words.length > 0 && (
            <p className="read">
              {words.map((w, i) => <span key={i} className={i < (reading.at ?? 0) ? 'said' : i === reading.at ? 'now' : ''}>{w} </span>)}
            </p>
          )}
        </div>
      </div>

      <div className="controls">
        <button type="button" className={`round ${muted ? 'on' : ''}`} onClick={mute} aria-pressed={muted} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}>
          <i className="mic" />{muted && <u />}
        </button>
        <button type="button" className="end" ref={closeRef} onClick={onClose}>
          <span>End call</span><i aria-hidden="true">✕</i>
        </button>
      </div>
    </div>
  )
}
