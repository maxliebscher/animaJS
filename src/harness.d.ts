import type { AnimalModel, AnimalSpeciesKey } from './index.js'

export type HarnessKey = 'horse' | 'grey-horse' | 'draft-horse' | 'pony' | 'donkey' | 'haflinger' | 'friesian' | 'mule'
export type HarnessPart = 'halter' | 'bridle' | 'collar' | 'girth' | 'saddle' | 'breeching' | 'traces' | 'reins'
export type HarnessSet = 'halter' | 'bridle' | 'shafts' | 'pole'

/** Models that can wear a harness. */
export const harnessKeys: readonly HarnessKey[]
/** The parts of each ready-made set. */
export const harnessSets: Readonly<Record<HarnessSet, readonly HarnessPart[]>>

export interface HarnessOptions {
  /** A ready-made set or a list of parts. Defaults to 'shafts'. */
  set?: HarnessSet | readonly HarnessPart[]
  /** Colours as hexadecimal numbers. */
  leather?: number
  metal?: number
  /** Collar and saddle pad. */
  pad?: number
  /** Plates beside the eyes of a bridle. Defaults to true. */
  blinkers?: boolean
  /** Rear ends of the traces and reins in model space: forward, up and half the distance between the two, in metres. */
  traceEnd?: readonly [number, number, number]
  reinEnd?: readonly [number, number, number]
}

/** Copy of an equid wearing tack. It shares the material of the original and follows the same joints. */
export function addHarness<K extends HarnessKey & AnimalSpeciesKey>(model: AnimalModel<K>, options?: HarnessOptions): AnimalModel<K>
/** Release the geometry of one harnessed copy, after its groups. */
export function disposeHarness(model: AnimalModel): void
