import { Fragment, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import OrbGL from './OrbGL'
import { Recognition, speak, stopSpeaking } from './voice'
import VoicePanel from './VoicePanel'
import BotPicker from './BotPicker'
import { createPortal } from 'react-dom'
import { PROJECT_PARTS, clearPart, goTo, placeName, showPart } from './tour'
import './tour.css'
import { beatAt, isRude, moodFor, useBot } from './botMoods'
import { getVoice, recognitionLang, useVoicePrefs } from './voicePrefs'

const OPENERS = [
  'Hi, I’m Yash’s assistant. Ask me anything about his work, or why you should hire him. Or say yes, and I’ll take you on a full tour of the website, from the very beginning.',
  'Hello. I can tell you about Yash’s projects, his skills, or why he’s worth hiring. Would you like a full tour of the website, or do you have a question?',
  'Hey there. Ask me anything about Yash, or say yes and I’ll walk you through the whole site, one part at a time.',
]
// What it says when you come back after muting it mid-sentence: three kinds of line (a moment away, a while, a long break), several of each, so it is never the same one twice in a row
const HOLD = [
  ['Okay, you’re back. Let me pick it up from there.', 'Right, back to it. Where was I?', 'And we’re back. Carrying on.', 'Got you. Picking up right where I stopped.'],
  ['Welcome back! I kept my place. Carrying on from where I stopped.', 'There you are! I saved our spot, so let’s keep going.', 'Hey, welcome back. I held my place, so here we go again.', 'Good, you’re back. I didn’t lose my thread. Let me continue.'],
  ['Whoa, that was a long break! No worries, I held my spot. Here’s where I left off.', 'Wow, you were gone a while! I waited right here. Let me pick the story back up.', 'Finally, you’re back! I thought you’d wandered off. Okay, from where I stopped.', 'Long time no see! Don’t worry, I kept our place the whole time. Here we go.'],
]
const HOLD_BOOK = {
  hi: [['ठीक है, आप वापस आ गए। चलिए, वहीं से आगे बढ़ते हैं।', 'अच्छा, तो आगे बढ़ते हैं। हम कहाँ थे?', 'और हम वापस आ गए। चलिए जारी रखते हैं।'], ['वेलकम बैक! मैंने अपनी जगह याद रखी है। जहाँ रुके थे, वहीं से जारी रखते हैं।', 'अरे, आप आ गए! मैंने हमारी जगह सँभालकर रखी थी, चलिए आगे बढ़ें।', 'वापसी मुबारक! मेरा सिरा नहीं छूटा। मैं आगे बताता हूँ।'], ['अरे, इतना लंबा ब्रेक! कोई बात नहीं, मैंने जगह सँभालकर रखी थी। चलिए, जहाँ छोड़ा था वहीं से शुरू करते हैं।', 'वाह, आप तो काफ़ी देर के लिए गायब हो गए! मैं यहीं इंतज़ार कर रहा था। चलिए, कहानी फिर शुरू करते हैं।', 'आख़िरकार आप आ गए! मुझे लगा आप कहीं निकल गए। अच्छा, जहाँ रुके थे वहीं से।']],
  mr: [['ठीक आहे, तुम्ही परत आलात. चला, तिथूनच पुढे सुरू करूया.', 'बरं, परत कामाला लागूया. आपण कुठे होतो?', 'आणि आपण परत आलो. चला पुढे जाऊया.'], ['पुन्हा स्वागत! मी माझी जागा लक्षात ठेवली आहे. जिथे थांबलो होतो तिथूनच पुढे जाऊया.', 'अरे, आलात का! मी आपली जागा राखून ठेवली होती, चला पुढे जाऊया.', 'छान, तुम्ही परत आलात. माझा धागा सुटलेला नाही. मी पुढे सांगतो.'], ['अरे, केवढा मोठा ब्रेक! काही हरकत नाही, मी जागा राखून ठेवली होती. चला, जिथे सोडलं होतं तिथून सुरू करूया.', 'वा, तुम्ही तर बराच वेळ गायब झालात! मी इथेच वाट पाहत होतो. चला, गोष्ट पुन्हा सुरू करूया.', 'शेवटी तुम्ही आलात! मला वाटलं तुम्ही कुठेतरी निघून गेलात. बरं, जिथे थांबलो होतो तिथूनच.']],
  es: [['Vale, ya has vuelto. Sigo desde ahí.', 'Bien, de vuelta al tema. ¿Dónde estaba?', 'Y ya estamos de vuelta. Continúo.'], ['¡Bienvenido de nuevo! Guardé mi lugar. Continúo donde lo dejé.', '¡Aquí estás! Guardé nuestro sitio, así que sigamos.', 'Hola otra vez. No perdí el hilo, así que continúo.'], ['¡Vaya, qué descanso tan largo! No pasa nada, guardé mi sitio. Sigamos donde lo dejé.', '¡Uf, desapareciste un buen rato! Te esperé aquí. Retomo la historia.', '¡Por fin vuelves! Pensé que te habías ido. Bueno, desde donde me quedé.']],
  fr: [['D’accord, vous revoilà. Je reprends à partir de là.', 'Bon, on s’y remet. J’en étais où ?', 'Et nous revoilà. Je continue.'], ['Bon retour ! J’ai gardé ma place. Je continue là où je m’étais arrêté.', 'Vous voilà ! J’ai gardé notre place, alors continuons.', 'Re-bonjour. Je n’ai pas perdu le fil, je poursuis.'], ['Oh, quelle longue pause ! Pas de souci, j’ai gardé ma place. Voilà où j’en étais.', 'Wow, vous avez disparu un bon moment ! Je vous ai attendu ici. Je reprends l’histoire.', 'Enfin de retour ! Je croyais que vous étiez parti. Bon, là où je m’étais arrêté.']],
  de: [['Okay, du bist zurück. Ich mache dort weiter.', 'Gut, weiter geht’s. Wo war ich?', 'Und wir sind wieder da. Ich fahre fort.'], ['Willkommen zurück! Ich habe meine Stelle behalten. Ich mache da weiter, wo ich aufgehört habe.', 'Da bist du ja! Ich habe unseren Platz gehalten, also weiter.', 'Hallo nochmal. Ich habe den Faden nicht verloren, ich mache weiter.'], ['Wow, das war eine lange Pause! Kein Problem, ich habe meinen Platz gehalten. Hier waren wir stehen geblieben.', 'Puh, du warst lange weg! Ich habe hier gewartet. Ich nehme die Geschichte wieder auf.', 'Endlich bist du zurück! Ich dachte schon, du bist weg. Also, dort wo ich aufgehört habe.']],
  pt: [['Certo, você voltou. Vou continuar de onde parei.', 'Bom, de volta ao assunto. Onde eu estava?', 'E voltamos. Continuando.'], ['Bem-vindo de volta! Guardei o meu lugar. Continuando de onde parei.', 'Aí está você! Guardei o nosso lugar, então vamos seguir.', 'Olá de novo. Não perdi o fio da meada, vou continuar.'], ['Uau, que pausa longa! Sem problema, guardei meu lugar. Aqui é onde eu tinha parado.', 'Nossa, você sumiu por um bom tempo! Esperei aqui. Retomo a história.', 'Finalmente você voltou! Achei que tinha ido embora. Bom, de onde eu parei.']],
  it: [['Va bene, sei tornato. Riprendo da lì.', 'Bene, si riparte. A che punto ero?', 'Ed eccoci di nuovo. Continuo.'], ['Bentornato! Ho tenuto il segno. Continuo da dove mi ero fermato.', 'Eccoti! Ho tenuto il nostro posto, quindi andiamo avanti.', 'Rieccoci. Non ho perso il filo, continuo.'], ['Wow, che lunga pausa! Nessun problema, ho tenuto il posto. Ecco dove ero rimasto.', 'Accidenti, sei sparito per un bel po’! Ti ho aspettato qui. Riprendo la storia.', 'Finalmente sei tornato! Pensavo te ne fossi andato. Va bene, da dove mi ero fermato.']],
  ja: [['はい、お帰りなさい。そこから続けますね。', 'では、続きにいきましょう。どこまで話しましたっけ？', 'はい、戻りましたね。続けます。'], ['お帰りなさい！ちゃんと場所を覚えていますよ。止まったところから続けます。', 'あ、戻ってきましたね！場所は取ってありますから、続けましょう。', 'おかえりなさい。話の流れは忘れていませんよ。続けますね。'], ['わあ、ずいぶん長い休憩でしたね！大丈夫、場所は取ってありますよ。さっきの続きからいきます。', 'ずいぶん席を外していましたね！ここでずっと待っていました。話の続きをしましょう。', 'やっと戻ってきましたね！どこかへ行ってしまったかと思いました。では、止まったところから。']],
}
const ACK_EN = 'Okay, I’ll speak English from now on. Go ahead.'

// Lines that are already written out for the common languages, so the call starts speaking in your language at once, with no waiting.
// Any other language is translated by the assistant's model the first time (and remembered); if that fails, English is used.
const BOOK = {
  hi: ['नमस्ते, मैं यश का असिस्टेंट हूँ। उनके प्रोजेक्ट्स, उनकी स्किल्स, या उन्हें क्यों हायर करना चाहिए, इसके बारे में मुझसे कुछ भी पूछिए।', 'ठीक है, अब मैं हिन्दी में बात करूँगा। बताइए, क्या जानना है?'],
  mr: ['नमस्कार, मी यशचा असिस्टंट आहे. त्याचे प्रोजेक्ट्स, स्किल्स किंवा त्याला का निवडावं, याबद्दल मला काहीही विचारा.', 'ठीक आहे, आता मी मराठीत बोलेन. विचारा, काय जाणून घ्यायचं आहे?'],
  es: ['Hola, soy el asistente de Yash. Pregúntame lo que quieras sobre su trabajo o por qué deberías contratarlo.', 'Perfecto, a partir de ahora hablo en español. Dime, ¿qué quieres saber?'],
  fr: ['Bonjour, je suis l’assistant de Yash. Posez-moi vos questions sur son travail, ou sur les raisons de l’embaucher.', 'D’accord, je parle désormais en français. Que voulez-vous savoir ?'],
  de: ['Hallo, ich bin Yashs Assistent. Fragen Sie mich alles über seine Arbeit oder warum Sie ihn einstellen sollten.', 'Gut, ich spreche ab jetzt Deutsch. Was möchten Sie wissen?'],
  pt: ['Olá, sou o assistente do Yash. Pergunte o que quiser sobre o trabalho dele ou por que contratá-lo.', 'Certo, agora falo em português. O que você quer saber?'],
  it: ['Ciao, sono l’assistente di Yash. Chiedimi pure del suo lavoro o del perché assumerlo.', 'Va bene, da ora parlo in italiano. Cosa vuoi sapere?'],
  ja: ['こんにちは、ヤシュのアシスタントです。彼の仕事や、採用すべき理由など、何でも聞いてください。', 'わかりました。これから日本語で話します。何を知りたいですか？'],
}

// the bot is its own chunk (the rig file is large): it is fetched when a call starts, and the plain orb is shown until it is ready
const RiveBot = lazy(() => import('./RiveBot.jsx'))

const STATUS = {
  starting: ['Connecting', 'One moment'],
  listening: ['I’m listening', 'Ask about his projects, skills, or why to hire him'],
  thinking: ['Thinking', 'Looking through what Yash has built'],
  speaking: ['Speaking', 'Tap the orb to interrupt'],
  muted: ['Mic is muted', 'Unmute to keep talking'],
  held: ['On hold', 'Unmute and I’ll carry on'],
  blocked: ['Mic is blocked', 'Allow microphone access in your browser, then tap the orb'],
}
const MOOD = { starting: 'speaking', listening: 'listening', thinking: 'thinking', speaking: 'speaking', muted: 'idle', blocked: 'idle' }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const base = (lang) => lang.split('-')[0]

// how much of what was heard is a piece of what was just said (by three-letter pieces, so it works in any script): high = the speaker leaking into the mic
const echoOf = (heard, said) => {
  const h = norm(heard).replace(/ /g, '')
  const s = norm(said).replace(/ /g, '')
  if (h.length < 6 || !s) return 0
  let hit = 0
  const n = h.length - 2
  for (let i = 0; i < n; i++) if (s.includes(h.slice(i, i + 3))) hit++
  return hit / n
}

// translate lines into a language with the assistant's own model; remembered in this browser
const memo = new Map()
async function translate(lines, language, key, gender = '') {
  const id = `${key}|${gender}|${lines.join('¦')}`
  if (memo.has(id)) return memo.get(id)
  try {
    const saved = JSON.parse(localStorage.getItem(`hike.t.${id}`) || 'null')
    if (saved) { memo.set(id, saved); return saved }
  } catch { /* no storage */ }
  const fetchOne = async (text) => {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ greet: true, text, language, gender }),
      signal: AbortSignal.timeout(12000),
    })
    return String((await response.json()).answer || '')
  }
  const keep = (out) => {
    memo.set(id, out)
    try { localStorage.setItem(`hike.t.${id}`, JSON.stringify(out)) } catch { /* full */ }
    return out
  }
  try {
    const out = (await fetchOne(lines.join('\n'))).split('\n').map((x) => x.trim()).filter(Boolean)
    if (out.length === lines.length && out.every((x, i) => x !== lines[i])) return keep(out)
  } catch { /* try line by line */ }
  // the lines came back merged, or one failed: translate them one at a time
  const each = await Promise.all(lines.map((x) => fetchOne(x).then((t) => t.replace(/\s*\n+\s*/g, ' ').trim()).catch(() => '')))
  if (each.every((x, i) => x && x !== lines[i])) return keep(each)
  return each.map((x, i) => x || lines[i])
}

