import type { Bonus, Cell, Conditions, Item, Mix, Odds, Season, Trip } from './types'
import { CATALOG } from '../data/items'
import { PLACES, type Place } from '../data/places'

export const FREE = 12
export const SQUARES = 24
export const BONUS_COUNT = 7

export const LINES: number[][] = [
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
]

export const isMarked = (c: Cell) => !!c.free || !!c.foundAt
export const completedLines = (cells: Cell[]) => LINES.filter((l) => l.every((i) => isMarked(cells[i])))
export const isBlackout = (cells: Cell[]) => cells.every(isMarked)
export const foundCount = (cells: Cell[]) => cells.filter((c) => c.foundAt).length

export type Celebration =
  | { type: 'rare'; name: string; icon: string }
  | { type: 'bingo'; lines: number; total: number; left: number }
  | { type: 'blackout' }

/** What one newly circled square earns, in the order it should play. */
export function celebrationsFor(before: Cell[], after: Cell[], index: number): Celebration[] {
  if (isBlackout(after)) return [{ type: 'blackout' }]
  const out: Celebration[] = []
  const cell = after[index]
  if (cell.odds === 3) out.push({ type: 'rare', name: cell.name, icon: cell.icon })
  const total = completedLines(after).length, lines = total - completedLines(before).length
  if (lines > 0) out.push({ type: 'bingo', lines, total, left: SQUARES - foundCount(after) })
  return out
}

