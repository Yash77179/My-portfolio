// The bot's emotions, as the chat model sends them.
//
// The model writes the answer in plain words and puts a COMMAND in front of each part of it, in a form that cannot be mistaken for ordinary text:
//     [[bot:excited|bounce]] Yash built a whole commerce platform. [[bot:proud|nod]] It cut billing work by 30 to 40 percent.
// `takeMood` turns those commands into `beats` ({ at: how far through the answer, 0 to 1; speak: the bot's state; cue: a one-off action }) and removes
// every trace of them from the text, so nothing like "[[bot:proud]]" is ever shown or read aloud. A word like "excited" inside a normal sentence is
// just a word and stays. Commands that are slightly wrong ([excited], (proud), *happy*, "Excited:" at the start of a sentence, "[[mood: ...]]", a cut-off
// "[[bot:") are still understood or at least scrubbed, never left in the answer.

// what the bot can show while it talks: its moods, its working states and its marks (the states that make no sense in a call are left out)
export const FACE_GUIDE = [
  ['happy', 'greetings, thanks, a friendly closing line'],
  ['excited', 'an impressive project, a big result, good news'],
  ['laughing', 'a joke, something funny'],
  ['proud', 'Yash’s strengths, why to hire him, achievements'],
  ['curious', 'a question back, something interesting, background about him'],
  ['playful', 'cheeky banter, the funny pivot to bragging about Yash'],
  ['shy', 'a compliment, being asked something personal'],
  ['surprised', 'a surprising fact or number'],
  ['suspicious', 'a odd or sneaky question'],
  ['confused', 'ALWAYS when the visitor’s message makes no sense, is gibberish or a keyboard smash, or you did not understand it, and when you do not know something'],
  ['sad', 'bad news, a rude message that hurts, an apology'],
  ['angry', 'hateful or threatening messages'],
  ['drowsy', 'only for repeated empty spam or very dull small talk (never for a message you simply could not understand: that is confused)'],
  ['bored', 'repeated or empty questions'],
  ['scared', 'a scary or risky topic'],
  ['celebrate', 'a win, finishing something, a big milestone'],
  ['approving', 'skills, good choices, agreeing'],
  ['reading', 'education, certificates, background to read through'],
  ['coding', 'tech stacks, languages, how something was built'],
  ['working', 'what he is building, a project in progress'],
  ['computing', 'numbers, metrics, percentages, performance'],
  ['searching', 'looking for something, “that is not in my notes”'],
  ['radar', 'scanning the portfolio, a broad overview'],
  ['writing', 'how to get in touch, writing an email'],
  ['sending', 'contact details, sending something over'],
  ['receiving', 'taking in the visitor’s idea or request'],
  ['uploading', 'sharing his resume or links'],
  ['loading', 'a pause before a big reveal'],
  ['progress', 'steps in a process, a journey, growth'],
  ['finished', 'a completed project or task'],
  ['notifying', 'availability, news worth flagging'],
  ['showcase', 'presenting a project or showing something off'],
  ['turntable', 'presenting several things in a row'],
  ['humming', 'easy chit-chat, a relaxed vibe'],
  ['alerting', 'ONLY for rude, abusive or harmful messages: the bot shows an exclamation mark'],
  ['bouncing', 'high energy, hype'],
  ['sleeping', 'a goodbye at night, a very dull topic'],
  ['powering-down', 'a goodbye, ending the chat'],
]
export const FACES = new Set(FACE_GUIDE.map(([name]) => name))
export const ACTIONS = new Set(['nod', 'bounce', 'spin', 'blink'])

