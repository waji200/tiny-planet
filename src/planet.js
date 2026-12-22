import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice, noise, tidy } from './random.js'

/**
 * @typedef {{ kind: string, sky: string, deep: string, sea: string, beach: string, land: string, high: string, rock: string, snow: string, trees: string[], trunk: string, roof: string }} Climate
 * @typedef {{ name: string, kind: string, sea: number, trees: number, houses: number, mountains: number, moons: number, ring: boolean }} Facts
 */

/** @type {Climate[]} */
export const CLIMATES = [
  { kind: 'meadow', sky: '#f7d9b0', deep: '#2f7f93', sea: '#4aa9b0', beach: '#f4dfa6', land: '#8fbf5a', high: '#5f9a52', rock: '#a08a78', snow: '#fffaf0', trees: ['#3f7d4a', '#5b9a4c', '#d9853b'], trunk: '#7a5238', roof: '#d9543f' },
  { kind: 'autumn', sky: '#b9d7dc', deep: '#28566b', sea: '#3d7f8f', beach: '#e9cf9c', land: '#d6a24a', high: '#b5642f', rock: '#86705f', snow: '#fdf3e4', trees: ['#c8502d', '#e08a2e', '#8f3a2b'], trunk: '#5c3d2c', roof: '#33566b' },
  { kind: 'winter', sky: '#aebfe0', deep: '#355a8a', sea: '#6f9ecb', beach: '#d9e4ee', land: '#f1f5f8', high: '#d5e2ec', rock: '#7e8ba0', snow: '#ffffff', trees: ['#2f5d5a', '#3f7468', '#5a8a7a'], trunk: '#5b4a45', roof: '#c8453c' },
  { kind: 'desert', sky: '#f2b48c', deep: '#1f7a78', sea: '#39a79a', beach: '#f6dba4', land: '#e8b067', high: '#d38a4c', rock: '#b3623f', snow: '#f8e6c9', trees: ['#4f8a4b', '#6fa04e', '#3f7350'], trunk: '#8c5f3a', roof: '#f7f1e3' },
  { kind: 'candy', sky: '#cfe8e0', deep: '#7a5cb8', sea: '#a98be0', beach: '#ffe9c9', land: '#ff9fb2', high: '#f2708f', rock: '#c9577d', snow: '#fff6ea', trees: ['#58c2a8', '#8bd8b8', '#ffd166'], trunk: '#a35a7a', roof: '#ffd166' },
  { kind: 'ember', sky: '#4a3550', deep: '#c8391f', sea: '#ff7a2f', beach: '#5d4a55', land: '#6d5a66', high: '#4f4250', rock: '#3a3040', snow: '#e8d9d0', trees: ['#8a6f86', '#a5586a', '#5d4f6b'], trunk: '#2f2735', roof: '#ffc65c' },
]

const pick = (/** @type {() => number} */ r, /** @type {any[]} */ list) => list[Math.floor(r() * list.length)]

/** Paint every corner of a shape in one color, or in one for each triangle. @param {THREE.BufferGeometry} g @param {(face: number) => THREE.Color} color */
function paint(g, color) {
  const n = g.attributes.position.count
  const colors = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) color(Math.floor(i / 3)).toArray(colors, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}
/** Loose triangles without texture coordinates, so that everything can be one mesh. @param {THREE.BufferGeometry} g */
function loose(g) {
  const out = g.index ? g.toNonIndexed() : g
  if (out !== g) g.dispose()
  out.deleteAttribute('uv')
  out.computeVertexNormals()
  return out
}
const flat = (/** @type {THREE.BufferGeometry} */ g, /** @type {string} */ hex) => { const c = new THREE.Color(hex); return paint(loose(g), () => c) }

/** Stand something up on the ground at a point. @param {THREE.BufferGeometry} g @param {THREE.Vector3} at @param {number} size @param {number} turn */
function stand(g, at, size, turn) {
  const up = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), at.clone().normalize())
  const m = new THREE.Matrix4().compose(at, up.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn)), new THREE.Vector3(size, size, size))
  return g.clone().applyMatrix4(m)
}

