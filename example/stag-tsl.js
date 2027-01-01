// The r185 TSL entry omits this named export. The WebGPU namespace
// exposes the same node that the standard lighting model writes.
import {TSL} from 'three/webgpu'
export * from 'three/tsl'
export const {specularColorBlended}=TSL
