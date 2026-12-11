import { useCallback, useEffect, useRef, useState } from 'react'
import { offlineAnswer } from '../../../shared/retrieve.js'
import { Label, Wipe } from './blocks'
import Btn from './Btn'
import LiveMode from './LiveMode'
import { Recognition, speak } from './voice'
import './askme.css'

const QUESTIONS = [
  'Why should we hire you?',
  'Tell me about Exanor',
  'What is CareerBridge?',
  'What are your skills?',
  'Where do you study?',
  'Are you available?',
]

const GREETING = 'Ask about Yash’s projects, skills and education, or why you should hire him. Answers come only from what is on this portfolio.'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const two = (n) => String(n).padStart(2, '0')

// which service wrote the answer, said plainly
const author = (mode) => (!mode || mode === 'knowledge' ? 'Portfolio facts' : mode.startsWith('nvidia') ? 'Nemotron' : mode.startsWith('gemini') ? 'Gemini' : mode.startsWith('openrouter') ? 'OpenRouter' : 'AI')

// Ask me: a numbered, ruled transcript of questions and answers, in the same grid as the rest of the site.
export default function AskMe() {
  const [log, setLog] = useState([])
  const [typed, setTyped] = useState(0)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [aloud, setAloud] = useState(false)
  const [speaking, setSpeaking] = useState(-1)
  const [live, setLive] = useState(false)
  const [copied, setCopied] = useState(-1)
  const listRef = useRef(null)
  const fieldRef = useRef(null)
  const voice = useRef(null)
  const logRef = useRef(log)
  logRef.current = log
  const last = log[log.length - 1]

  useEffect(() => {
    if (!last || last.pending || typed >= last.a.length) return undefined
    const timer = setTimeout(() => setTyped((n) => (calm() ? last.a.length : n + 2)), 16)
    return () => clearTimeout(timer)
  }, [typed, last])

  // keep the newest exchange in view, inside the transcript only
  useEffect(() => {
    listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [typed, log.length])

  const stop = useCallback(() => {
    voice.current?.stop()
    voice.current = null
    setSpeaking(-1)
  }, [])
  useEffect(() => stop, [stop])

  const say = (answer, index) => {
    stop()
    setSpeaking(index)
    const spoken = speak(answer)
    voice.current = spoken
    spoken.done.then(() => { if (voice.current === spoken) setSpeaking(-1) })
  }

  // asks the assistant; returns the answer. `quiet` keeps read-aloud off (Live mode speaks it itself)
  const ask = useCallback(async (question, { quiet = false } = {}) => {
    const q = question.trim()
    if (!q) return ''
    stop()
    const history = logRef.current.flatMap((m) => [{ role: 'user', content: m.q }, { role: 'assistant', content: m.a }])
    const index = logRef.current.length
    setLog((old) => [...old, { q, a: '', sources: [], pending: true }])
    setText('')
    if (fieldRef.current) fieldRef.current.style.height = 'auto'
    setBusy(true)
    let result
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q, history }),
        signal: AbortSignal.timeout(40000),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'failed')
      result = data
    } catch {
      // no server, no network or a rate limit: answer from the same knowledge base right here in the browser
      result = offlineAnswer(q)
    }
    setTyped(quiet ? result.answer.length : 0)
    setLog((old) => old.map((m, i) => (i === old.length - 1 ? { q, a: result.answer, sources: result.sources || [], mode: result.mode } : m)))
    setBusy(false)
    if (aloud && !quiet) say(result.answer, index)
    return result.answer
  }, [aloud, stop])

  const copy = async (answer, i) => {
    try { await navigator.clipboard.writeText(answer); setCopied(i); setTimeout(() => setCopied(-1), 1600) } catch { /* clipboard unavailable */ }
  }

  const fit = (el) => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px` }
  const submit = (e) => { e?.preventDefault(); if (!busy && text.trim()) ask(text) }
  const clear = () => { stop(); setLog([]); setTyped(0) }

  return (
    <section className="am">
      <div className="am-side">
        <div className="head">
          <Label>Ask me</Label>
          <Wipe lines={['Go on,', 'ask me', 'something']} />
        </div>
        <ol className="picks">
          {QUESTIONS.map((q, i) => (
            <li key={q}>
              <button type="button" className={i === 0 ? 'first' : ''} disabled={busy} onClick={() => ask(q)}>
                <em>{two(i + 1)}</em><span>{q}</span><i aria-hidden="true">→</i>
              </button>
            </li>
          ))}
        </ol>
        {Recognition && (
          <div className="golive">
            <div>
              <p className="k">Live</p>
              <p className="t">Talk instead. It answers out loud.</p>
            </div>
            <Btn tone="solid" icon="●" onClick={() => { stop(); setLive(true) }}>Go live</Btn>
          </div>
        )}
      </div>

      <div className="am-chat">
        <div className="am-bar">
          <p>Transcript<b>{two(log.length)}</b></p>
          <Btn className="xb-sm" icon="✕" onClick={clear} disabled={busy || !log.length}>Clear</Btn>
        </div>

        <div className="am-list" ref={listRef} data-lenis-prevent aria-live="polite">
          {log.length === 0 && (
            <div className="am-empty">
              <p className="k">Ready</p>
              <p>{GREETING}</p>
            </div>
          )}
          {log.map((m, i) => {
            const isLast = i === log.length - 1
            const done = !m.pending && (!isLast || typed >= m.a.length)
            return (
              <article key={i} className="am-ex">
                <header><b>{two(i + 1)} /</b><span>Question</span></header>
                <h3 className="q">{m.q}</h3>
                <div className="ans">
                  <header><b /><span>Answer</span><em>{m.pending ? 'Thinking' : author(m.mode)}</em></header>
                  {m.pending
                    ? <div className="wait" role="status" aria-label="Thinking"><i /></div>
                    : <p className="say">{isLast ? m.a.slice(0, typed) : m.a}{isLast && typed < m.a.length && <i className="caret" />}</p>}
                  {done && (
                    <footer>
                      <div className="btns">
                        <Btn className="xb-sm" icon={speaking === i ? '■' : '▶'} onClick={() => (speaking === i ? stop() : say(m.a, i))}>{speaking === i ? 'Stop' : 'Listen'}</Btn>
                        <Btn className="xb-sm" icon={copied === i ? '✓' : '⧉'} onClick={() => copy(m.a, i)}>{copied === i ? 'Copied' : 'Copy'}</Btn>
                      </div>
                      {m.sources?.length > 0 && <p className="src"><b>Based on</b>{m.sources.map((x) => x.replace('Project: ', '')).join(' · ')}</p>}
                    </footer>
                  )}
                </div>
              </article>
            )
          })}
        </div>

        <form className="am-composer" onSubmit={submit}>
          <label htmlFor="am-q">Your question</label>
          <textarea
            id="am-q"
            ref={fieldRef}
            rows={1}
            value={text}
            maxLength={400}
            placeholder="Type here, or pick one on the left"
            disabled={busy}
            onChange={(e) => { setText(e.target.value); fit(e.target) }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e) }}
          />
          <div className="tools">
            <button type="button" className="switch" role="switch" aria-checked={aloud} onClick={() => { if (aloud) stop(); setAloud(!aloud) }}>
              <i /><span>Read answers aloud</span>
            </button>
            <span className="grow" />
            <span className="count" aria-hidden="true">{two(Math.floor(text.length / 4))}/100</span>
            <Btn tone="solid" type="submit" disabled={busy || !text.trim()}>Send</Btn>
          </div>
        </form>
      </div>

      {live && <LiveMode onAsk={(q) => ask(q, { quiet: true })} onClose={() => setLive(false)} />}
    </section>
  )
}