/**
 * The planet that belongs to a name. The same name always gives the same one.
 * @param {string} name
 * @param {{ detail?: number }} [options] detail: how many triangles, 24 unless you say so
 */
export function planet(name, { detail = 24 } = {}) {
  const word = tidy(name)
  const r = dice(word)
  /** @type {Climate} */
  const climate = pick(r, CLIMATES)
  const wave = noise(r)
  const rough = 1.1 + r() * 1.1
  const height = 0.16 + r() * 0.16
  const want = 0.3 + r() * 0.4 // how much of it is sea
  const poles = climate.kind === 'desert' || climate.kind === 'ember' ? 2 : 0.8 + r() * 0.12

  const raw = new THREE.IcosahedronGeometry(1, detail)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const ball = mergeVertices(raw, 1e-4)
  raw.dispose()
  const spots = /** @type {THREE.BufferAttribute} */ (ball.attributes.position)
  const v = new THREE.Vector3()
  const ups = Float32Array.from({ length: spots.count }, (_, i) => {
    v.fromBufferAttribute(spots, i)
    const base = wave(v.x * rough, v.y * rough, v.z * rough)
    const ridge = 1 - Math.abs(wave(v.x * 2.4 + 40, v.y * 2.4, v.z * 2.4, 3)) * 2.6
    return base + Math.max(0, base) * Math.max(0, ridge) * 1.1
  })
  // The sea stands where it covers exactly as much as we want.
  const level = [...ups].sort((a, b) => a - b)[Math.floor(ups.length * want)]
  const top = Math.max(...ups) - level
  /** Height above the sea, from 0 to 1 on land and below 0 in the water. */
  const above = ups.map((u) => (u - level) / top)
  for (let i = 0; i < spots.count; i++) {
    v.fromBufferAttribute(spots, i)
    const a = above[i]
    const lift = a > 0 ? 0.012 + a ** 1.35 * height : Math.max(a * 0.25, -0.09)
    spots.setXYZ(i, ...v.multiplyScalar(1 + lift).toArray())
  }

  const index = /** @type {THREE.BufferAttribute} */ (ball.index)
  const color = Object.fromEntries(Object.entries(climate).filter(([k]) => k !== 'kind' && k !== 'trees').map(([k, hex]) => [k, new THREE.Color(/** @type {string} */ (hex))]))
  const count = { sea: 0, high: 0, all: index.count / 3 }
  /** @type {{ at: THREE.Vector3, a: number, slope: number }[]} */
  const ground = []
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const shades = Array.from({ length: count.all }, (_, f) => {
    const ids = [0, 1, 2].map((k) => index.getX(f * 3 + k))
    const a = (above[ids[0]] + above[ids[1]] + above[ids[2]]) / 3
    A.fromBufferAttribute(spots, ids[0]); B.fromBufferAttribute(spots, ids[1]); C.fromBufferAttribute(spots, ids[2])
    const at = A.clone().add(B).add(C).divideScalar(3)
    const slope = 1 - B.sub(A).cross(C.sub(A)).normalize().dot(at.clone().normalize())
    if (a <= 0) count.sea++
    if (a > 0.6) count.high++
    ground.push({ at, a, slope })
    const cold = Math.abs(at.clone().normalize().y) + a * 0.12
    const base = a <= 0 ? color.beach : cold > poles ? color.snow : a < 0.06 ? color.beach : a < 0.34 ? color.land : a < 0.56 ? color.high : a < 0.78 ? color.rock : color.snow
    const c = base.clone()
    return c.offsetHSL(0, 0, (r() - 0.5) * 0.045)
  })
  const land = paint(loose(ball), (f) => shades[f])

  // Trees where it's green and not steep, in woods and not spread like salt. Houses near the beach.
  const tree = [
    (/** @type {string} */ hex) => mergeGeometries([flat(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 5).translate(0, 0.2, 0), climate.trunk), flat(new THREE.ConeGeometry(0.5, 0.8, 6).translate(0, 0.75, 0), hex), flat(new THREE.ConeGeometry(0.38, 0.7, 6).translate(0, 1.15, 0), hex)]),
    (/** @type {string} */ hex) => mergeGeometries([flat(new THREE.CylinderGeometry(0.09, 0.13, 0.7, 5).translate(0, 0.3, 0), climate.trunk), flat(new THREE.IcosahedronGeometry(0.52, 0).translate(0, 0.95, 0), hex)]),
    (/** @type {string} */ hex) => mergeGeometries([flat(new THREE.CylinderGeometry(0.06, 0.12, 1.1, 5).translate(0, 0.5, 0), climate.trunk), ...[0, 1, 2, 3, 4, 5].map((i) => flat(new THREE.ConeGeometry(0.16, 0.8, 3).scale(1, 1, 0.3).translate(0, 0.4, 0).rotateX(2).translate(0, 1.05, 0).rotateY((i / 6) * Math.PI * 2), hex))]),
  ][climate.kind === 'winter' ? 0 : climate.kind === 'desert' ? 2 : Math.floor(r() * 2)]
  const shapes = climate.trees.map(tree)
  const house = mergeGeometries([
    flat(new THREE.BoxGeometry(0.9, 0.6, 0.7).translate(0, 0.3, 0), '#fbf3e4'),
    flat(new THREE.ConeGeometry(0.78, 0.55, 4).rotateY(Math.PI / 4).translate(0, 0.86, 0), climate.roof),
    flat(new THREE.BoxGeometry(0.2, 0.32, 0.04).translate(0, 0.16, 0.36), climate.trunk),
  ])
  const parts = []
  const facts = { name: name.trim(), kind: climate.kind, sea: Math.round((count.sea / count.all) * 100), trees: 0, houses: 0, mountains: 0, moons: 0, ring: false }
  const village = 1 + Math.floor(r() * 14)
  const woods = 0.02 + r() * 0.16
  const most = Math.round(140 + r() * 320)
  /** @type {THREE.Vector3[]} */
  const homes = []
  const order = ground.map((g, i) => ({ ...g, key: Math.imul(i + 1, 2654435761) >>> 0 })).sort((a, b) => a.key - b.key)
  for (const g of order) {
    const n = g.at.clone().normalize()
    if (g.a > 0.03 && g.a < 0.16 && g.slope < 0.03 && homes.length < village && Math.abs(n.y) < 0.75 && !homes.some((h) => h.distanceTo(n) < 0.12) && r() < 0.2) {
      homes.push(n)
      parts.push(stand(house, g.at, 0.06, r() * 6.3))
    } else if (facts.trees < most && g.a > 0.07 && g.a < 0.5 && g.slope < 0.12 && Math.abs(n.y) < poles && wave(n.x * 3 + 9, n.y * 3, n.z * 3, 2) > 0.12 - woods && !homes.some((h) => h.distanceTo(n) < 0.07)) {
      parts.push(stand(pick(r, shapes), g.at, 0.05 + r() * 0.035, r() * 6.3))
      facts.trees++
    }
  }
  facts.houses = homes.length
  facts.mountains = peaks(ground)
  for (const s of [...shapes, house]) s.dispose()

  const group = new THREE.Group()
  group.name = `Planet ${facts.name}`
  const matte = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 })
  /** @param {string} label @param {THREE.BufferGeometry} g @param {THREE.Material} [m] */
  const add = (label, g, m = matte()) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.name = label
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  add('Land', land)
  const water = new THREE.IcosahedronGeometry(1.004, Math.round(detail * 0.7))
  const glow = climate.kind === 'ember'
  const sea = add('Sea', loose(water), new THREE.MeshStandardMaterial({ color: climate.sea, flatShading: true, roughness: glow ? 0.6 : 0.25, metalness: 0, transparent: !glow, opacity: glow ? 1 : 0.86, ...(glow ? { emissive: climate.deep, emissiveIntensity: 0.9 } : {}) }))
  sea.castShadow = false
  if (parts.length) { add('Trees and houses', mergeGeometries(parts)); for (const p of parts) p.dispose() }

  const clouds = []
  const puffs = 5 + Math.floor(r() * 8)
  for (let i = 0; i < puffs; i++) {
    const at = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.8, r() * 2 - 1).normalize().multiplyScalar(1.34 + r() * 0.1)
    const puff = mergeGeometries([[0, 0, 0.1], [0.1, -0.012, 0.075], [-0.1, -0.015, 0.07], [0.02, 0.02, 0.07]].map(([x, y, s]) => flat(new THREE.IcosahedronGeometry(s, 1).scale(1, 0.62, 0.85).translate(x, y, (r() - 0.5) * 0.06), glow ? '#8d7f8a' : '#ffffff')))
    clouds.push(stand(puff, at, 0.8 + r() * 0.7, r() * 6.3))
    puff.dispose()
  }
  add('Clouds', mergeGeometries(clouds), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }))
  for (const c of clouds) c.dispose()

  facts.moons = [0, 1, 1, 1, 2, 3][Math.floor(r() * 6)]
  for (let i = 0; i < facts.moons; i++) {
    const size = 0.09 + r() * 0.1
    const stone = loose(new THREE.IcosahedronGeometry(size, 1))
    const c = new THREE.Color(pick(r, ['#e9dcc3', '#cfc6d6', '#e3b98f', '#d5dde0']))
    const moon = add(`Moon ${i + 1}`, paint(stone, () => c.clone().offsetHSL(0, 0, (r() - 0.5) * 0.06)))
    const angle = r() * 6.3
    moon.position.set(Math.cos(angle) * (1.8 + i * 0.35), (r() - 0.5) * 0.8, Math.sin(angle) * (1.8 + i * 0.35))
    moon.userData = { radius: 1.8 + i * 0.35, angle, speed: 0.22 / (i + 1), y: moon.position.y }
  }
  facts.ring = r() < 0.22
  if (facts.ring) {
    const bits = []
    const tint = climate.trees.map((h) => new THREE.Color(h).lerp(new THREE.Color('#fff3dc'), 0.45))
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2
      const d = 1.62 + r() * 0.26
      const bit = loose(new THREE.TetrahedronGeometry(0.012 + r() ** 3 * 0.03, 0).rotateX(r() * 6).rotateY(r() * 6).translate(Math.cos(a) * d, (r() - 0.5) * 0.025, Math.sin(a) * d))
      const c = pick(r, tint)
      bits.push(paint(bit, () => c))
    }
    const ring = add('Ring', mergeGeometries(bits))
    ring.rotation.set(0.35 + r() * 0.3, 0, 0.15)
    for (const b of bits) b.dispose()
  }
  group.rotation.z = 0.2
  return { group, climate, facts }
}

