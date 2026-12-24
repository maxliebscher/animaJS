import type { AnimalModel, AnimalSpeciesKey } from './index.js'

export type HornKey = 'cow' | 'angus' | 'galloway' | 'limousin'
export type HornShape = 'lyre' | 'crescent' | 'short'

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

/** Polled cattle that can wear horns. */
export const hornKeys: readonly HornKey[]
export const hornShapes: Readonly<Record<HornShape, readonly (readonly [number, number, number])[]>>

/** Copy of polled cattle with horns. It shares the material of the original and follows the same joints. */
export function addHorns<K extends HornKey & AnimalSpeciesKey>(model: AnimalModel<K>, options?: HornOptions): AnimalModel<K>
/** Release the geometry of one horned copy, after its groups. */
export function disposeHorns(model: AnimalModel): void
