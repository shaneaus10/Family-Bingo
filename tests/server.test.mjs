import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Anthropic from '@anthropic-ai/sdk'
import { createApi } from '../server/app.mjs'
import { drawIcon, suggestIdeas } from '../server/ai.mjs'

const where = { place: 'Lake City', region: 'rockies', habitats: ['mountain'], season: 'winter', snow: true, avoid: ['Moose'] }
const send = (app, path, body, code) => app.request(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...(code ? { 'x-family-code': encodeURIComponent(code) } : {}) } })
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => { vi.stubEnv('FAMILY_CODE', 'moose café'); vi.stubEnv('ANTHROPIC_API_KEY', 'a'); vi.stubEnv('GEMINI_API_KEY', 'g'); vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('api', () => {
  it('stays off without a family code, even with keys', async () => {
    vi.stubEnv('FAMILY_CODE', '')
    const app = createApi()
    expect(await (await app.request('/api/status')).json()).toEqual({ ideas: false, drawings: false })
    expect((await send(app, '/api/draw', { name: 'Yak' }, '')).status).toBe(503)
  })
  it('turns each feature on by its own key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    expect(await (await createApi().request('/api/status')).json()).toEqual({ ideas: true, drawings: false })
  })
  it('checks the code before spending anything', async () => {
    const draw = vi.fn(async () => 'data:image/png;base64,AA'), app = createApi({ draw })
    expect((await send(app, '/api/draw', { name: 'Yak' })).status).toBe(401)
    expect((await send(app, '/api/draw', { name: 'Yak' }, 'nope')).status).toBe(401)
    expect(draw).not.toHaveBeenCalled()
    expect(await (await send(app, '/api/draw', { name: 'Yak' }, 'moose café')).json()).toEqual({ image: 'data:image/png;base64,AA' })
  })
  it('locks out code guessing and enforces the daily cap', async () => {
    const guess = createApi({ draw: async () => '' })
    for (let i = 0; i < 30; i++) await send(guess, '/api/draw', { name: 'Yak' }, `x${i}`)
    expect((await send(guess, '/api/draw', { name: 'Yak' }, 'moose café')).status).toBe(429)
    vi.stubEnv('DAILY_DRAWINGS', '1')
    const capped = createApi({ draw: async () => 'x' })
    expect((await send(capped, '/api/draw', { name: 'Yak' }, 'moose café')).status).toBe(200)
    expect((await send(capped, '/api/draw', { name: 'Yak' }, 'moose café')).status).toBe(429)
  })
  it('rejects malformed requests', async () => {
    const app = createApi({ ideas: async () => [] })
    expect((await send(app, '/api/ideas', { place: 'x' }, 'moose café')).status).toBe(400)
  })
})

describe('ideas', () => {
  const client = (reply) => { const seen = {}; return { seen, c: new Anthropic({ apiKey: 'a', maxRetries: 0, fetch: async (u, i) => { seen.url = String(u); seen.body = JSON.parse(i.body); return reply() } }) } }
  const msg = (text, stop = 'end_turn') => json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [{ type: 'text', text }], stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 } })
  it('sends a structured request and maps the reply', async () => {
    const { seen, c } = client(() => msg(JSON.stringify({ ideas: [{ name: 'Snow Groomer', odds: 'rare', kind: 'thing' }] })))
    expect(await suggestIdeas(where, c)).toEqual([{ name: 'Snow Groomer', odds: 3, kind: 'thing' }])
    expect(seen.body.output_config.format.type).toBe('json_schema')
    expect(seen.body.model).toBe('claude-opus-5-6')
  })
  it('gives a readable error on refusal, bad output or a bad key', async () => {
    await expect(suggestIdeas(where, client(() => msg('', 'refusal')).c)).rejects.toThrow(/Couldn't get ideas/)
    await expect(suggestIdeas(where, client(() => msg('{"ideas":', 'max_tokens')).c)).rejects.toThrow(/Couldn't get ideas/)
    await expect(suggestIdeas(where, client(() => json({ type: 'error', error: { type: 'authentication_error', message: 'x' } }, 401)).c)).rejects.toThrow(/key was not accepted/)
  })
})

describe('drawings', () => {
  it('sends style samples and returns the picture', async () => {
    let body
    const out = await drawIcon({ name: 'Snow Groomer' }, async (_u, i) => { body = JSON.parse(i.body); return json({ candidates: [{ content: { parts: [{ text: 'hi' }, { inlineData: { mimeType: 'image/png', data: 'QUJD' } }] } }] }) })
    expect(out).toBe('data:image/png;base64,QUJD')
    expect(body.contents[0].parts.filter((p) => p.inlineData)).toHaveLength(3)
    expect(body.contents[0].parts.at(-1).text).toContain('"Snow Groomer"')
  })
  it('explains failures', async () => {
    await expect(drawIcon({ name: 'x' }, async () => json({}, 404))).rejects.toThrow(/GEMINI_IMAGE_MODEL/)
    await expect(drawIcon({ name: 'x' }, async () => json({ candidates: [] }))).rejects.toThrow(/different words/)
  })
})
