import { Readable } from 'node:stream'
import { speak } from '../shared/voice.js'

// Vercel serverless endpoint: GET /api/tts?text=...  ->  audio/mpeg
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Use GET.' })
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  const result = await speak({ text: String(req.query.text || ''), lang: String(req.query.lang || ''), voice: String(req.query.voice || ''), ip, env: process.env })
  if (result.status !== 200) return res.status(result.status).json({ error: result.error })
  res.setHeader('Content-Type', 'audio/mpeg')
  res.setHeader('Cache-Control', 'private, max-age=3600')
  Readable.fromWeb(result.audio).pipe(res)
}
