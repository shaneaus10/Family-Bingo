import { existsSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApi } from './app.mjs'

if (existsSync('.env')) process.loadEnvFile('.env')
const app = createApi()
app.use('*', async (c, next) => {
  await next()
  c.header('x-content-type-options', 'nosniff')
  c.header('referrer-policy', 'no-referrer')
  // Hashed files can be cached forever; the page and service worker must always be fresh.
  c.header('cache-control', c.req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
})
app.use('*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))
const port = Number(process.env.PORT || 3000)
serve({ fetch: app.fetch, port }, () => console.log(`Family Bingo on http://localhost:${port}`))