// where on the website the assistant can take the visitor while it talks (a guided tour): the page scrolls there as the sentence starts
export const GO_TARGETS = [
  ['about', 'the intro: who Yash is'],
  ['stack', 'the tech stack and skills'],
  ['toolbox', 'the toolbox of tools and technologies (the 3D bricks)'],
  ['projects', 'the projects section as a whole'],
  ['exanor', 'the Exanor project'],
  ['careerbridge', 'the CareerBridge project'],
  ['recipe', 'the Recipe Sharing Portal project'],
  ['deadlock', 'the Deadlock Detection Simulator project'],
  ['open-exanor', 'INSIDE the Exanor project: opens its full case study over the page (use when the visitor wants details, or says to go inside)'],
  ['open-careerbridge', 'INSIDE the CareerBridge project: opens its full case study'],
  ['open-recipe', 'INSIDE the Recipe Sharing Portal project: opens its full case study'],
  ['open-deadlock', 'INSIDE the Deadlock Detection Simulator project: opens its full case study'],
  ['case-summary', 'inside an open case study: the idea / summary at the top'],
  ['case-problem', 'inside an open case study: the problem it solves'],
  ['case-feature-1', 'inside an open case study: the first feature (use feature-2, -3, -4 for the next ones: case-feature-2 ...)'],
  ['case-feature-2', 'inside an open case study: the second feature'],
  ['case-feature-3', 'inside an open case study: the third feature'],
  ['case-feature-4', 'inside an open case study: the fourth feature'],
  ['case-layers', 'inside an open case study: how it is built, its layers'],
  ['case-result', 'inside an open case study: the result and tools'],
  ['case-process', 'inside an open case study: the process / how it was made'],
  ['journey', 'education and the journey so far'],
  ['certificates', 'certificates and proof'],
  ['contact', 'the contact section'],
]
export const GO = new Set(GO_TARGETS.map(([id]) => id))

const WORD = [...FACES].map((f) => f.replace('-', '[- ]?')).join('|')
const ACT = [...ACTIONS].join('|')
const norm = (w) => w.toLowerCase().replace(/[ _]/g, '-').replace(/^powering-?down$/, 'powering-down')

// one command, however it was written: a face word and, if there is one, an action word
function read(body) {
  const words = body.toLowerCase().replace(/powering[- ]?down/g, 'powering-down').split(/[^a-z-]+/).filter(Boolean)
  const speak = words.find((w) => FACES.has(w))
  const cue = words.find((w) => ACTIONS.has(w))
  return speak ? { speak, ...(cue ? { cue } : {}) } : null
}

// the ways a command can show up. The proper form first; then the near misses. All of them are removed from the text.
const COMMANDS = [
  /\[\[\s*(?:bot|mood|face|emotion)?\s*:?([^\]\n]{0,60})\]\]/gi,              // [[bot:proud|nod]]  [[mood: proud]]  [[proud]]
  /\{\{\s*(?:bot|mood|face|emotion)?\s*:?([^}\n]{0,60})\}\}/gi,               // {{bot:proud}}
  /<\s*(?:bot|mood|face|emotion)\b\s*:?([^>\n]{0,60})>/gi,                     // <bot:proud>
  /⟦\s*(?:bot|mood|face|emotion)?\s*:?([^⟧\n]{0,60})⟧/gi,                      // ⟦bot:proud⟧
]
// a lone [excited] (excited) *excited* _excited_ anywhere: brackets with nothing but a face word (and maybe an action) in them. "(excited about it)" is real text and stays.
const LOOSE = new RegExp(`[\\[(*_]\\s*(${WORD})(?:\\s*[|,/]\\s*(?:${ACT}))?\\s*[\\])*_]`, 'gi')
// a label like "Excited: " at the very start of a sentence
const LABEL = new RegExp(`(^|[.!?…]\\s+|\\n)(${WORD})(?:\\s*\\|\\s*(?:${ACT}))?\\s*:\\s+(?=\\S)`, 'gi')

