import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Item, Trip } from './types'

export interface Photo { id: string; data: string }
export interface Icon { id: string; data: string }

interface Schema extends DBSchema {
  trips: { key: string; value: Trip }
  items: { key: string; value: Item }
  icons: { key: string; value: Icon }
  photos: { key: string; value: Photo }
}
const STORES = ['trips', 'items', 'icons', 'photos'] as const

let conn: Promise<IDBPDatabase<Schema>> | undefined
const db = () =>
  (conn ??= openDB<Schema>('family-bingo', 1, {
    upgrade(d) { for (const s of STORES) d.createObjectStore(s, { keyPath: 'id' }) },
  }))

export const loadTrips = async () => (await (await db()).getAll('trips')).sort((a, b) => b.createdAt - a.createdAt)
export const saveTrip = async (t: Trip) => { await (await db()).put('trips', t) }
export async function deleteTrip(t: Trip) {
  const d = await db()
  const tx = d.transaction(['trips', 'photos'], 'readwrite')
  for (const x of [...t.cells, ...t.bonus]) if (x.photoId) tx.objectStore('photos').delete(x.photoId)
  tx.objectStore('trips').delete(t.id)
  await tx.done
}
export const loadItems = async () => (await db()).getAll('items')
export const saveItem = async (i: Item) => { await (await db()).put('items', i) }
export const deleteItem = async (id: string) => { await (await db()).delete('items', id) }
export const loadIcons = async () => (await db()).getAll('icons')
export const saveIcon = async (i: Icon) => { await (await db()).put('icons', i) }
export const getPhoto = async (id: string) => (await (await db()).get('photos', id))?.data
export const savePhoto = async (p: Photo) => { await (await db()).put('photos', p) }
export const deletePhoto = async (id: string) => { await (await db()).delete('photos', id) }

export async function exportBackup(): Promise<Blob> {
  const d = await db()
  const out: Record<string, unknown> = { app: 'family-bingo', version: 1 }
  for (const s of STORES) out[s] = await d.getAll(s)
  return new Blob([JSON.stringify(out)], { type: 'application/json' })
}
/** Adds the backup to what is already here; matching records are replaced. */
export async function importBackup(text: string): Promise<number> {
  let data: Record<string, unknown>
  try { data = JSON.parse(text) } catch { throw new Error("That file isn't a Family Bingo backup.") }
  if (data?.app !== 'family-bingo' || !STORES.every((s) => Array.isArray(data[s]) && (data[s] as { id?: unknown }[]).every((r) => typeof r?.id === 'string')))
    throw new Error("That file isn't a Family Bingo backup.")
  const tx = (await db()).transaction(STORES, 'readwrite')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const s of STORES) for (const r of data[s] as any[]) tx.objectStore(s).put(r)
  await tx.done
  return (data.trips as unknown[]).length
}
