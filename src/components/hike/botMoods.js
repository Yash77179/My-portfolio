import { useSyncExternalStore } from 'react'

// The Live call's face: the "Grok Bot" Rive rig. It has 53 moods ("states"), 25 shapes, 12 colours and a few one-shot actions.
// This file is the small vocabulary around it: names, your choice of shape and colour, and which mood fits what is happening.

export const STATES = [
  'idle', 'listening', 'thinking', 'streaming', 'searching', 'reading', 'working', 'coding', 'running', 'computing', 'controlling', 'waiting', 'blocked', 'finished', 'failed', 'sleeping', 'waking',
  'happy', 'excited', 'laughing', 'proud', 'curious', 'playful', 'shy', 'surprised', 'suspicious', 'angry', 'confused', 'sad', 'drowsy', 'bored', 'scared', 'celebrate', 'approving',
  'orbit', 'radar', 'progress', 'spawning', 'loading', 'dictating', 'sending', 'receiving', 'uploading', 'writing', 'alerting', 'bouncing', 'powering-down',
  'humming', 'notifying', 'dragging', 'logo', 'showcase', 'turntable',
]
export const stateIndex = (name) => Math.max(0, STATES.indexOf(name))

export const BODIES = 25
export const COLOURS = [
  ['White', '#ffffff'], ['Brown', '#8a6a45'], ['Red', '#ef4444'], ['Orange', '#f97316'], ['Amber', '#f5a623'], ['Green', '#22c55e'],
  ['Teal', '#2fb5a6'], ['Blue', '#3b82f6'], ['Purple', '#8b5cf6'], ['Pink', '#ec4899'], ['Grey', '#8b8b8b'], ['Black', '#111111'],
]

