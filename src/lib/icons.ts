import type { Item } from './types'
import { ICONS, ICON_WORDS } from '../data/items'
import { CATALOG, norm } from './game'

export const iconUrl = (icon: string) => `${import.meta.env.BASE_URL}icons/${icon}.webp`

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
