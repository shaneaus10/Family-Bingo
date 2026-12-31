import type { Habitat, Region } from '../lib/types'

export interface Place {
  name: string
  region: Region
  habitats: Habitat[]
  /** Months (1-12) that usually have snow on the ground. */
  snow: number[]
}

const LONG = [11, 12, 1, 2, 3, 4]
const MID = [12, 1, 2, 3]
const SHORT = [1, 2]
const p = (name: string, region: Region, habitats: Habitat[], snow: number[] = []): Place => ({ name, region, habitats, snow })

/** Works offline. Anywhere not listed just asks "what's it like there?" */
export const PLACES: Place[] = [
  p('Lake City', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p("Williams Creek Campground", 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Pagosa Springs', 'rockies', ['mountain', 'forest', 'water'], MID),
  p('Creede', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Ouray', 'rockies', ['mountain', 'forest'], LONG),
  p('Silverton', 'rockies', ['mountain', 'forest'], LONG),
  p('Telluride', 'rockies', ['mountain', 'forest', 'town'], LONG),
  p('Durango', 'rockies', ['mountain', 'forest', 'water'], MID),
  p('Gunnison', 'rockies', ['mountain', 'water', 'farm'], LONG),
  p('Crested Butte', 'rockies', ['mountain', 'forest'], LONG),
  p('Breckenridge', 'rockies', ['mountain', 'forest', 'town'], LONG),
  p('Estes Park', 'rockies', ['mountain', 'forest', 'water'], MID),
  p('Rocky Mountain National Park', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Great Sand Dunes', 'rockies', ['mountain', 'desert'], MID),
  p('Mesa Verde', 'southwest', ['desert', 'mountain'], MID),
  p('Yellowstone', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Grand Teton', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Glacier National Park', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Moab', 'southwest', ['desert'], []),
  p('Arches National Park', 'southwest', ['desert'], []),
  p('Zion', 'southwest', ['desert'], []),
  p('Bryce Canyon', 'southwest', ['desert', 'forest'], MID),
  p('Monument Valley', 'southwest', ['desert'], []),
  p('Grand Canyon', 'southwest', ['desert', 'forest'], SHORT),
  p('Sedona', 'southwest', ['desert'], []),
  p('Santa Fe', 'southwest', ['desert', 'mountain', 'town'], SHORT),
  p('Taos', 'southwest', ['mountain', 'desert'], MID),
  p('Red River', 'rockies', ['mountain', 'forest', 'water'], LONG),
  p('Big Bend', 'southwest', ['desert', 'mountain'], []),
  p('Texas Hill Country', 'south', ['farm', 'water', 'forest'], []),
  p('Broken Bow', 'south', ['forest', 'water'], []),
  p('Port Aransas', 'south', ['beach'], []),
  p('Galveston', 'south', ['beach'], []),
  p('Gulf Shores', 'south', ['beach'], []),
  p('Destin', 'south', ['beach'], []),
  p('Great Smoky Mountains', 'south', ['mountain', 'forest', 'water'], SHORT),
  p('Lake Tahoe', 'california', ['mountain', 'forest', 'water'], LONG),
  p('Yosemite', 'california', ['mountain', 'forest', 'water'], MID),
  p('San Diego', 'california', ['beach', 'town'], []),
  p('Olympic National Park', 'northwest', ['forest', 'mountain', 'beach'], SHORT),
  p('Black Hills', 'plains', ['mountain', 'forest'], MID),
  p('Maui', 'tropics', ['beach'], []),
]

export const HABITATS: { id: Habitat; label: string; icon: string }[] = [
  { id: 'mountain', label: 'Mountains', icon: 'mountains' },
  { id: 'forest', label: 'Forest', icon: 'pinetree' },
  { id: 'water', label: 'Lake or river', icon: 'canoe' },
  { id: 'desert', label: 'Desert', icon: 'cactus' },
  { id: 'beach', label: 'Beach', icon: 'seashell' },
  { id: 'farm', label: 'Farm country', icon: 'barn' },
  { id: 'town', label: 'Town', icon: 'gaspump' },
]

export const REGIONS: { id: Region; label: string }[] = [
  { id: 'rockies', label: 'Rocky Mountains' },
  { id: 'southwest', label: 'Southwest' },
  { id: 'northwest', label: 'Pacific Northwest or Alaska' },
  { id: 'california', label: 'California' },
  { id: 'plains', label: 'Great Plains' },
  { id: 'midwest', label: 'Midwest' },
  { id: 'south', label: 'South and Gulf Coast' },
  { id: 'northeast', label: 'Northeast' },
  { id: 'tropics', label: 'Tropics' },
]
