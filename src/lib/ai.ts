import type { Conditions, Kind, Odds } from './types'

export interface AiStatus { ideas: boolean; drawings: boolean }
export interface Idea { name: string; odds: Odds; kind: Kind }
const CODE = 'bingo-family-code'
export const getCode = () => localStorage.getItem(CODE) ?? ''
export const setCode = (c: string) => localStorage.setItem(CODE, c.trim())
export const OFF: AiStatus = { ideas: false, drawings: false }

const api = (p: string) => `${import.meta.env.BASE_URL}api/${p}`

/** Off unless the app is served by its own server, with keys, and there is a connection. */
export async function aiStatus(): Promise<AiStatus> {
  if (!navigator.onLine) return OFF
  try {
    const r = await fetch(api('status'), { signal: AbortSignal.timeout(6000) })
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return OFF
    const s = await r.json()
    return { ideas: s.ideas === true, drawings: s.drawings === true }
  } catch { return OFF }
}

export class CodeNeeded extends Error {}
async function post<T>(path: string, body: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(api(path), {
      method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(120_000),
      headers: { 'content-type': 'application/json', 'x-family-code': encodeURIComponent(getCode()) },
    })
  } catch { throw new Error("Couldn't reach the internet. Everything else still works offline.") }
  if (r.status === 401) throw new CodeNeeded('Enter your family code to use AI.')
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error ?? 'AI is having trouble right now. Try again in a minute.')
  return j as T
}
export const askIdeas = (c: Conditions, avoid: string[]) =>
  post<{ ideas: Idea[] }>('ideas', { place: c.place, region: c.region, habitats: c.habitats, season: c.season, snow: c.snow, avoid }).then((r) => r.ideas)
export const askDrawing = (name: string) => post<{ image: string }>('draw', { name }).then((r) => r.image)
