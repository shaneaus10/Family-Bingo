import type { Item } from './types'
import { ICONS, ICON_WORDS } from '../data/items'
import { CATALOG, norm } from './game'

/** Drawings made on this device, kept in memory so tiles render instantly. */
const drawn = new Map<string, string>()
export const rememberIcon = (id: string, data: string) => { drawn.set(id, data) }
export const customIconIds = () => [...drawn.keys()].map((k) => `custom:${k}`)
export const iconUrl = (icon: string) =>
  icon.startsWith('custom:') ? drawn.get(icon.slice(7)) ?? `${import.meta.env.BASE_URL}icons/binoculars.webp` : `${import.meta.env.BASE_URL}icons/${icon}.webp`

const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1')
const words = (s: string) => norm(s).split(' ').map(stem).filter((w) => w.length > 2)

/** Drawings that suit a name, best match first. */
export function matchIcons(name: string, custom: Item[] = []): string[] {
  const want = words(name)
  if (!want.length) return []
  const score = new Map<string, number>()
  const bump = (icon: string, text: string, pts: number) => {
    const have = words(text)
    let s = 0
    for (const w of want) {
      if (have.includes(w)) s += pts
      else if (w.length > 3 && have.some((h) => h.length > 3 && (h.startsWith(w) || w.startsWith(h)))) s += pts / 2
    }
    if (s) score.set(icon, Math.max(score.get(icon) ?? 0, s))
  }
  for (const i of [...CATALOG, ...custom]) bump(i.icon, i.name, 3)
  for (const i of ICONS) bump(i, `${i} ${ICON_WORDS[i] ?? ''}`, 2)
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([i]) => i)
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, bad) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = () => bad(new Error('That picture could not be opened.'))
    im.src = src
  })

/** Turn a black-on-white drawing into transparent ink, trimmed, so it sits on the paper like the rest. */
export async function toInk(src: string): Promise<string> {
  const im = await load(src)
  const k = Math.min(1, 640 / Math.max(im.width, im.height))
  const c = document.createElement('canvas')
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
  x.drawImage(im, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height)
  let [l, t, r, b] = [c.width, c.height, 0, 0]
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) / 255
    const a = Math.max(0, Math.min(1, (0.9 - lum) / 0.7))
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 26
    d.data[i + 3] = a * 255
    if (a > 0.3) {
      const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width)
      l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py)
    }
  }
  if (r <= l || b <= t) throw new Error('The drawing came back blank.')
  x.putImageData(d, 0, 0)
  const o = document.createElement('canvas'), s = Math.min(1, 340 / Math.max(r - l, b - t))
  o.width = Math.ceil((r - l + 1) * s); o.height = Math.ceil((b - t + 1) * s)
  o.getContext('2d')!.drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height)
  return o.toDataURL('image/png')
}

/** Shrink a phone photo so a whole trip's worth fits comfortably on the device. */
export async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const im = await load(url)
    const k = Math.min(1, 1280 / Math.max(im.width, im.height))
    const c = document.createElement('canvas')
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally { URL.revokeObjectURL(url) }
}
export { load as loadImage }
