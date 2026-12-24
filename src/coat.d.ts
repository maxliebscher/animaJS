import type { AnimalModel, AnimalSpeciesKey } from './index.js'

export type CoatKey = 'cow' | 'simmental-cow' | 'highland-cow' | 'bull' | 'calf' | 'water-buffalo' | 'brown-swiss' | 'angus'
  | 'galloway' | 'limousin' | 'jersey' | 'simmental-calf' | 'highland-calf' | 'buffalo-calf'
export type CoatName = 'red-hill' | 'red-pied' | 'yellow' | 'dun-grey' | 'black'

/** Colours as hexadecimal numbers. */
export interface CoatTones {
  /** The middle of the coat. */
  main: number
  /** Shaded parts, legs and markings. Derived from `main` if omitted. */
  dark?: number
  /** Belly, topline or the white patches of a pied breed. Derived from `main` if omitted. */
  light?: number
  /** Bare skin around the nostrils. Follows the coat if omitted. */
  muzzle?: number
}

/** Models that can be repainted. */
export const coatKeys: readonly CoatKey[]
/** Ready-made coats. */
export const coatTones: Readonly<Record<CoatName, Readonly<Required<CoatTones>>>>

/** Copy of a bovine in other colours. It shares the material of the original and follows the same joints. */
export function repaintCoat<K extends CoatKey & AnimalSpeciesKey>(model: AnimalModel<K>, coat?: CoatName | CoatTones): AnimalModel<K>
/** Release the geometry of one repainted copy, after its groups. */
export function disposeCoat(model: AnimalModel): void
