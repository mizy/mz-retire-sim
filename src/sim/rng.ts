import type { RandomSource } from './types'

/**
 * 可复现 PRNG（mulberry32）。
 *
 * 蒙特卡洛阶段必须使用这里的随机源，禁止使用 Math.random：
 * 同一 seed + 同一输入 → 逐路径一致的结果。
 */
export function createSeededRng(seed: number): RandomSource {
  let state = seed >>> 0
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
  }
}

/**
 * 标准正态抽样（Box–Muller）。
 *
 * 每次调用消耗 1–2 个均匀随机数；缓存 spare 值，保证同一随机源下结果稳定。
 */
export function createGaussianSampler(rng: RandomSource): () => number {
  let spare: number | null = null
  return () => {
    if (spare !== null) {
      const value = spare
      spare = null
      return value
    }

    let u = 0
    let v = 0
    while (u === 0) {
      u = rng.next()
    }
    while (v === 0) {
      v = rng.next()
    }

    const magnitude = Math.sqrt(-2 * Math.log(u))
    spare = magnitude * Math.sin(2 * Math.PI * v)
    return magnitude * Math.cos(2 * Math.PI * v)
  }
}

/**
 * 从主 seed 派生独立子流（如 finance / health）。
 *
 * spec §3.3 要求财务流与健康流使用不同子流：改健康参数不影响财务结果。
 */
export function deriveStreamSeed(seed: number, stream: string): number {
  let hash = seed >>> 0
  for (let i = 0; i < stream.length; i += 1) {
    hash ^= stream.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}