export function takeMood(input) {
  let text = String(input ?? '')
  const found = [] // { pos, speak, cue } with pos measured in the text as it is being cleaned
  const goes = [] // { pos, to }: where on the page the answer takes the visitor

  // 1) the proper commands, in order. Each is cut out and remembered with where it stood.
  const all = []
  for (const re of COMMANDS) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text))) all.push({ start: m.index, end: re.lastIndex, body: m[1] })
  }
  all.sort((a, b) => a.start - b.start)
  let out = ''
  let last = 0
  for (const c of all) {
    if (c.start < last) continue // inside a command already taken
    out += text.slice(last, c.start)
    last = c.end
    const go = /^\s*go\s*:\s*([a-z0-9-]+)/i.exec(c.body)
    if (go) { if (GO.has(go[1].toLowerCase())) goes.push({ pos: out.replace(/\s+$/, '').length, to: go[1].toLowerCase() }); continue }
    const mood = read(c.body)
    if (mood) found.push({ pos: out.replace(/\s+$/, '').length, ...mood })
  }
  out += text.slice(last)

  // 2) near misses at the start of a sentence: [excited], (proud), *happy*, "Excited: "
  const loose = (re, prefix) => {
    let cleaned = ''
    let at = 0
    re.lastIndex = 0
    let m
    while ((m = re.exec(out))) {
      cleaned += out.slice(at, m.index) + (prefix ? m[1] : '')
      at = re.lastIndex
      const mood = read(prefix ? m[2] : m[1])
      if (mood) found.push({ pos: cleaned.replace(/\s+$/, '').length, ...mood })
    }
    out = cleaned + out.slice(at)
  }
  loose(LABEL, true)
  loose(LOOSE, false)

  // 3) anything cut off ("[[bot:", "{{", "<bot") or left over at the very end is dropped; stray double brackets with no face in them go too
  out = out
    .replace(/(\[\[|\{\{|⟦|<\s*(?:bot|mood|face|emotion)\b)[^\]}>⟧]*$/i, '')
    .replace(/\[\[[^\]\n]{0,60}\]\]|\{\{[^}\n]{0,60}\}\}/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\s+([.,!?])/g, '$1')
    .trim()

  // the positions were measured before the clean-up shortened the text a little; as fractions they are still right
  found.sort((a, b) => a.pos - b.pos)
  const total = Math.max(1, out.length)
  const beats = []
  for (const f of found) {
    const at = Math.min(1, Math.round((f.pos / Math.max(total, f.pos)) * 1000) / 1000)
    const prev = beats[beats.length - 1]
    if (prev && prev.speak === f.speak && !f.cue) continue // the same face again changes nothing
    beats.push({ at, speak: f.speak, ...(f.cue ? { cue: f.cue } : {}) })
  }
  if (beats.length && beats[0].at > 0.04) beats.unshift({ at: 0, speak: beats[0].speak })
  const first = beats[0]
  // the places to take the visitor, as how far through the answer each one starts (the same page twice in a row is one stop)
  const stops = []
  for (const g of goes.sort((a, b) => a.pos - b.pos)) {
    if (stops.length && stops[stops.length - 1].to === g.to) continue
    stops.push({ at: Math.min(1, Math.round((g.pos / total) * 1000) / 1000), to: g.to })
  }
  return { text: out, mood: first ? { speak: first.speak, ...(first.cue ? { cue: first.cue } : {}) } : null, beats, stops }
}

