import type { Signal } from './signals'
import { signals as STATIC_SIGNALS } from './signals'

// Re-export the curated static array so it can be used
// both as backend fallback seed and as frontend fallback.
export { STATIC_SIGNALS }
export type { Signal }