// the captions: one sentence at a time, each word coming into focus as it is said; when a sentence is done it lifts away and the next one rises in.
// Nothing is ever cut off, and a long answer cannot overflow the screen.
const ends = (w) => /[.!?…。！？।]["'”’)\]]*$/.test(w)
function chunks(words) {
  // sentences first; a long one is cut into even parts (never a long line and then one or two stray words)
  const sentences = []
  let from = 0
  words.forEach((w, i) => { if (ends(w) || i === words.length - 1) { sentences.push([from, i + 1]); from = i + 1 } })
  const out = []
  for (const [a, b] of sentences) {
    const parts = Math.ceil((b - a) / 17)
    const size = Math.ceil((b - a) / parts)
    for (let k = a; k < b; k += size) out.push({ start: k, end: Math.min(b, k + size) })
  }
  // a line of one or two words joins the line before it, so a finished line never lifts away for the sake of a word or two
  const merged = []
  for (const c of out) {
    const prev = merged[merged.length - 1]
    if (prev && c.end - c.start <= 2 && prev.end - prev.start + (c.end - c.start) <= 19) prev.end = c.end
    else merged.push({ ...c })
  }
  return merged
}
function Caption({ words, at }) {
  const parts = useMemo(() => chunks(words), [words])
  let idx = parts.findIndex((p) => at < p.end)
  if (idx < 0) idx = parts.length - 1
  const last = useRef({ idx, text: '' })
  const [prev, setPrev] = useState(null)
  const part = parts[idx] || { start: 0, end: 0 }
  const line = useRef(null)
  const pill = useRef(null)
  const marks = useRef([])
  // one highlight that glides from word to word (it is moved, never redrawn), sized to the word with room around it
  useLayoutEffect(() => {
    const el = marks.current[at - part.start]
    const p = pill.current
    if (!el || !p) return
    // measure the letters themselves (the font's own box), not the tall line, so the same room sits above, below, left and right of the word.
    // Sideways it uses the word's layout box, which the little sideways shifts of its neighbours do not change.
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    const host = el.offsetParent.getBoundingClientRect()
    const padX = 8
    const padY = 5
    p.style.width = `${Math.round(el.offsetWidth + padX * 2)}px`
    p.style.height = `${Math.round(r.height + padY * 2)}px`
    p.style.transform = `translate(${Math.round(el.offsetLeft - padX)}px, ${Math.round(r.top - host.top - padY)}px)`
    p.style.opacity = '1'
  }, [at, idx, part.start])
  useEffect(() => {
    if (idx > last.current.idx) {
      // only a sentence that was really finished lifts away: the line never goes back or shows the same words twice
      const old = parts[last.current.idx]
      if (old) setPrev({ text: words.slice(old.start, old.end).join(' '), id: Date.now() })
    }
    last.current.idx = idx
  }, [idx, parts, words])
  return (
    <div className="cap-grid">
      {prev && <p key={`p${prev.id}`} className="cap out" aria-hidden="true" onAnimationEnd={() => setPrev(null)}>{prev.text}</p>}
      <p key={`c${idx}`} className="cap in" ref={line}>
        <i className="cap-pill" ref={pill} aria-hidden="true" />
        {words.slice(part.start, part.end).map((w, k) => {
          const i = part.start + k
          return <Fragment key={i}><span ref={(el) => { marks.current[k] = el }} className={i < at ? 'said' : i === at ? 'now' : 'next'}>{w}</span>{' '}</Fragment>
        })}
      </p>
    </div>
  )
}

// The hands-free caption: one line of words that flows in from the right and slides left as each word is said, with the current word held
// near the left third and the edges melting away. It never grows or wraps, so the box keeps one size and nothing can overflow it.
function TourCaption({ words, at }) {
  const win = useRef(null)
  const track = useRef(null)
  const marks = useRef([])
  useLayoutEffect(() => {
    const el = marks.current[at]
    const t = track.current
    const w = win.current
    if (!el || !t || !w) return
    t.style.transform = `translateX(${Math.round(w.clientWidth * 0.3 - (el.offsetLeft + el.offsetWidth / 2))}px)`
  }, [at, words])
  return (
    <div className="tour-tick" ref={win} aria-live="off">
      <p className="tour-track" ref={track}>
        {words.map((w, i) => <span key={i} ref={(el) => { marks.current[i] = el }} className={i < at ? 'said' : i === at ? 'now' : 'next'}>{w}</span>)}
      </p>
    </div>
  )
}

// A hands-free conversation, like a call: you talk, when you pause it answers aloud (with the words lighting up as they are said), then it listens again.
// `ask(question)` gets the answer; the conversation is kept in the chat when the call ends.
export default function AssistantLive({ ask, onEnd, onMood, onTour }) {
  const [state, setState] = useState('starting')
  const [heard, setHeard] = useState('')
  const [reading, setReading] = useState(null) // { words, at }
  const [muted, setMuted] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [picking, setPicking] = useState(false)
  const [heldAt, setHeldAt] = useState(0) // when the mic was muted while it was talking: its voice is on hold from then
  const [chime, setChime] = useState(null) // the little line it says when you come back, with the face that goes with it
  const [dressing, setDressing] = useState(false)
  const [topic, setTopic] = useState(null) // { q, a }: what is being talked about, so the bot's face fits it
  const [cue, setCue] = useState(null)
  const [botOn, setBotOn] = useState(false)
  const [botFailed, setBotFailed] = useState(false)
  const bot = useBot()
  const prefs = useVoicePrefs()
  const live = useRef({ alive: true, muted: false, state: 'starting', recognition: null, silence: 0, said: null, text: '', lastSaid: '', flow: 0, quiet: 0 })
  const [words, setWords] = useState(null) // the status lines, in the chosen language

  const go = (next) => {
    live.current.state = next
    setState(next)
  }
  useEffect(() => { onMood?.(MOOD[state]) }, [state, onMood])

  // the screen's own words (Listening, Thinking...) in the language you chose
  useEffect(() => {
    if (base(prefs.lang) === 'en') { setWords(null); return undefined }
    let gone = false
    const lines = Object.values(STATUS).flat()
    translate(lines, prefs.language.name, `status.${prefs.lang}`, prefs.voice?.gender).then((out) => { if (!gone) setWords(out.length === lines.length ? out : null) })
    return () => { gone = true }
  }, [prefs.lang, prefs.language.name, prefs.voice?.gender])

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

  // Everything the call does is a "flow" (open, answer, switch language). Starting one cancels the one before it, so nothing ever talks over anything else.
  const begin = useCallback(() => {
    const l = live.current
    const id = ++l.flow
    stopListening()
    l.said?.stop()
    l.chime?.stop()
    l.held = 0
    setHeldAt(0)
    setChime(null)
    stopSpeaking()
    setReading(null)
    return id
  }, [stopListening])
  const current = (id) => live.current.alive && live.current.flow === id

  const say = useCallback(async (text, id) => {
    const l = live.current
    go('speaking')
    l.lastSaid = text
    // the caption appears when the voice actually begins, and the highlighted word follows it
    const spoken = speak(text, {
      onStart: () => current(id) && setReading({ words: spoken.words, at: 0 }),
      onWord: (at) => current(id) && setReading({ words: spoken.words, at }),
    })
    l.said = spoken
    await spoken.done
    if (l.said === spoken) l.said = null
    // the room still rings for a moment after the voice stops: whatever the mic hears now is not you
    l.quiet = performance.now() + 1100
    if (current(id)) setReading(null)
  }, [])

  const listenRef = useRef(null)

  // a line of the call in the chosen language: from the written-out lines when there is one, else translated (and remembered), else English
  const line = useCallback(async (kind) => {
    const { lang, language, voice } = getVoice()
    const b = base(lang)
    const sex = voice?.gender
    if (b === 'en') return kind === 0 ? OPENERS[Math.floor(Math.random() * OPENERS.length)] : ACK_EN
    // Hindi marks the speaker's gender in the verb: a female voice says "karungi", a male one "karunga"
    if (BOOK[b]) return b === 'hi' && sex === 'female' ? BOOK[b][kind].replace('करूँगा', 'करूँगी') : BOOK[b][kind]
    const english = kind === 0 ? OPENERS[0] : ACK_EN
    return (await translate([english], language.name, `line${kind}.${lang}`, sex))[0]
  }, [])

  // open the call, or confirm a change of language, in the language that is chosen right now
  const intro = useCallback(async (kind) => {
    const l = live.current
    const id = begin()
    go('starting')
    const text = await line(kind)
    if (!current(id)) return
    offered.current = kind === 0 && OPENERS.includes(text)
    await say(text, id)
    await pause(700)
    if (current(id) && l.state === 'speaking') listenRef.current()
  }, [begin, line, say])

  // a question was finished: get the answer, say it, then listen again
  const offered = useRef(false) // the greeting just offered a full tour
  const submit = useCallback(async (original) => {
    const l = live.current
    // a plain "yes" to the offered tour starts the tour
    const question = offered.current && /^\s*(yes|yeah|yep|yup|sure|ok|okay|please|go ahead|do it|let'?s go|start|haan|ha|ji)\b/i.test(original) ? 'Give me the full tour of the website from the very beginning.' : original
    offered.current = false
    const id = begin()
    go('thinking')
    setTopic({ q: question, a: '' })
    let answer = '', aiMood = null, aiBeats = [], aiStops = []
    try {
      const got = await ask(question)
      answer = typeof got === 'string' ? got : String(got?.answer || '')
      aiMood = typeof got === 'string' ? null : got?.mood || null
      aiBeats = typeof got === 'string' ? [] : got?.beats || []
      aiStops = typeof got === 'string' ? [] : got?.stops || []
    } catch { answer = '' }
    if (!current(id)) return
    setTopic({ q: question, a: answer, ai: aiMood, beats: aiBeats, stops: aiStops })
    await say(answer || 'Sorry, I could not answer that just now. Try asking again.', id)
    await pause(700)
    if (current(id) && l.state === 'speaking') listenRef.current()
  }, [ask, say, begin])

  const listen = useCallback(() => {
    const l = live.current
    if (!l.alive) return
    if (l.muted) return go('muted')
    stopListening()
    l.text = ''
    setHeard('')
    go('listening')
    const recognition = new Recognition()
    recognition.lang = recognitionLang(getVoice().lang)
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.onresult = (e) => {
      // right after it has spoken, and anything that is just a piece of what it said, is the speaker leaking into the mic, not you
      if (performance.now() < l.quiet) return
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      // only the first few seconds after it spoke can be its own voice coming back; later, repeating its words is you
      if (performance.now() < l.quiet + 5000 && echoOf(text, l.lastSaid) > 0.6) return
      l.text = text.trim()
      setHeard(l.text)
      // you have finished when there has been real silence; a little longer if you have only said a few words
      clearTimeout(l.silence)
      if (l.text) l.silence = setTimeout(() => l.alive && l.state === 'listening' && submit(l.text), l.text.split(/\s+/).length < 3 ? 2200 : 1400)
    }
    recognition.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { stopListening(); go('blocked') }
      // a language the browser cannot recognise as typed ("mr-IN"): try it without the region
      else if (e.error === 'language-not-supported' && recognition.lang.includes('-')) recognition.lang = recognition.lang.split('-')[0]
    }
    // the browser ends a session on its own after a while (or when it hears nothing): quietly start another, and if that fails start a fresh one
    recognition.onend = () => {
      if (!l.alive || l.state !== 'listening' || l.recognition !== recognition) return
      try { recognition.start() } catch { setTimeout(() => { if (l.alive && l.state === 'listening' && l.recognition === recognition) listenRef.current() }, 300) }
    }
    l.recognition = recognition
    try { recognition.start() } catch { go('blocked') }
  }, [stopListening, submit])
  listenRef.current = listen

  // the call
  useEffect(() => {
    const l = live.current
    l.alive = true
    intro(0)
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => {
      l.alive = false
      l.flow++
      clearInterval(tick)
      stopListening()
      l.said?.stop()
      stopSpeaking()
    }
  }, [intro, stopListening])

  const tap = () => {
    const l = live.current
    if (l.state === 'speaking') { begin(); listen() }
    else if (l.state === 'blocked') listen()
  }

  // The words it says when you come back after muting it mid-sentence: short for a moment away, warmer for a longer one. Ready (and translated) before you unmute.
  const prepareHold = () => {
    const l = live.current
    const { lang, language, voice } = getVoice()
    const b = base(lang)
    if (b === 'en') { l.holdLines = Promise.resolve(HOLD); return }
    if (HOLD_BOOK[b]) { l.holdLines = Promise.resolve(HOLD_BOOK[b]); return }
    const flat = HOLD.flat()
    l.holdLines = translate(flat, language.name, `hold2.${lang}`, voice?.gender).then((out) => {
      let i = 0
      return HOLD.map((tier) => tier.map(() => out[i++]))
    })
  }
  // ready (and translated) as soon as the language is known, so it is never waiting on a slow translation at the moment you unmute
  useEffect(() => { prepareHold() }, [prefs.lang, prefs.voice?.gender]) // eslint-disable-line react-hooks/exhaustive-deps
  const resumeHeld = async () => {
    const l = live.current
    const gap = (Date.now() - l.held) / 1000
    const kept = l.said
    l.held = 0
    setHeldAt(0)
    if (!kept) return
    const kind = gap < 6 ? 0 : gap < 20 ? 1 : 2
    setChime({ face: kind === 2 ? 'surprised' : 'happy', cue: kind ? 'bounce' : 'nod', id: Date.now() })
    if (!l.holdLines) prepareHold()
    let tier = HOLD[kind]
    try { tier = (await l.holdLines)?.[kind] || tier } catch { /* English */ }
    // a different line from last time, and a different wait before it: quicker for a short break, a beat of "oh, you're back" after a long one
    l.holdLast = l.holdLast || []
    let pick = Math.floor(Math.random() * tier.length)
    if (tier.length > 1 && pick === l.holdLast[kind]) pick = (pick + 1 + Math.floor(Math.random() * (tier.length - 1))) % tier.length
    l.holdLast[kind] = pick
    const text = tier[pick] || HOLD[kind][0]
    await pause([150, 450, 800][kind] + Math.random() * [350, 600, 900][kind])
    // it may have been muted again, interrupted or hung up while the line was being made ready
    if (!l.alive || l.said !== kept || l.held || l.muted) { setChime(null); return }
    const line = speak(text, { keep: true })
    l.chime = line
    await line.done
    if (l.chime === line) l.chime = null
    setChime(null)
    if (l.alive && l.said === kept && !l.muted && !l.held) kept.resume()
  }
  const mute = () => {
    const l = live.current
    l.muted = !l.muted
    setMuted(l.muted)
    if (l.muted) {
      stopListening()
      l.chime?.stop()
      if (l.state === 'listening') go('muted')
      // muted while it is talking: it stops right there and holds, until you unmute
      else if (l.state === 'speaking' && l.said) { l.said.pause(); if (!l.held) { l.held = Date.now(); setHeldAt(l.held); prepareHold() } }
    } else if (l.held) resumeHeld()
    else if (l.state === 'muted') listen()
  }

  // hanging up: silence the voice and the microphone at once, then leave
  const hangUp = () => {
    const l = live.current
    l.alive = false
    l.flow++
    stopListening()
    l.said?.stop()
    stopSpeaking()
    onEnd()
  }

  // a new language or voice: it says so, in that language, once you have finished choosing (when the picker closes), and carries on listening in it
  const changed = () => { if (live.current.alive) live.current.changedWhilePicking = true }
  const toggle = (on) => {
    setPicking(on)
    const l = live.current
    // while you choose, the mic rests and nothing is being said over you
    if (on) { begin(); if (l.state === 'listening' || l.state === 'speaking' || l.state === 'starting') go('muted') }
    else if (l.changedWhilePicking) { l.changedWhilePicking = false; intro(1) }
    else if (!l.muted && l.state === 'muted') listenRef.current()
  }

  // which of the bot's 53 moods fits right now
  const mood = topic ? { ...moodFor(topic.q, topic.a), ...(topic.ai || {}) } : null // the model's own choice for its answer wins over the keyword guess
  // the model marks which face goes with which sentence; follow the words as they are said
  // how far through the answer the voice is; when the voice stops it stays where it ended (it must not jump back to the first face before the call listens again)
  const farthest = useRef(0)
  if (state !== 'speaking') farthest.current = 0
  else if (reading?.words?.length) farthest.current = Math.max(farthest.current, (reading.at ?? 0) / reading.words.length)
  const fraction = farthest.current
  // a rude visitor never gets a smile, even if the model slipped: the alert (!) first, then a sad face; the model's calmer faces (sad, angry, drowsy, curious) are kept
  const beats = useMemo(() => {
    const list = Array.isArray(topic?.beats) ? topic.beats : []
    if (!topic || !isRude(topic.q)) return list
    const kind = new Set(['happy', 'excited', 'laughing', 'playful', 'celebrate', 'proud', 'approving', 'humming'])
    const fixed = list.map((b) => (kind.has(b.speak) ? { ...b, speak: 'sad', cue: undefined } : b))
    if (!fixed.length) return [{ at: 0, speak: 'alerting', cue: 'blink' }, { at: 0.2, speak: 'sad' }]
    return fixed[0].speak === 'alerting' ? fixed : [{ at: 0, speak: 'alerting', cue: 'blink' }, ...fixed.map((b) => ({ ...b, at: Math.max(b.at, 0.12) }))]
  }, [topic])
  const beat = state === 'speaking' ? beatAt(beats, fraction) : -1
  const botState = state === 'starting' ? 'waking'
    : state === 'listening' ? (heard ? 'listening' : 'curious')
    : state === 'thinking' ? (mood?.think || 'thinking')
    : state === 'speaking' && heldAt ? ((Date.now() - heldAt) / 1000 < 10 ? 'waiting' : (Date.now() - heldAt) / 1000 < 30 ? 'bored' : 'sleeping')
    : state === 'speaking' && chime ? chime.face
    : state === 'speaking' ? (beat >= 0 ? beats[beat].speak : reading || topic?.a ? (mood?.speak || 'happy') : 'happy')
    : state === 'muted' ? 'drowsy'
    : state === 'blocked' ? 'blocked' : 'idle'
  // a new beat: its own little action (a nod, a bounce) as the face changes
  const lastBeat = useRef(-1)
  useEffect(() => {
    if (state !== 'speaking') { lastBeat.current = -1; return }
    if (beat < 0 || beat === lastBeat.current) return
    const first = lastBeat.current < 0
    lastBeat.current = beat
    const cue = beats[beat].cue
    if (cue && !first) setCue({ name: cue, id: Date.now() })
  }, [beat, state, beats])
  useEffect(() => { if (chime) setCue({ name: chime.cue, id: chime.id }) }, [chime])
  const botKey = useRef('')
  useEffect(() => {
    // one-off actions at the moments that deserve them
    const key = `${state}|${topic?.q || ''}`
    if (botKey.current === key) return
    botKey.current = key
    if (state === 'speaking') setCue({ name: topic ? (mood?.cue || 'nod') : 'bounce', id: Date.now() })
    else if (state === 'listening') setCue({ name: 'blink', id: Date.now() })
    else if (state === 'thinking') setCue({ name: 'look_up', id: Date.now() })
  }, [state, topic])

  const keys = Object.keys(STATUS)
  const shown = state === 'speaking' && heldAt ? 'held' : state
  const at = keys.indexOf(shown)
  // ── the guided tour ──
  // An answer that talks about parts of the website carries `stops` (how far through the answer each one begins). While it is spoken the page scrolls to each place as its
  // sentence starts, the chat steps aside so the website can be seen, and the bot floats over the page with the words in a frosted bubble beside it.
  const [touring, setTouring] = useState(false)
  const [stopAt, setStopAt] = useState(-1) // which stop the bot is at
  const tourRef = useRef({ key: '', done: 0, hand: 0, off: false, manual: false })
  const stops = topic?.stops
  useEffect(() => {
    const t = tourRef.current
    const key = topic ? `${topic.q}|${topic.a.length}` : ''
    if (key !== t.key) { t.key = key; t.done = 0; t.off = false; setStopAt(-1) }
    if (!topic) return
    if (!stops?.length) { if (topic.a && !t.manual) setTouring(false); return }
    if (state !== 'speaking' || !topic.a) return
    if (t.off && !t.manual) return
    setTouring(true)
    // every stop the voice has reached: scroll there (unless the visitor has taken the page into their own hands a moment ago)
    while (t.done < stops.length && stops[t.done].at <= fraction + 0.001) {
      const stop = stops[t.done]
      if (Date.now() - t.hand > 9000) goTo(stop.to)
      setStopAt(t.done)
      t.done++
    }
  }, [topic, stops, state, fraction])
  // inside a project stop, light its parts one by one across the words of that stop
  useEffect(() => {
    if (!touring || stopAt < 0 || !stops?.[stopAt]) { clearPart(); return }
    const from = stops[stopAt].at
    const to = stops[stopAt + 1]?.at ?? 1
    const span = Math.max(0.0001, to - from)
    const n = Math.min(PROJECT_PARTS - 1, Math.max(0, Math.floor(((fraction - from) / span) * PROJECT_PARTS)))
    showPart(stops[stopAt].to, n)
  }, [touring, stopAt, stops, fraction])
  useEffect(() => { if (!touring) clearPart() }, [touring])
  // the visitor scrolling or pressing keys themselves is not fought: the tour keeps talking and floating, but stops moving the page for a while
  useEffect(() => {
    if (!touring) return undefined
    const hand = () => { tourRef.current.hand = Date.now() }
    const listeners = ['wheel', 'touchmove', 'keydown']
    listeners.forEach((e) => window.addEventListener(e, hand, { passive: true }))
    return () => listeners.forEach((e) => window.removeEventListener(e, hand))
  }, [touring])
  useEffect(() => { onTour?.(touring) }, [touring, onTour])
  useEffect(() => () => onTour?.(false), [onTour])
  const place = stopAt >= 0 && stops ? stops[stopAt]?.to : null
  // the bot flies from side to side so it never sits on what it is showing (x, y as shares of the screen)
  const SPOTS = [[0.82, 0.66], [0.17, 0.66], [0.8, 0.36], [0.5, 0.74], [0.2, 0.34]]
  const spot = SPOTS[Math.max(0, stopAt) % SPOTS.length]
  const side = spot[0] < 0.35 ? 'l' : spot[0] > 0.65 ? 'r' : 'm'
  const host = typeof document !== 'undefined' ? document.getElementById('hike') : null

  const [title, hint] = words ? [words[at * 2], words[at * 2 + 1]] : STATUS[shown]

  return (
    <div className="as-live" data-state={state}>
      <p className="as-live-top">
        <span className="as-eq as-eq-live" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        <span className="as-live-clock">{clock(seconds)}</span>
        <span className="as-live-tools">
            <button type="button" className="as-live-lang" onClick={() => toggle(!picking)} aria-expanded={picking} aria-label={`Language and voice: ${prefs.language.native}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" /></svg>
            <span>{prefs.language.native}</span>
            </button>
            <button type="button" className="as-live-lang as-live-botbtn" onClick={() => setDressing((d) => !d)} aria-expanded={dressing} aria-label="Choose the bot's shape and colour">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="6" width="14" height="12" rx="4" /><path d="M9.5 11v1.5M14.5 11v1.5" /></svg>
            <span>Bot</span>
            </button>
          </span>
      </p>
      {dressing && <BotPicker onClose={() => setDressing(false)} />}
      {picking && <VoicePanel onClose={() => toggle(false)} onChange={changed} />}
      <div className="as-live-stage">
        <button type="button" className="as-live-orb" onClick={tap} aria-label={state === 'speaking' ? 'Interrupt and talk' : 'Orb'}>
          {botFailed && <OrbGL mood={MOOD[state]} className="as-gl-live" />}
          {!botFailed && <span className={`as-rive-wait${botOn ? ' gone' : ''}`} aria-hidden="true" />}
          {!botFailed && !touring && (
            <Suspense fallback={null}>
              <RiveBot state={botState} body={bot.body} color={bot.color} cue={cue} className="as-rive-live" onReady={() => setBotOn(true)} onFail={() => setBotFailed(true)} />
            </Suspense>
          )}
        </button>
        <h2 key={state} aria-live="polite">{title}</h2>
        <p className="as-live-hint">{hint}</p>
        <div className="as-live-cap">
          {heard && state !== 'speaking' && <p className="heard">&ldquo;{heard}&rdquo;</p>}
          {state === 'speaking' && reading?.words?.length > 0 && <Caption words={reading.words} at={reading.at ?? 0} />}
        </div>
      </div>
      <div className="as-live-bar">
        <button type="button" className="as-live-dock" onClick={() => { tourRef.current.manual = true; tourRef.current.off = false; setTouring(true) }} aria-label="Hands-free view: shrink the call so the website stays in view" title="Hands-free view">
          <svg className="hs" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5" /><rect x="6" y="13" width="12" height="4" rx="1.2" fill="currentColor" stroke="none" /></svg>
          <b>Hands-free</b>
        </button>
        <button type="button" className={`as-live-mute${muted ? ' on' : ''}`} onClick={mute} aria-pressed={muted} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /><path className="slash" d="M4 4l16 16" /></svg>
          <span>{muted ? 'Unmute' : 'Mute'}</span>
        </button>
        <button type="button" className="as-live-end" onClick={hangUp}>
          <svg className="hang" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
          <span>End call</span>
        </button>
      </div>
      {touring && host && createPortal(
        <div className="tour" role="region" aria-label="Guided tour">
          <div className="tour-dock">
            <button type="button" className="tour-face" onClick={tap} aria-label={state === 'speaking' ? 'Interrupt and talk' : 'The bot'}>
              {botFailed
                ? <OrbGL mood={MOOD[state]} className="as-gl-live" />
                : <Suspense fallback={null}><RiveBot state={botState} body={bot.body} color={bot.color} cue={cue} className="as-rive-live" onFail={() => setBotFailed(true)} /></Suspense>}
            </button>
            <div className="tour-say">
              {place && <p className="tour-where">{placeName[place]}</p>}
              {state === 'speaking' && reading?.words?.length > 0
                ? <TourCaption words={reading.words} at={reading.at ?? 0} />
                : <p className="tour-hint">{heard && state === 'listening' ? `\u201c${heard}\u201d` : hint}</p>}
            </div>
            <button type="button" className="tour-chat" onClick={() => { tourRef.current.off = true; tourRef.current.manual = false; setTouring(false) }} aria-label="Back to the chat" title="Back to the chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z" /></svg>
              <b>Chat</b>
            </button>
            <div className="tour-ctl">
              <button type="button" className={`tour-mute${muted ? ' on' : ''}`} onClick={mute} aria-pressed={muted} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />{muted && <path d="M4 4l16 16" />}</svg>
              </button>
              <button type="button" className="tour-end" onClick={hangUp} aria-label="End call">
                <svg className="hang" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
              </button>
            </div>
          </div>
        </div>,
        host,
      )}
    </div>
  )
}
