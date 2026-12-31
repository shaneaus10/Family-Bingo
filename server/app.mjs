import { createHash, timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { AiError, DrawRequest, IdeasRequest, drawIcon, status, suggestIdeas } from './ai.mjs'

const hash = (s) => createHash('sha256').update(s).digest()
const codeOk = (given) => {
  try { return !!process.env.FAMILY_CODE && timingSafeEqual(hash(decodeURIComponent(given ?? '')), hash(process.env.FAMILY_CODE)) } catch { return false }
}

export function createApi({ ideas = suggestIdeas, draw = drawIcon } = {}) {
  const app = new Hono()
  // Caps protect the family's bill: AI calls per day, and wrong codes per hour.
  const used = { day: '', ideas: 0, draw: 0 }, wrong = { hour: 0, n: 0 }
  const max = { ideas: Number(process.env.DAILY_IDEAS || 40), draw: Number(process.env.DAILY_DRAWINGS || 60) }

  app.get('/api/status', (c) => { c.header('cache-control', 'no-store'); return c.json(status()) })

  const route = (path, kind, on, schema, run) =>
    app.post(path, bodyLimit({ maxSize: 32 * 1024 }), async (c) => {
      if (!on()) return c.json({ error: 'AI is not set up on this server.' }, 503)
      const hour = Math.floor(Date.now() / 3_600_000)
      if (wrong.hour !== hour) Object.assign(wrong, { hour, n: 0 })
      if (wrong.n >= 30) return c.json({ error: 'Too many wrong codes. Try again in an hour.' }, 429)
      if (!codeOk(c.req.header('x-family-code'))) { wrong.n++; return c.json({ error: 'Family code needed.' }, 401) }
      const q = schema.safeParse(await c.req.json().catch(() => null))
      if (!q.success) return c.json({ error: 'That request was incomplete.' }, 400)
      const day = new Date().toISOString().slice(0, 10)
      if (used.day !== day) Object.assign(used, { day, ideas: 0, draw: 0 })
      if (used[kind] >= max[kind]) return c.json({ error: "Today's AI limit is used up. It resets tomorrow." }, 429)
      used[kind]++
      try { return c.json(await run(q.data)) } catch (e) {
        if (!(e instanceof AiError)) console.error(e)
        return c.json({ error: e instanceof AiError ? e.message : 'Something went wrong. Try again.' }, 502)
      }
    })
  route('/api/ideas', 'ideas', () => status().ideas, IdeasRequest, async (q) => ({ ideas: await ideas(q) }))
  route('/api/draw', 'draw', () => status().drawings, DrawRequest, async (q) => ({ image: await draw(q) }))
  app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))
  return app
}