export function shuffle<T>(list: readonly T[], rnd = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const toCell = (i: Item): Cell => ({ itemId: i.id, name: i.name, icon: i.icon, odds: i.odds })
const freeCell = (): Cell => ({ itemId: 'free', name: 'Free Space', icon: '', odds: 1, free: true })

/** Lay 24 squares around the free center in a random order. */
export function layout(squares: Cell[]): Cell[] {
  const s = shuffle(squares)
  return [...s.slice(0, FREE), freeCell(), ...s.slice(FREE)]
}
/** New positions; anything already found stays found. */
export const reshuffle = (cells: Cell[]) => layout(cells.filter((c) => !c.free))

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const monthOf = (date: string) => Number(date.slice(5, 7))
export function seasonOf(date: string): Season {
  const m = monthOf(date)
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall'
}
export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

export function findPlace(text: string): Place | undefined {
  const t = norm(text)
  if (t.length < 3) return undefined
  return PLACES.find((p) => norm(p.name) === t) ?? PLACES.find((p) => t.startsWith(norm(p.name) + ' '))
}
export function likelySnow(date: string, place: Place | undefined, habitats: string[]): boolean {
  if (place) return place.snow.includes(monthOf(date))
  return seasonOf(date) === 'winter' && habitats.includes('mountain')
}

export function fits(i: Item, c: Conditions): boolean {
  if (i.off) return false
  if (i.madeFor && norm(i.madeFor) !== norm(c.place)) return false
  return (
    (!i.habitats.length || i.habitats.some((h) => c.habitats.includes(h))) &&
    (!i.seasons.length || i.seasons.includes(c.season)) &&
    (!i.regions.length || !c.region || i.regions.includes(c.region)) &&
    !(i.snow === 'needs' && !c.snow) &&
    !(i.snow === 'avoids' && c.snow)
  )
}

/** Favors squares that could only belong to this place and season. */
function weight(i: Item, c: Conditions) {
  let w = 1
  if (i.madeFor) w += 3
  if (i.snow === 'needs') w += 2
  if (i.regions.length) w += c.region ? 5 / (i.regions.length + 1) : 0
  if (i.habitats.length) w += 1.5 / i.habitats.length
  if (i.seasons.length === 1) w += 1.5
  return w
}
/** Best-fitting first, with enough chance that every board is different. */
export function rank(pool: Item[], c: Conditions, rnd = Math.random): Item[] {
  return pool.map((i) => ({ i, k: Math.pow(rnd(), 1 / weight(i, c)) })).sort((a, b) => b.k - a.k).map((x) => x.i)
}

const TARGETS: Record<Mix, Record<Odds, number>> = {
  easy: { 1: 18, 2: 5, 3: 1 },
  balanced: { 1: 14, 2: 7, 3: 3 },
  tricky: { 1: 8, 2: 10, 3: 6 },
}
const MIN_ANIMALS = 7
const MAX_ANIMALS = 11
const ANIMAL_TARGET: Record<Odds, number> = { 1: 3, 2: 3, 3: 1 }

/** The family's own changes to built-in squares, laid over the catalog so app updates still come through. */
export function buildLibrary(stored: Item[]): Item[] {
  const mine = new Map(stored.filter((i) => !i.custom).map((i) => [i.id, i]))
  return [...stored.filter((i) => i.custom), ...CATALOG.map((i) => {
    const m = mine.get(i.id)
    return m ? { ...i, odds: m.odds, seasons: m.seasons, off: m.off } : i
  })]
}

/** Fill up to 24 squares with the chosen mix of likely, harder and rare finds. */
export function balancedPick(pool: Item[], c: Conditions, keep: Item[] = [], mix: Mix = 'balanced', rnd = Math.random): Item[] {
  const TARGET = TARGETS[mix]
  const out = [...keep].slice(0, SQUARES)
  const taken = new Set(out.flatMap((i) => [i.id, norm(i.name)]))
  const candidates = rank(pool.filter((i) => fits(i, c) && !taken.has(i.id) && !taken.has(norm(i.name))), c, rnd)
  const count = (o: Odds) => out.filter((i) => i.odds === o).length
  const animals = () => out.filter((i) => i.kind === 'animal').length
  const add = (i: Item) => { if (!taken.has(i.id)) { out.push(i); taken.add(i.id) } }
  // Kids love the animals, so every board gets a good handful before anything else.
  for (const o of [3, 2, 1] as Odds[]) {
    let n = ANIMAL_TARGET[o]
    for (const i of candidates) if (n > 0 && animals() < MIN_ANIMALS && out.length < SQUARES && count(o) < TARGET[o] && i.kind === 'animal' && i.odds === o) { add(i); n-- }
  }
  for (const o of [3, 2, 1] as Odds[])
    for (const i of candidates) {
      if (out.length >= SQUARES || count(o) >= TARGET[o]) break
      if (i.odds === o && !(i.kind === 'animal' && animals() >= MAX_ANIMALS)) add(i)
    }
  // Small pools: fill whatever is left, easiest first unless they asked for a challenge.
  for (const i of [...candidates].sort((a, b) => (mix === 'tricky' ? b.odds - a.odds : a.odds - b.odds))) {
    if (out.length >= SQUARES) break
    add(i)
  }
  return out
}

type BonusRow = [string, string, string?, ('needs' | 'avoids')?]
/** name, habitat list, seasons, snow. The first group comes from the family's printed cards. */
const BONUS: BonusRow[] = [
  ['Bear Sign', 'mountain forest', 'spring summer fall', 'avoids'], ['Cougar Sign', 'mountain forest desert'], ['Bobcat', 'mountain forest desert'],
  ['Bighorn', 'mountain desert'], ['Goose', 'mountain water farm town'], ['Duck', 'mountain water farm town'], ['Turkey', 'mountain forest farm'],
  ['Lynx', 'mountain'], ['Ermine', 'mountain forest', '', 'needs'], ['Ptarmigan', 'mountain', '', 'needs'], ['Marmot', 'mountain', 'summer', 'avoids'],
  ['Mountain Goat', 'mountain', 'summer fall'], ['Porcupine', 'mountain forest'], ['Owl', 'mountain forest desert farm'], ['Badger', 'mountain desert farm'],
  ['Roadrunner', 'desert'], ['Tarantula', 'desert', 'summer fall', 'avoids'], ['Rattlesnake', 'desert', 'spring summer fall', 'avoids'], ['Kit Fox', 'desert'], ['Wild Horses', 'desert farm'],
  ['Jackrabbit', 'desert farm'], ['Dolphin', 'beach'], ['Sand Dollar', 'beach'], ["Shark's Tooth", 'beach'], ['Sea Turtle', 'beach'], ['Whale', 'beach'], ['Pelican', 'beach'], ['Sea Glass', 'beach'],
  ['Otter', 'water beach'], ['Snapping Turtle', 'water', 'spring summer', 'avoids'], ['Fireflies', 'forest farm', 'summer'], ['Double Rainbow', 'mountain forest desert water beach farm town', 'spring summer fall', 'avoids'],
  ['Shooting Star', 'mountain forest desert water beach farm town'], ['Fox', 'mountain forest farm town'],
]
export function bonusPick(c: Conditions, avoid: string[], rnd = Math.random): Bonus[] {
  const skip = new Set(avoid.map(norm))
  const ok = BONUS.filter(([n, h, s, snow]) =>
    !skip.has(norm(n)) && h.split(' ').some((x) => (c.habitats as string[]).includes(x)) &&
    (!s || s.includes(c.season)) && !(snow === 'needs' && !c.snow) && !(snow === 'avoids' && c.snow))
  const names = shuffle(ok, rnd).slice(0, BONUS_COUNT).map(([name]) => ({ name }))
  return [...names, { name: '' }] // the last line is a write-in, like the paper card
}

/** Turn a past board's squares back into items, even if one has since been deleted. */
export function itemsFromTrip(t: Trip, library: Item[]): Item[] {
  const by = new Map(library.map((i) => [i.id, i]))
  return t.cells.filter((c) => !c.free).map((c) => by.get(c.itemId) ?? {
    id: c.itemId, name: c.name, icon: c.icon, odds: c.odds, kind: 'thing', habitats: [], seasons: [], regions: [], custom: true,
  })
}

export function headerArt(c: Conditions): [string, string] {
  const h = c.habitats
  if (h.includes('beach')) return ['campervan', 'palm']
  if (h.includes('mountain')) return /camp/i.test(c.place) ? ['tent', 'rv'] : [c.snow ? 'cabin' : 'bronco', 'mountains']
  if (h.includes('desert')) return ['bronco', 'arch']
  if (h.includes('farm')) return ['tractor', 'barn']
  return ['tent', 'rv']
}

export const SEASON_LABEL: Record<Season, string> = { winter: 'Winter', spring: 'Spring', summer: 'Summer', fall: 'Fall' }
export const tripLabel = (t: Trip) => `${SEASON_LABEL[t.season]} ${t.date.slice(0, 4)}`
export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
export { CATALOG }
