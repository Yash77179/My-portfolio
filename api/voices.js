import { voices } from '../shared/voice.js'

// Vercel serverless endpoint: GET /api/voices -> the languages and voices the assistant can speak
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Use GET.' })
  }
  const { status, body } = await voices({ env: process.env })
  if (status === 200) res.setHeader('Cache-Control', 'public, max-age=3600')
  return res.status(status).json(body)
}
