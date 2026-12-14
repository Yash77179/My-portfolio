import { getVoice } from './voicePrefs'

// Speaking: the natural voice from the server, streamed; the browser's own voice if that is not available.

export const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

// How long each word takes to say: its letters, plus a pause after commas and full stops. The seconds-per-unit is learned
// from the pieces already spoken, so the highlighted word stays with the voice instead of drifting.
const unitsOf = (word) => word.replace(/[^\p{L}\p{N}]/g, '').length + 1.5 + (/[.!?]$/.test(word) ? 5 : /[,;:]$/.test(word) ? 2.5 : 0)

// every voice that is currently speaking, so that everything can be silenced at once (ending a call, closing the panel)
const active = new Set()
export function stopSpeaking() {
  for (const s of [...active]) s.stop()
  window.speechSynthesis?.cancel()
}

// cut text into pieces the voice service accepts, at sentence ends
function pieces(text, max = 560) {
  const out = []
  let rest = text.replace(/\s+/g, ' ').trim()
  // a short first piece (one sentence), so the voice can start as soon as possible
  const first = rest.match(/^(.{40,190}?[.!?])\s+(?=\S)/)
  if (first) { out.push(first[1]); rest = rest.slice(first[0].length) }
  while (rest.length > max) {
    const cut = Math.max(rest.lastIndexOf('. ', max), rest.lastIndexOf('? ', max), rest.lastIndexOf('! ', max))
    const at = cut > 120 ? cut + 1 : max
    out.push(rest.slice(0, at).trim())
    rest = rest.slice(at).trim()
  }
  if (rest) out.push(rest)
  return out
}

// speak(text, { onWord }) -> { done: Promise (resolves when it ends or is stopped), stop() }
// onWord(i) is told which word is being spoken, so captions can follow along
export function speak(text, { onWord, onStart, keep } = {}) {
  if (!keep) stopSpeaking() // only ever one voice at a time (a short line spoken over a held one passes keep, so the held one is not cut)
  const parts = pieces(text)
  const { lang, voiceId } = getVoice()
  const words = text.split(/\s+/).filter(Boolean)
  let stopped = false
  let started = false
  const begin = () => { if (!started) { started = true; onStart?.() } }
  // Each piece is fetched whole before it plays (the next one while this one speaks), so its true length is known and the highlighted
  // word can be placed exactly: time into the piece, as a share of its length, over the weight of its words.
  const ctrl = new AbortController()
  const fetched = []
  const get = (i) => {
    if (!fetched[i]) {
      const url = `/api/tts?text=${encodeURIComponent(parts[i])}&lang=${encodeURIComponent(lang)}${voiceId ? `&voice=${encodeURIComponent(voiceId)}` : ''}`
      const entry = { audio: null, url: '' }
      entry.ready = fetch(url, { signal: ctrl.signal })
        .then((r) => { if (!r.ok) throw new Error(`tts ${r.status}`); return r.blob() })
        .then((blob) => {
          entry.url = URL.createObjectURL(blob)
          const a = new Audio(entry.url)
          entry.audio = a
          return new Promise((resolve, reject) => { a.onloadedmetadata = () => resolve(entry); a.onerror = reject; a.preload = 'auto'; a.load() })
        })
      entry.ready.catch(() => {}) // a failure is handled where the piece is played
      fetched[i] = entry
    }
    return fetched[i]
  }
  let audio = null
  let timer = 0
  let tick = null // the clock that follows the audio and moves the highlighted word
  let paused = false
  let resumeFn = null // a piece that was ready while the voice was on hold; it starts when the hold ends
  let lastWord = -1
  let finish = () => {}
  const done = new Promise((resolve) => { finish = resolve })
  // words only ever move forward, so the highlight never steps back and a sentence is never shown twice
  const word = (n) => { if (n > lastWord) { lastWord = n; onWord?.(n) } }

  const end = () => {
    clearInterval(timer)
    active.delete(handle)
    finish()
  }

  // the browser's own voice, for whatever is left: it reports exactly which word it is on
  const browser = (from, offset) => {
    const synth = window.speechSynthesis
    if (stopped || !synth) return end()
    const rest = parts.slice(from).join(' ')
    const starts = []
    let at = 0
    rest.split(/\s+/).filter(Boolean).forEach((w) => { at = rest.indexOf(w, at); starts.push(at); at += w.length })
    const utterance = new SpeechSynthesisUtterance(rest)
    utterance.lang = lang
    utterance.onstart = begin
    utterance.onboundary = (e) => {
      let w = 0
      while (w + 1 < starts.length && starts[w + 1] <= e.charIndex) w++
      word(offset + w)
    }
    utterance.onend = end
    utterance.onerror = end
    synth.speak(utterance)
  }

  const play = (i, offset) => {
    if (stopped) return end()
    if (i >= parts.length) return end()
    const piece = parts[i].split(/\s+/).filter(Boolean)
    const count = piece.length
    const cum = []
    piece.reduce((sum, w) => { cum.push(sum + unitsOf(w)); return sum + unitsOf(w) }, 0)
    const total = cum[cum.length - 1] || 1
    if (i + 1 < parts.length) get(i + 1)
    let failed = false
    const fail = () => {
      if (failed || stopped) return
      failed = true
      clearInterval(timer)
      browser(i, offset)
    }
    get(i).ready.then((entry) => {
      if (stopped) return
      audio = entry.audio
      audio.onerror = fail
      audio.onended = () => {
        clearInterval(timer)
        word(offset + count - 1)
        play(i + 1, offset + count)
      }
      const start = () => audio.play().then(() => {
        if (stopped) return
        begin()
        clearInterval(timer)
        const length = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : total * 0.07
        tick = () => {
          if (!audio) return
          // a little behind the clock, for the time sound takes to leave the speaker
          const at = (Math.max(0, audio.currentTime - 0.1) / length) * total
          let w = 0
          while (w < count - 1 && cum[w] < at) w++
          word(offset + w)
        }
        timer = setInterval(tick, 40)
      })
      if (paused) { resumeFn = start; return }
      return start()
    }).catch(fail)
  }

  const handle = {
    done,
    words,
    // hold the voice exactly where it is (the highlighted word stays too), and carry on from the same spot later
    pause() {
      if (stopped || paused) return
      paused = true
      clearInterval(timer)
      audio?.pause()
      window.speechSynthesis?.pause()
    },
    resume() {
      if (stopped || !paused) return
      paused = false
      window.speechSynthesis?.resume()
      if (resumeFn) { const go = resumeFn; resumeFn = null; go(); return }
      if (audio && !audio.ended && audio.paused) audio.play().then(() => { if (!stopped && tick) { clearInterval(timer); timer = setInterval(tick, 40) } }).catch(() => {})
    },
    get paused() { return paused },
    stop() {
      stopped = true
      // every piece, including the ones fetched ahead, is silenced and let go
      ctrl.abort()
      for (const e of fetched) if (e) { if (e.audio) { e.audio.onended = null; e.audio.onerror = null; e.audio.pause() } if (e.url) URL.revokeObjectURL(e.url) }
      window.speechSynthesis?.cancel()
      end()
    },
  }
  active.add(handle)
  play(0, 0)
  return handle
}
