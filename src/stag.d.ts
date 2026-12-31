import type { Group, Matrix4, SkinnedMesh, Vector3 } from 'three'
import type { AnimalModel, InsectFrame, InsectSurface } from './index.js'

export const drinkingDuration: number
export const redStag: Readonly<{
  key: 'red-stag'
  name: string
  latin: string
  kind: 'mammal'
  motion: 'drinking'
  /** Height at the withers in the bind pose, excluding guard hairs, in metres. */
  height: number
  duration: number
}>

export interface StagMotionOptions {
  /** Static bank in metres. The initial heading is the surface's forward axis. */
  ground?: InsectSurface
  /** Horizontal water plane in world metres. Defaults to -0.035. */
  waterHeight?: number
}

export interface StagOptions extends StagMotionOptions {
  /** A borrowed red-deer model with a distant level or the far-only model. */
  far?: AnimalModel<'red-deer'>
}

/** Additive offsets in radians. Positive yaw turns towards local +Z. */
export interface StagControls {
  headYaw?: number
  headPitch?: number
  leftEar?: number
  rightEar?: number
  gazeYaw?: number
  gazePitch?: number
}

export interface StagContact extends InsectFrame {
  planted: boolean
  swing: number
  /** The sole in the rest pose. */
  sole: Vector3
  /** Posed joint centres in the animal's local frame, proximal to distal. */
  joints: readonly Vector3[]
}

export interface StagPose extends InsectFrame {
  seconds: number
  matrix: Matrix4
  skin: readonly Matrix4[]
  /** World contacts in left fore, right fore, left hind, right hind order. */
  paws: readonly StagContact[]
  /** World-space poll and lip. */
  head: Vector3
  muzzle: Vector3
  lift: number
  blink: number
  /** Animated muzzle wetness from 0 to 1. */
  wet: number
  jaw: number
  headPitch: number
  headYaw: number
}

export interface StagLevel {
  mesh: SkinnedMesh
  /** Indexed triangles, including hair. The droplet instances are separate. */
  triangles: number
  /** Resident index and vertex arrays only. */
  bytes: number
}

export type DrinkingClip = (seconds: number, controls?: StagControls) => StagPose
export interface RedStag {
  readonly key: 'red-stag'
  readonly root: Group
  readonly level: number
  readonly levels: readonly StagLevel[]
  readonly pose: StagPose
  /** Updates the mesh and returns a borrowed pose. */
  drinking: DrinkingClip
  setLevel(index: 0 | 1 | 2 | 3): void
  dispose(): void
}

/** Pose-only sampler. The result and all nested values are reused. */
export function makeStagMotion(options?: StagMotionOptions): DrinkingClip
export function makeRedStag(options?: StagOptions): RedStag
