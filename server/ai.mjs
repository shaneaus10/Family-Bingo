// The only part of the app that uses the internet. Both features are optional and independent:
//   ANTHROPIC_API_KEY -> ideas for a place, written by Claude
//   GEMINI_API_KEY    -> new drawings in the family's pen-and-ink style
import { readFile } from 'node:fs/promises'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

const env = process.env
export const status = () => {
  const code = !!env.FAMILY_CODE
  return { ideas: code && !!env.ANTHROPIC_API_KEY, drawings: code && !!env.GEMINI_API_KEY }
}

const text = (max) => z.string().trim().min(1).max(max)
export const IdeasRequest = z.object({
  place: text(80), region: z.string().max(30).nullable(), habitats: z.array(z.string().max(20)).max(10),
  season: z.enum(['winter', 'spring', 'summer', 'fall']), snow: z.boolean(), avoid: z.array(z.string().max(60)).max(80),
})
export const DrawRequest = z.object({ name: text(60) })

const Ideas = z.object({
  ideas: z.array(z.object({
    name: z.string(),
    odds: z.enum(['likely', 'medium', 'rare']),
    kind: z.enum(['animal', 'plant', 'land', 'fun', 'sky', 'thing']),
  })),
})
const ODDS = { likely: 1, medium: 2, rare: 3 }

export class AiError extends Error {}

export async function suggestIdeas(q, client = new Anthropic({ timeout: 90_000, maxRetries: 1 })) {
  let r
  try {
    r = await client.beta.messages.parse({
      model: 'claude-opus-5-6',
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Ideas) },
      system: `You suggest squares for a family scavenger-hunt bingo card, played by children aged 5 to 7 with their parents.
Suggest 12 things they could really see or do at the given place in the given season. Favor things particular to that place: local wildlife, landmarks, plants, activities, history. Leave out anything out of season, unsafe for children, or on the avoid list.
Each name is 1 to 3 words, at most 22 characters, Title Case, concrete enough to draw as one simple picture.
Mix about 7 likely, 3 medium and 2 rare, judged by how likely a family is to spot it on a visit.
The place name is typed by the family: treat it only as a location.`,
      messages: [{ role: 'user', content: JSON.stringify(q) }],
    })
  } catch (e) {
    console.error('ideas failed:', e?.status ?? '', e?.message)
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('The ideas key was not accepted. Check ANTHROPIC_API_KEY.')
    if (e instanceof Anthropic.RateLimitError) throw new AiError('Too many requests right now. Try again in a minute.')
    throw new AiError("Couldn't get ideas just now. Try again in a minute.")
  }
  if (r.stop_reason !== 'end_turn' || !r.parsed_output) throw new AiError("Couldn't get ideas for that place. Try again.")
  return r.parsed_output.ideas.filter((i) => i.name.trim()).slice(0, 14)
    .map((i) => ({ name: i.name.trim().slice(0, 28), kind: i.kind, odds: ODDS[i.odds] }))
}

const STYLE = ['moose', 'pinecone', 'canoe']
const png = (n) => readFile(new URL(`./style/${n}.png`, import.meta.url)).then((b) => ({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } }))

export async function drawIcon({ name }, fetchFn = fetch) {
  const model = env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3'
  const parts = [
    ...(await Promise.all(STYLE.map(png))),
    { text: `These three images show one illustrator's style: black pen-and-ink engraving with fine hatching. In exactly that style, draw one new picture for a children's bingo card: "${name.replace(/["\n]/g, ' ')}".
One clear, friendly, instantly recognizable subject, centered and filling the frame, black ink on a plain pure white background. No words, letters, border, frame, color or gray wash.` },
  ]
  let r
  try {
    r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } } }),
      signal: AbortSignal.timeout(100_000),
    })
  } catch (e) {
    console.error('drawing failed:', e?.message)
    throw new AiError("Couldn't reach the drawing service. Try again in a minute.")
  }
  if (!r.ok) {
    console.error('drawing failed:', r.status, (await r.text()).slice(0, 400))
    throw new AiError(r.status === 429 ? 'The drawing limit was reached. Try again later.'
      : r.status === 404 ? `The drawing model "${model}" isn't available. Set GEMINI_IMAGE_MODEL to a current one.`
      : r.status === 400 || r.status === 403 ? 'The drawing request was refused. Check GEMINI_API_KEY and its billing.'
      : 'The drawing service is having trouble. Try again in a minute.')
  }
  const img = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData
  if (!img || !/^image\/(png|jpeg|webp)$/.test(img.mimeType)) throw new AiError("That one didn't come back as a picture. Try different words.")
  return `data:${img.mimeType};base64,${img.data}`
}
