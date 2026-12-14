import { CHUNKS } from './knowledge.js'

// Retrieval: BM25 over the knowledge chunks. No embeddings service, no network, runs anywhere.

const STOP = new Set('a an the and or but if then of to in on for with at by from as is are was were be been being do does did can could should would will you your yours me my i we us our he his him it its this that these those about tell what whats which who whom how any some please just really very also so than too not no yes build builds built building make made using used'.split(' '))

// light stemming so "projects" finds "project" and "hiring" finds "hire"
const stem = (w) => w
  .replace(/(ing|ed|es|s)$/, (m, e, i, str) => (str.length - m.length >= 3 ? '' : m))
  .replace(/^hir$/, 'hire')

export const tokens = (text) => text
  .toLowerCase()
  .replace(/[^a-z0-9+#.\s]/g, ' ')
  .split(/\s+/)
  .map((w) => w.replace(/^\.+|\.+$/g, ''))
  .filter((w) => w && !STOP.has(w))
  .map(stem)

const docs = CHUNKS.map((chunk) => {
  // the title and keywords count more than the body, so they are repeated
  const bag = tokens(`${chunk.title} ${chunk.title} ${chunk.keywords} ${chunk.keywords} ${chunk.text}`)
  const freq = new Map()
  bag.forEach((t) => freq.set(t, (freq.get(t) || 0) + 1))
  return { chunk, freq, length: bag.length }
})
const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / docs.length
const df = new Map()
docs.forEach((d) => d.freq.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)))
const idf = (t) => Math.log(1 + (docs.length - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5))

// the chunks that best answer `query`, best first; empty when nothing in the knowledge base matches
export function retrieve(query, limit = 3) {
  const q = [...new Set(tokens(query))]
  if (!q.length) return []
  const k1 = 1.4
  const b = 0.35 // detailed facts are long on purpose, so they are barely penalised for it
  const scored = docs.map(({ chunk, freq, length }) => {
    let score = 0
    for (const t of q) {
      const f = freq.get(t)
      if (!f) continue
      score += idf(t) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * length) / avgLength)))
    }
    return { chunk, score }
  })
  return scored.filter((s) => s.score > 0.6).sort((a, b2) => b2.score - a.score).slice(0, limit)
}

// An answer built only from the knowledge base, for when no language model is available.
export function offlineAnswer(question) {
  const hits = retrieve(question, 2)
  if (!hits.length) {
    return {
      answer: 'Okay, that one is not in my notes, and I am not about to make stuff up. Here is what I do know cold: Yash’s projects (Exanor, CareerBridge, the recipe portal, the deadlock simulator), his skills, his education, and why he is a solid hire. Ask me any of that, or just email him at yashbhosale8329@gmail.com.',
      sources: [],
    }
  }
  const [first, second] = hits
  const useSecond = second && second.score > first.score * 0.75
  return {
    answer: [first.chunk.brief, useSecond ? second.chunk.brief : ''].filter(Boolean).join('\n\n'),
    sources: hits.slice(0, useSecond ? 2 : 1).map((h) => h.chunk.title),
  }
}
