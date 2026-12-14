// The assistant's voice: Speechify's natural text-to-speech (the same service and model CareerBridge's Bridge uses),
// streamed so the audio starts playing while it is still being made. The key never leaves the server.

const SPEECHIFY = 'https://api.sws.speechify.com/v1'
const MAX_CHARS = 600
const LOCALE = 'en-US'
const hits = new Map()

function limited(ip) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 500) for (const [key, list] of hits) if (!list.some((t) => now - t < 60_000)) hits.delete(key)
  return recent.length > 20
}

// Speechify's catalogue for our model, grouped by the locale each voice speaks, staff picks first. Kept for a day.
let cached = null // { at, byLocale }
export async function catalog(env) {
  if (cached && Date.now() - cached.at < 86_400_000) return cached.byLocale
  if (!env.SPEECHIFY_API_KEY) return {}
  const model = env.SPEECHIFY_MODEL || 'simba-3.5'
  const byLocale = {}
  let cursor
  for (let page = 0; page < 12; page++) {
    const url = `${SPEECHIFY}/voices?limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
    const response = await fetch(url, { headers: { authorization: `Bearer ${env.SPEECHIFY_API_KEY}` }, signal: AbortSignal.timeout(12_000) })
    if (!response.ok) throw new Error(`voice list returned ${response.status}`)
    const data = await response.json()
    const list = Array.isArray(data) ? data : data.voices || []
    for (const v of list) {
      for (const m of v.models || []) {
        if (m.name !== model) continue
        for (const l of m.languages || []) {
          if (!/^[a-z]{2,3}-[A-Z]{2}$/.test(l.locale || '')) continue
          const tags = (v.tags || []).map((t) => t.split(':')).filter(([k]) => ['age', 'timbre', 'style', 'accent'].includes(k)).map(([, x]) => (x || '').replace(/-/g, ' ')).slice(0, 3)
          ;(byLocale[l.locale] ||= []).push({
            id: v.id,
            name: v.display_name || v.id,
            gender: v.gender === 'male' ? 'male' : 'female',
            preview: l.preview_audio || v.preview_audio || '',
            tags,
            rank: Number.isInteger(v.staff_pick_rank) ? v.staff_pick_rank : 10_000,
          })
        }
      }
    }
    cursor = data.next_cursor
    if (Array.isArray(data) || !data.has_more || !cursor) break
  }
  for (const list of Object.values(byLocale)) list.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
  cached = { at: Date.now(), byLocale }
  return byLocale
}

// GET /api/voices -> { languages: [{ code, voices: [...] }] }
export async function voices({ env = {} }) {
  if (!env.SPEECHIFY_API_KEY) return { status: 503, body: { languages: [] } }
  try {
    const found = await catalog(env)
    const languages = Object.keys(found).sort().map((code) => ({ code, voices: found[code].map(({ rank, ...v }) => v) }))
    return { status: 200, body: { languages } }
  } catch (error) {
    console.error('voices:', error.message)
    return { status: 502, body: { languages: [] } }
  }
}

// the voice for a language: the one asked for if Speechify offers it there, else its top pick (or SPEECHIFY_VOICE for US English)
async function pickVoice(env, locale, wanted) {
  if (!wanted && locale === LOCALE && env.SPEECHIFY_VOICE) return env.SPEECHIFY_VOICE
  const list = (await catalog(env))[locale] || []
  const hit = list.find((v) => v.id === wanted)
  if (hit) return hit.id
  if (!list.length) throw new Error(`no voice found for ${locale}`)
  return list[0].id
}

// returns { status, error } or { status: 200, audio: <web ReadableStream> }
export async function speak({ text, lang, voice, ip = 'unknown', env = {} }) {
  if (!env.SPEECHIFY_API_KEY) return { status: 503, error: 'No voice is configured.' }
  if (typeof text !== 'string' || !text.trim()) return { status: 400, error: 'Nothing to say.' }
  if (limited(ip)) return { status: 429, error: 'Too many voice requests. Give it a minute.' }
  const model = env.SPEECHIFY_MODEL || 'simba-3.5'
  try {
    const locale = /^[a-z]{2,3}-[A-Z]{2}$/.test(lang || '') ? lang : LOCALE
    const voiceId = await pickVoice(env, locale, voice)
    const response = await fetch(`${SPEECHIFY}/audio/stream`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.SPEECHIFY_API_KEY}`, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ input: text.trim().slice(0, MAX_CHARS), voice_id: voiceId, model, language: locale }),
      signal: AbortSignal.timeout(8_000), // only for the first byte; the stream itself is not cut
    })
    if (!response.ok || !response.body) return { status: 502, error: `The voice service returned ${response.status}.` }
    return { status: 200, audio: response.body }
  } catch (error) {
    console.error('voice:', error.message)
    return { status: 502, error: 'The voice service is not answering.' }
  }
}
