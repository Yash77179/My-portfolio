import path from "path"
import { Readable } from 'node:stream'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Serves /api/chat and /api/tts while developing, with the same code the Vercel functions run.
// Keys live in .env.local (never committed): NVIDIA_API_KEY / OPENROUTER_API_KEY / GEMINI_API_KEY for the chat model,
// SPEECHIFY_API_KEY for the voice. With none of them, the assistant still answers from its knowledge base.
function assistantApi(mode) {
  return {
    name: 'assistant-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '')
      const ip = (req) => req.socket.remoteAddress

      server.middlewares.use('/api/chat', async (req, res) => {
        res.setHeader('content-type', 'application/json')
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end(JSON.stringify({ error: 'Use POST.' }))
        }
        let raw = ''
        for await (const part of req) raw += part
        let body = {}
        try { body = JSON.parse(raw) } catch { /* an empty body is answered as a bad request below */ }
        const { respond } = await server.ssrLoadModule('/shared/chat.js')
        const { status, body: payload } = await respond({ question: body.question, history: body.history, ip: ip(req), env })
        res.statusCode = status
        res.end(JSON.stringify(payload))
      })

      server.middlewares.use('/api/tts', async (req, res) => {
        const { speak } = await server.ssrLoadModule('/shared/voice.js')
        const text = new URL(req.url, 'http://x').searchParams.get('text') || ''
        const result = await speak({ text, ip: ip(req), env })
        if (result.status !== 200) {
          res.statusCode = result.status
          res.setHeader('content-type', 'application/json')
          return res.end(JSON.stringify({ error: result.error }))
        }
        res.setHeader('content-type', 'audio/mpeg')
        Readable.fromWeb(result.audio).pipe(res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), assistantApi(mode)],
  base: '/', // Changed from '/My-portfolio/' for Vercel deployment
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  assetsInclude: ['**/*.glb'],
}))
