import type { AnimalModel, AnimalSpeciesKey } from './index.js'

export type HornShape = 'lyre' | 'crescent' | 'short'
export type BreedPreset = 'steppe' | 'steppeDark' | 'whiteOx'

export interface HornOptions {
  /** A ready-made shape, or points per metre of horn: forward, up, outward. The last one is the tip. */
  shape?: HornShape | readonly (readonly [number, number, number])[]
  /** Metres. */
  length?: number
  /** Radius at the root in metres. */
  radius?: number
  colour?: number
  tip?: number
}
export interface BreedOptions {
  /** Colour of the coat as a hexadecimal number. Without it the coat stays as it is. */
  coat?: number
  /** Darker neck, shoulders and thighs. Needs `coat`. */
  quarters?: number
  horns?: boolean | HornOptions
}

export const hornShapes: Readonly<Record<HornShape, readonly (readonly [number, number, number])[]>>
export const breedPresets: Readonly<Record<BreedPreset, Readonly<BreedOptions>>>

/** Copy of a hoofed animal as another breed. It shares the material of the original and follows the same joints. */
export function deriveBreed<K extends AnimalSpeciesKey>(model: AnimalModel<K>, breed?: BreedPreset | BreedOptions): AnimalModel<K>
/** Release the geometry of one derived copy, after its groups. */
export function disposeBreed(model: AnimalModel): void