/** High places that are apart from each other. @param {{ at: THREE.Vector3, a: number }[]} ground */
function peaks(ground) {
  /** @type {THREE.Vector3[]} */
  const found = []
  for (const g of ground.filter((g) => g.a > 0.6).sort((a, b) => b.a - a.a)) if (!found.some((p) => p.distanceTo(g.at) < 0.32)) found.push(g.at)
  return found.length
}

/** Free everything it holds on the graphics card. @param {THREE.Object3D} group */
export function dispose(group) {
  group.traverse((o) => {
    const mesh = /** @type {THREE.Mesh} */ (o)
    mesh.geometry?.dispose()
    for (const m of [mesh.material].flat()) m?.dispose()
  })
}

/** What there is to say about it. @param {Facts} f */
export function describe(f) {
  const n = (/** @type {number} */ x, /** @type {string} */ one, many = `${one}s`) => (x === 0 ? `no ${many}` : `${x} ${x === 1 ? one : many}`)
  const around = [f.moons ? n(f.moons, 'moon') : '', f.ring ? 'a ring' : ''].filter(Boolean).join(' and ')
  return `${n(f.mountains, 'mountain')}, ${n(f.trees, 'tree')} and ${n(f.houses, 'house')}. ${f.sea}% ${f.kind === 'ember' ? 'lava' : 'sea'}.${around ? ` With ${around}.` : ' No moon.'}`.replace(/^./, (c) => c.toUpperCase())
}
