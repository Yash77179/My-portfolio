// Speaking: the natural voice from the server, streamed; the browser's own voice if that is not available.

export const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

const WORDS_PER_SECOND = 2.6

// cut text into pieces the voice service accepts, at sentence ends
function pieces(text, max = 560) {
  const out = []
  let rest = text.replace(/\s+/g, ' ').trim()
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
export function speak(text, { onWord } = {}) {
  const parts = pieces(text)
  const words = text.split(/\s+/).filter(Boolean)
  let stopped = false
  let audio = null
  let timer = 0
  let finish = () => {}
  const done = new Promise((resolve) => { finish = resolve })

  const end = () => {
    clearInterval(timer)
    finish()
  }

  // the browser's own voice, for whatever is left
  const browser = (from) => {
    const synth = window.speechSynthesis
    if (stopped || !synth) return end()
    const utterance = new SpeechSynthesisUtterance(parts.slice(from).join(' '))
    utterance.lang = 'en-US'
    utterance.onend = end
    utterance.onerror = end
    synth.speak(utterance)
  }

  const play = (i, offset) => {
    if (stopped) return end()
    if (i >= parts.length) return end()
    const count = parts[i].split(/\s+/).filter(Boolean).length
    audio = new Audio(`/api/tts?text=${encodeURIComponent(parts[i])}`)
    let failed = false
    const fail = () => {
      if (failed) return
      failed = true
      clearInterval(timer)
      browser(i)
    }
    audio.onerror = fail
    audio.onended = () => {
      clearInterval(timer)
      onWord?.(offset + count)
      play(i + 1, offset + count)
    }
    audio.play().then(() => {
      clearInterval(timer)
      // the length of a streamed answer is not known up front, so the words follow the clock
      timer = setInterval(() => {
        if (audio) onWord?.(offset + Math.min(count - 1, Math.floor(audio.currentTime * WORDS_PER_SECOND)))
      }, 120)
    }).catch(fail)
  }

  play(0, 0)
  return {
    done,
    words,
    stop() {
      stopped = true
      if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
      window.speechSynthesis?.cancel()
      end()
    },
  }
}
