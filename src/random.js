/** Numbers that are always the same for the same word. @param {string} word @returns {() => number} */
export function dice(word) {
  let h = 1779033703 ^ word.length
  for (let i = 0; i < word.length; i++) {
    h = Math.imul(h ^ word.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next()
  return next
}

/** "  Wäji " and "waji" are different planets, "Waji" and "waji" are the same one. @param {string} name */
export const tidy = (name) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')

/** Smooth 3D noise between -1 and 1. @param {() => number} random */
export function noise(random) {
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] }
  const at = (/** @type {number} */ i) => p[i & 255]
  const fade = (/** @type {number} */ t) => t * t * t * (t * (t * 6 - 15) + 10)
  const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t
  const grad = (/** @type {number} */ h, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const u = (h & 15) < 8 ? x : y
    const v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z
    return (h & 1 ? -u : u) + (h & 2 ? -v : v)
  }
  /** @param {number} x @param {number} y @param {number} z */
  const one = (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
    const [a, b, c] = [x - i, y - j, z - k]
    const [u, v, w] = [fade(a), fade(b), fade(c)]
    const corner = (/** @type {number} */ dx, /** @type {number} */ dy, /** @type {number} */ dz) => grad(at(at(at(i + dx) + j + dy) + k + dz), a - dx, b - dy, c - dz)
    return mix(
      mix(mix(corner(0, 0, 0), corner(1, 0, 0), u), mix(corner(0, 1, 0), corner(1, 1, 0), u), v),
      mix(mix(corner(0, 0, 1), corner(1, 0, 1), u), mix(corner(0, 1, 1), corner(1, 1, 1), u), v), w)
  }
  /** Several layers, each finer and weaker. @param {number} x @param {number} y @param {number} z @param {number} [layers] */
  return (x, y, z, layers = 4) => {
    let [sum, size, all] = [0, 1, 0]
    for (let l = 0; l < layers; l++) {
      const f = 2 ** l
      sum += one(x * f + l * 17.1, y * f - l * 9.7, z * f + l * 3.3) * size
      all += size
      size *= 0.5
    }
    return sum / all
  }
}