// ── your bot (shape and colour), remembered ──
const KEY = 'hike.bot.v1'
const clamp = (n, max, fallback) => (Number.isInteger(n) && n >= 0 && n < max ? n : fallback)
const load = () => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { body: clamp(p.body, BODIES, 2), color: clamp(p.color, COLOURS.length, 11) }
  } catch { return { body: 2, color: 11 } }
}
let prefs = load()
const listeners = new Set()
export const setBot = (patch) => {
  prefs = { ...prefs, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
export const useBot = () => useSyncExternalStore(subscribe, () => prefs, () => prefs)

// ── what mood fits what is being talked about ──
// `think` is the face while the answer is being worked out, `speak` the face while it is read out, `cue` a one-off action when it starts.
const TOPICS = [
  [/\b(hire|hiring|recruit|worth|strength|why (him|yash)|good|best)\b/i, { think: 'thinking', speak: 'proud', cue: 'nod' }],
  [/\b(project|built|build|exanor|careerbridge|recipe|deadlock|portfolio|made|work)\b/i, { think: 'working', speak: 'excited', cue: 'bounce' }],
  [/\b(skill|stack|tech|react|node|python|flutter|django|java|code|coding|language|tool)\b/i, { think: 'computing', speak: 'approving', cue: 'nod' }],
  [/\b(education|college|lpu|cgpa|degree|study|studies|certificate|course|school)\b/i, { think: 'reading', speak: 'curious' }],
  [/\b(contact|email|mail|reach|resume|cv|linkedin|github|phone|number)\b/i, { think: 'writing', speak: 'sending', cue: 'nod' }],
  [/\b(available|availability|intern|internship|job|join|notice|salary|full.?time)\b/i, { think: 'searching', speak: 'approving', cue: 'nod' }],
  [/\b(joke|funny|lol|haha|roast|fun)\b/i, { think: 'curious', speak: 'laughing', cue: 'bounce' }],
  [/\b(hi|hello|hey|namaste|yo|sup|thanks|thank)\b/i, { think: 'curious', speak: 'happy', cue: 'bounce' }],
]
// swearing and insults (English and a few common Hindi/Marathi ones): the bot reacts at once, before the model has even answered
// strong words are matched anywhere in a word (so "fuckin", "fuckkk", "motherfucker" all count); mild ones only as whole words
const STRONG = /(f+u+c+k|f+u+k|f+c+k|sh[i1]+t|b[i1]tch|bastard|a+ss?h[o0]le|dick(?!ins)|cunt|whore|slut|retard|pussy|n[i1]gg|motherf|madarchod|maderchod|behenchod|bhenchod|bhosd|bhosad|chutiy|chutia|gaandu|gandu|gaand|randi|harami|haramkhor|kamina|kutta|kutte|lund|laude|lauda|loda|jhaant|bokachoda|chod\b)/i
const MILD = /\b(stupid|idiot|moron|dumb|dumbass|useless|worthless|pathetic|garbage|trash|loser|jerk|ugly|screw you|shut up|shut ur|stfu|wtf|piss off|go to hell|kill yourself|kys|hate you|bc|mc|bkl|saala|saale|bewakoof|pagal|ullu|nalayak|bekar)\b/i
// letters spread out to dodge a filter ("f u c k", "f.u.c.k") are put back together first
const squash = (q) => q.replace(/\b(?:[a-z][\s.*_-]){2,}[a-z]\b/gi, (m) => m.replace(/[\s.*_-]/g, ''))
// other languages and scripts (Marathi, Hindi, Bengali, Tamil, Spanish, French, German, Italian, Portuguese, Turkish, Russian, Arabic, Chinese, Japanese, Korean...): matched anywhere in the text, native script or typed in English letters
const WORLD = /(भडव|भड़व|आईघाल|आयचा|झवाड|झवल|झवा|चुत्या|चुतिया|चूतिया|चूत|मादरचोद|मादर्चोद|बहनचोद|भेनचोद|भोसड|भोसडी|गांडू|गांड|हरामी|हरामखोर|कमीना|कमीने|कुत्ता|कुत्ते|कुत्री|रांड|रंडी|लवडा|लौडा|साला|बेवकूफ|मूर्ख|नालायक|শালা|বেশ্যা|মাগি|চুদ|খানকি|தேவடியா|ஓழ|புண்டை|கூதி|లంజ|ముండ|പൂറ|തെണ്ടി|ਹਰਾਮੀ|ਮਾਦਰਚੋਦ|ਕੁੱਤਾ|\bputa\b|\bputo\b|mierda|cabr[oó]n|pendej|co[nñ]o\b|gilipollas|joder|hijo de puta|marica|culero|mam[oó]n|merde|putain|connard|connasse|salope|encul|ta gueule|scheiss|schei[sß]e|arschloch|fotze|wichser|hurensohn|schlampe|verdammt|porra|caralho|foda-se|filho da puta|vagabund|babaca|cazzo|stronz|vaffanculo|puttana|figlio di puttana|coglione|\bmerda\b|orospu|siktir|yarrak|g[öo]t veren|сука|сучк|блять|блядь|бля\b|хуй|хуе|пизд|ебан|ебал|ёб|мудак|говно|гандон|пидор|идиот|дурак|тупой|اللعنة|شرموطة|ابن الكلب|ابن العاهرة|متناك|منيوك|عرص|غبي|عاهرة|کونی|جنده|مادرجنده|حرامزاده|گوه|他妈的|妈的|傻逼|傻屄|操你|草你|你妈|混蛋|王八蛋|滚蛋|婊子|白痴|蠢货|クソ|くそ|ばか|バカ|馬鹿|死ね|ちくしょう|うざい|きもい|アホ|씨발|시발|씨팔|병신|개새끼|좆|지랄|꺼져|미친놈|ㅅㅂ|ㅂㅅ|ㅈㄹ|bhadv|bhadwa|bhadva|aai ?ch|aaichya|aaigh|zavad|zavl|zhav|chutya|chutiy|raand|gandu|bhosdi|bhikar|bhikarchot|kutri|lavda|lauda|lawda|madarchod|mc\b|bc\b|bsdk|bhenchod|bhosdike|harami|saala|saali|kamina|kamine|kutte|thevidiya|thevdiya|punda|pundai|koothi|naayae|chutiye|chodu|chod\b)/iu
export const RUDE = { test: (q = '') => { const t = squash(String(q)); return STRONG.test(t) || MILD.test(t) || WORLD.test(t.normalize('NFC')) } }
export const isRude = (q = '') => RUDE.test(q)

// the face for the part of a spoken answer that is being said now: the last beat that has started
export function beatAt(beats, fraction) {
  if (!Array.isArray(beats) || !beats.length) return -1
  let found = 0
  beats.forEach((b, i) => { if (b.at <= fraction + 0.001) found = i })
  return found
}

// gibberish or a keyboard smash: most words have no real vowel pattern ("asdkjh qwoeiu zxmn blorp")
export function isGibberish(q = '') {
  const words = String(q).toLowerCase().match(/[a-z]{4,}/g) || []
  if (words.length < 2) return false
  const odd = words.filter((w) => !/[aeiouy]/.test(w) || /[^aeiouy]{6,}/.test(w) || /(.)\1{3,}/.test(w) || /^(asd|qwe|zxc|sdf|dfg|hjk|jkl)/.test(w)).length
  return odd >= 1 && odd / words.length >= 0.34
}

export function moodFor(question = '', answer = '') {
  // rude visitor: never a smile. First the alert (an exclamation mark), then a sad face
  if (isRude(question)) return { think: 'alerting', speak: 'sad', cue: 'blink' }
  if (isGibberish(question)) return { think: 'confused', speak: 'confused', cue: 'blink' }
  // the answer's own tone first: a playful pivot, or "that is not in my notes"
  if (/not in my notes|could not find|couldn.?t find|don.?t (actually )?know|not something i know/i.test(answer)) return { think: 'searching', speak: 'confused' }
  if (/way better is yash|what i know way better|ngl|fun fact|real talk/i.test(answer)) return { think: 'curious', speak: 'playful', cue: 'bounce' }
  for (const [pattern, mood] of TOPICS) if (pattern.test(question)) return mood
  for (const [pattern, mood] of TOPICS) if (pattern.test(answer)) return { ...mood, think: 'thinking' }
  return { think: 'thinking', speak: 'happy' }
}
