export type Season = 'winter' | 'spring' | 'summer' | 'fall'
export type Habitat = 'mountain' | 'forest' | 'desert' | 'water' | 'beach' | 'farm' | 'town'
export type Region =
  | 'rockies' | 'southwest' | 'northwest' | 'california' | 'plains'
  | 'midwest' | 'south' | 'northeast' | 'tropics'
export type Kind = 'animal' | 'plant' | 'land' | 'fun' | 'sky' | 'thing'
/** 1 = you'll likely see it, 2 = keep looking, 3 = rare sighting */
export type Odds = 1 | 2 | 3
/** How hard a new board should be. */
export type Mix = 'easy' | 'balanced' | 'tricky'

export interface Item {
  id: string
  name: string
  /** Name of a drawing in public/icons. */
  icon: string
  kind: Kind
  odds: Odds
  /** Empty means anywhere. */
  habitats: Habitat[]
  seasons: Season[]
  regions: Region[]
  /** 'needs' only fits when there is snow; 'avoids' only fits when there isn't. */
  snow?: 'needs' | 'avoids'
  /** Left out of suggestions. Searching still finds it. */
  off?: boolean
  /** Set for items the family added. */
  custom?: boolean
  /** Place an item was made for, so it is suggested there again. */
  madeFor?: string
}

export interface Conditions {
  place: string
  region: Region | null
  habitats: Habitat[]
  season: Season
  snow: boolean
}

export interface Cell {
  itemId: string
  name: string
  icon: string
  odds: Odds
  free?: boolean
  foundAt?: number
  photoId?: string
}

export interface Bonus {
  name: string
  foundAt?: number
  photoId?: string
}

export interface Trip extends Conditions {
  id: string
  /** Local calendar date, YYYY-MM-DD. */
  date: string
  createdAt: number
  mix?: Mix
  cells: Cell[]
  bonus: Bonus[]
}
