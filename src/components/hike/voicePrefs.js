import { useCallback, useEffect, useSyncExternalStore } from 'react'

// The language you speak (the mic listens in it, the assistant answers in it) and the natural voice it answers with, per language.
// The languages and voices are exactly what the server says Speechify offers for our model (GET /api/voices); names come from the browser.
// Remembered in this browser.

const KEY = 'hike.voice.v1'
const CATALOG = 'hike.voices.v1'
const FALLBACK = [{ code: 'en-US', voices: [] }]
const listeners = new Set()
const notify = () => listeners.forEach((l) => l())

let catalog = null
let loading = false
function readCatalog() {
  if (catalog) return catalog
  try { catalog = JSON.parse(localStorage.getItem(CATALOG) || 'null') } catch { catalog = null }
  if (!catalog?.length) catalog = FALLBACK
  return catalog
}
export function loadCatalog() {
  if (loading || typeof window === 'undefined') return
  loading = true
  fetch('/api/voices')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data?.languages?.length) { setTimeout(() => { loading = false }, 60000); return }
      catalog = data.languages
      try { localStorage.setItem(CATALOG, JSON.stringify(catalog)) } catch { /* private mode */ }
      notify()
    })
    .catch(() => setTimeout(() => { loading = false }, 60000))
}

let current = null
function read() {
  if (current) return current
  try { current = { lang: 'en-US', voices: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { current = { lang: 'en-US', voices: {} } }
  return current
}
export function setVoicePrefs(patch) {
  current = { ...read(), ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* private mode */ }
  notify()
}
// the same snapshot until something changes (useSyncExternalStore needs that)
let snap = null
const snapshot = () => {
  const p = read()
  const c = readCatalog()
  if (!snap || snap.p !== p || snap.c !== c) snap = { p, c, value: build(p, c) }
  return snap.value
}

const names = new Map()
function display(locale, code) {
  try { return new Intl.DisplayNames([locale], { type: 'language' }).of(code) || code } catch { return code }
}
const cap = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1)
function info(code, all) {
  const base = code.split('-')[0]
  const shared = all.filter((l) => l.code.split('-')[0] === base).length > 1
  const key = `${code}|${shared}`
  if (!names.has(key)) names.set(key, { code, label: display('en', code), native: cap(display(code, shared ? code : base)), name: display('en', base), region: display('en', code) })
  return names.get(key)
}
// the language code the browser's speech recogniser expects
export const recognitionLang = (code) => (code === 'yue-CN' ? 'yue-Hant-HK' : code)

function build(p, cat) {
  // until the list of languages has arrived, the language you chose stands (so the call starts in it from the very first word)
  const lang = cat === FALLBACK ? p.lang : cat.some((l) => l.code === p.lang) ? p.lang : (cat.find((l) => l.code.split('-')[0] === p.lang.split('-')[0]) || cat.find((l) => l.code === 'en-US') || cat[0]).code
  const languages = cat.map((l) => info(l.code, cat)).sort((a, b) => a.label.localeCompare(b.label))
  const voices = cat.find((l) => l.code === lang)?.voices || []
  const voice = voices.find((v) => v.id === p.voices[lang]) || voices[0] || null
  return { lang, language: info(lang, cat), languages, voices, voice, voiceId: voice?.id || '' }
}

export const voicesFor = (code) => readCatalog().find((l) => l.code === code)?.voices || []

// outside React (the voice code reads this when it speaks)
export const getVoice = () => snapshot()

let server = null
export function useVoicePrefs() {
  const value = useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, snapshot, () => (server ||= build({ lang: 'en-US', voices: {} }, FALLBACK)))
  useEffect(loadCatalog, [])
  const set = useCallback((patch) => setVoicePrefs(patch), [])
  const pick = useCallback((lang, id) => setVoicePrefs({ lang, voices: { ...read().voices, ...(id ? { [lang]: id } : {}) } }), [])
  return { ...value, set, pick }
}
