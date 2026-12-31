import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  balancedPick, bonusPick, buildLibrary, CATALOG, celebrationsFor, completedLines, findPlace, fits, FREE, itemsFromTrip, layout, likelySnow, reshuffle, seasonOf, SQUARES, toCell,
} from '../src/lib/game'
import type { Cell, Conditions, Trip } from '../src/lib/types'
import { PLACES } from '../src/data/places'

const at = (name: string, date: string): Conditions => {
  const p = findPlace(name)!
  return { place: p.name, region: p.region, habitats: p.habitats, season: seasonOf(date), snow: likelySnow(date, p, p.habitats) }
}
const names = (c: Conditions) => CATALOG.filter((i) => fits(i, c)).map((i) => i.name)
const board = (): Cell[] => layout(balancedPick(CATALOG, at('Lake City', '2026-12-31')).map(toCell)).map((c) => ({ ...c, odds: 1 }))
const mark = (cells: Cell[], ...n: number[]) => cells.map((c, i) => (n.includes(i) && !c.free ? { ...c, foundAt: 1 } : c))

describe('suggestions', () => {
  it('swaps summer water fun for ice in a Lake City winter', () => {
    const n = names(at('Lake City', '2026-12-31'))
    for (const x of ['Ice Fishing', 'Sledding', 'Ice Skating', 'Ice Waterfall', 'Moose', 'Animal Tracks']) expect(n).toContain(x)
    for (const x of ['Waterfall', 'Boat or Canoe', 'River Raft', 'Hummingbird', 'Wild Flowers', 'Rock Arch', 'Bear']) expect(n).not.toContain(x)
  })
  it('brings them back in summer', () => {
    const n = names(at('Lake City', '2026-07-04'))
    for (const x of ['Waterfall', 'Boat or Canoe', 'Hummingbird', 'Wild Flowers', 'Columbine']) expect(n).toContain(x)
    expect(n).not.toContain('Ice Fishing')
  })
  it('suggests arches and Jeeps in Moab, not dogwood', () => {
    const n = names(at('Moab', '2026-04-10'))
    for (const x of ['Rock Arch', 'Jeep', 'Cactus', 'Petroglyphs']) expect(n).toContain(x)
    for (const x of ['Dogwood Flower', 'Moose', 'Sledding', 'Seashell']) expect(n).not.toContain(x)
  })
  it('suggests dogwood only in spring where it grows', () => {
    expect(names(at('Great Smoky Mountains', '2026-04-10'))).toContain('Dogwood Flower')
    expect(names(at('Great Smoky Mountains', '2026-07-10'))).not.toContain('Dogwood Flower')
  })
  it('fills a balanced 24 for every known place in every season', () => {
    for (const p of PLACES) for (const m of ['01', '04', '07', '10']) {
      const c = at(p.name, `2026-${m}-15`), got = balancedPick(CATALOG, c), where = `${p.name} ${m}`
      expect(got.length, where).toBe(SQUARES)
      expect(new Set(got.map((i) => i.id)).size, where).toBe(SQUARES)
      expect(got.filter((i) => i.odds === 3).length, where).toBeLessThanOrEqual(3)
      expect(got.filter((i) => i.kind === 'animal').length, where).toBeGreaterThanOrEqual(5)
      expect(bonusPick(c, []).length, where).toBe(8)
    }
  })
  it('makes easy boards easier and tricky ones harder, everywhere', () => {
    const score = (c: Conditions, m: 'easy' | 'balanced' | 'tricky') => {
      const got = balancedPick(CATALOG, c, [], m)
      expect(new Set(got.map((i) => i.id)).size, `${c.place} ${m}`).toBe(SQUARES)
      return got.reduce((n, i) => n + i.odds, 0)
    }
    for (const p of PLACES) for (const m of ['01', '07']) {
      const c = at(p.name, `2026-${m}-15`)
      expect(score(c, 'easy'), p.name).toBeLessThan(score(c, 'balanced'))
      expect(score(c, 'balanced'), p.name).toBeLessThan(score(c, 'tricky'))
    }
  })
  it("respects the family's changes to a built-in square", () => {
    const moose = CATALOG.find((i) => i.id === 'moose')!, winter = at('Lake City', '2026-12-31')
    const lib = (patch: object) => buildLibrary([{ ...moose, name: 'Old name', ...patch }])
    const find = (l: typeof CATALOG) => l.filter((i) => i.id === 'moose')
    expect(find(lib({ odds: 1 }))).toMatchObject([{ name: 'Moose', odds: 1 }])
    expect(lib({}).length).toBe(CATALOG.length)
    expect(fits(find(lib({ off: true }))[0], winter)).toBe(false)
    expect(fits(find(lib({ seasons: ['summer'] }))[0], winter)).toBe(false)
    expect(find(buildLibrary([]))[0]).toEqual(moose)
  })
  it('has a drawing on file for every square', () => {
    for (const i of CATALOG) expect(existsSync(`public/icons/${i.icon}.webp`), i.name).toBe(true)
  })
  it('knows a place by its fuller name but does not guess', () => {
    expect(findPlace('lake city, colorado')?.name).toBe('Lake City')
    expect(findPlace('Lake')).toBeUndefined()
    expect(findPlace('Moabville')).toBeUndefined()
  })
  it('keeps every square when reusing a board', () => {
    const cells = board(), t = { cells } as Trip
    const again = balancedPick(CATALOG, at('Moab', '2026-04-10'), itemsFromTrip(t, CATALOG))
    expect(new Set(again.map((i) => i.id))).toEqual(new Set(cells.filter((c) => !c.free).map((c) => c.itemId)))
  })
})

describe('winning', () => {
  it('counts the free center in the lines through it', () => {
    expect(completedLines(mark(board(), 10, 11, 13, 14))).toHaveLength(1)
    expect(completedLines(mark(board(), 0, 6, 18, 24))).toHaveLength(1)
    expect(completedLines(mark(board(), 0, 1, 2, 3))).toHaveLength(0)
  })
  it('celebrates only the newly finished lines', () => {
    const one = mark(board(), 0, 1, 2, 3, 4), before = mark(one, 5, 6, 7, 8), after = mark(before, 9)
    expect(celebrationsFor(before, after, 9)).toEqual([{ type: 'bingo', lines: 1, total: 2, left: 14 }])
    expect(celebrationsFor(one, mark(one, 7), 7)).toEqual([])
  })
  it('celebrates two lines finished at once', () => {
    const before = mark(board(), 1, 2, 3, 4, 5, 10, 15, 20)
    expect(celebrationsFor(before, mark(before, 0), 0)).toEqual([{ type: 'bingo', lines: 2, total: 2, left: 15 }])
  })
  it('plays a rare sighting before the bingo, and only the finale on a blackout', () => {
    const before = mark(board(), 0, 1, 2, 3).map((c, i) => (i === 4 ? { ...c, odds: 3 as const } : c))
    expect(celebrationsFor(before, mark(before, 4), 4).map((c) => c.type)).toEqual(['rare', 'bingo'])
    const all = [...Array(25).keys()], almost = mark(board(), ...all.slice(1))
    expect(celebrationsFor(almost, mark(almost, 0), 0)).toEqual([{ type: 'blackout' }])
  })
  it('keeps finds when the board is reshuffled', () => {
    const a = mark(board(), 0, 1, 2), b = reshuffle(a), found = (x: Cell[]) => x.filter((c) => c.foundAt).map((c) => c.itemId).sort()
    expect(b).toHaveLength(25); expect(b[FREE].free).toBe(true); expect(found(b)).toEqual(found(a))
  })
})
