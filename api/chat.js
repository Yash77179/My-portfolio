import { respond, greet } from '../shared/chat.js'

// Vercel serverless endpoint: POST /api/chat  { question, history }
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Use POST.' })
  }
  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body || {}
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  if (body.greet) {
    const out = await greet({ text: body.text, language: body.language, gender: body.gender, ip, env: process.env })
    return res.status(out.status).json(out.body)
  }
  const { status, body: payload } = await respond({ question: body.question, history: body.history, language: body.language, gender: body.gender, ip, env: process.env })
  return res.status(status).json(payload)
}

function safeParse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}