// ── a safety net: if the model forgot to direct part of the answer (or all of it), give those sentences a state that fits what they say ──
const RULES = [
  [/\b(didn.?t (get|understand|catch)|did not (get|understand)|don.?t understand|not sure what you|what do you mean|could you rephrase|can you rephrase|keyboard smash|gibberish|makes no sense|unclear|say that again)\b/i, 'confused'],
  [/\b(not in my notes|don.?t (actually )?know|not sure|no idea|couldn.?t find|can.?t find)\b/i, 'confused'],
  [/\b(percent|%|\d{2,}|cgpa|score|faster|reduced|cut |saved|improv)/i, 'computing'],
  [/\b(react|node|flutter|django|typescript|javascript|python|java|sql|mongo|aws|tailwind|stack|api|backend|front end|frontend|code|coding|built with)\b/i, 'coding'],
  [/\b(email|e-mail|mail him|reach him|contact|linkedin|github|phone|resume|reach out)\b/i, 'sending'],
  [/\b(school|college|university|lpu|degree|studied|education|certificate|course|class|graduat)/i, 'reading'],
  [/\b(available|availability|open to|internship|join|notice period|start)\b/i, 'notifying'],
  [/\b(exanor|careerbridge|recipe|deadlock)\b/i, 'showcase'],
  [/\b(hire|hiring|strength|ships|carry|owner|reliable|shipped|fundamentals)\b/i, 'proud'],
  [/\b(joke|funny|lol|haha|ngl|real talk|way better|fun fact)\b/i, 'playful'],
  [/\b(hey|hi|hello|thanks|welcome|happy to|glad)\b/i, 'happy'],
  [/\?\s*$/, 'curious'],
]
export function enrich(text, beats) {
  if (!text || (beats[0] && beats[0].speak === 'alerting')) return beats // a rude visitor's answer is directed by the model (and the call) alone
  const total = Math.max(1, text.length)
  const has = (from, to) => beats.find((b) => b.at * total >= from - 1 && b.at * total < to)
  const pieces = [] // every sentence, and the clauses of the long ones, each with where it starts
  const re = /[^.!?\n]+[.!?]*\s*/g
  let m
  while ((m = re.exec(text))) {
    if (!m[0].trim()) continue
    const base = m.index
    if (m[0].length > 90) {
      const parts = m[0].split(/(?<=[,;:—–])\s+|\s+(?=(?:but|and then|which|so|because)\s)/i)
      let at = 0
      for (const part of parts) { const i = m[0].indexOf(part, at); at = i + part.length; pieces.push({ start: base + i, end: base + at, text: part, clause: parts.length > 1 }) }
    } else pieces.push({ start: base, end: re.lastIndex, text: m[0] })
  }
  if (!pieces.length) return beats
  const out = beats.map((b) => ({ ...b }))
  // the words say "I did not understand": whatever face the model put there, the bot is confused for that part (never drowsy, bored or happy)
  const lost = RULES[0][0].exec(text)
  if (lost) {
    const at = lost.index / total
    const here = out.filter((b) => b.at <= at + 0.001).pop()
    if (here && !['confused', 'searching'].includes(here.speak)) here.speak = 'confused'
    else if (!here) out.push({ at: 0, speak: 'confused' })
  }
  let prev = out[0]?.speak
  pieces.forEach((s, i) => {
    const mine = out.find((b) => b.at * total >= s.start - 1 && b.at * total < s.end)
    if (mine) { prev = mine.speak; return }
    const rule = RULES.find(([re2]) => re2.test(s.text))
    // a clause that only continues the sentence just before it keeps that face unless it says something new
    if (s.clause && !rule) return
    let face = rule ? rule[1] : i === 0 ? 'curious' : 'approving'
    if (face === prev) { if (s.clause) return; face = face === 'approving' ? 'curious' : 'approving' }
    out.push({ at: Math.round((s.start / total) * 1000) / 1000, speak: face })
    prev = face
  })
  out.sort((a, b) => a.at - b.at)
  if (out.length && out[0].at > 0.04) out.unshift({ at: 0, speak: out[0].speak })
  return out
}

// ── a safety net for the tour: if the model named no places but the answer clearly talks about them, take the visitor to them anyway ──
const PLACES = [
  [/\bexanor\b/i, 'exanor'], [/\bcareer ?bridge\b/i, 'careerbridge'], [/\brecipe( sharing)?( portal)?\b/i, 'recipe'], [/\bdeadlock\b/i, 'deadlock'],
  [/\b(toolbox|bricks)\b/i, 'toolbox'], [/\b(tech stack|skills?|stack|react|node\.?js|flutter|django|typescript)\b/i, 'stack'],
  [/\b(school|college|university|lpu|degree|cgpa|education|studied)\b/i, 'journey'], [/\b(certificates?|certified|proof)\b/i, 'certificates'],
  [/\b(e-?mail|contact|reach (him|out)|linkedin|github)\b/i, 'contact'],
]
export function addStops(text, stops) {
  if (stops.length || !text) return stops
  const total = Math.max(1, text.length)
  const found = []
  const re = /[^.!?\n]+[.!?]*\s*/g
  let m
  while ((m = re.exec(text))) {
    if (!m[0].trim()) continue
    const hit = PLACES.find(([re2]) => re2.test(m[0]))
    if (hit && (!found.length || found[found.length - 1].to !== hit[1])) found.push({ at: Math.round((m.index / total) * 1000) / 1000, to: hit[1] })
  }
  // one place is not a tour (a quick mention); two or more is
  const projects = found.filter((f) => ['exanor', 'careerbridge', 'recipe', 'deadlock'].includes(f.to)).length
  return found.length >= 2 || projects >= 1 ? found.slice(0, 8) : []
}
