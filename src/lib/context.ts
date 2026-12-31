import { createContext, useContext } from 'react'
import type { Item, Trip } from './types'
import type { View } from '../App'

export interface AppState {
  trips: Trip[]
  /** Squares the family added. */
  custom: Item[]
  /** Everything that can go on a board. */
  library: Item[]
  go: (v: View) => void
  putTrip: (t: Trip) => void
  dropTrip: (t: Trip) => void
  putItem: (i: Item) => void
  dropItem: (id: string) => void
  reload: () => Promise<void>
}
export const AppContext = createContext<AppState>(null!)
export const useApp = () => useContext(AppContext)
