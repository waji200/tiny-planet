import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { describe, dispose, planet } from '../src/planet.js'
import { dice, noise, tidy } from '../src/random.js'

/** @param {THREE.Group} group */
const print = (group) => group.children.map((o) => {
  const { position, color } = /** @type {THREE.Mesh} */ (o).geometry.attributes
  let sum = 0
  for (let i = 0; i < position.count; i += 7) sum += position.getX(i) * (i % 13) + (color ? color.getX(i) : 0)
  return `${o.name} ${position.count} ${sum.toFixed(3)}`
})
const NAMES = ['waji200', 'Karachi', 'لاہور', '東京', 'a', '🌍', 'Mama', 'Grandpa Joe', 'x'.repeat(40), '1']

test('the same name is always the same planet', () => {
  assert.deepEqual(print(planet('Karachi').group), print(planet('  karachi ').group))
  assert.notDeepEqual(print(planet('Karachi').group), print(planet('Lahore').group))
  // Links that people shared have to keep working. If this fails, old links show another planet.
  assert.deepEqual(planet('waji200').facts, { name: 'waji200', kind: 'meadow', sea: 30, trees: 372, houses: 14, mountains: 10, moons: 3, ring: true })
})

test('every planet has land, sea and sound geometry', () => {
  for (const name of NAMES) {
    const { group, facts } = planet(name)
    assert.ok(facts.sea > 10 && facts.sea < 90, `${name}: ${facts.sea}% sea`)
    assert.ok(facts.trees > 0, `${name} has trees`)
    let triangles = 0
    group.traverse((o) => {
      const g = /** @type {THREE.Mesh} */ (o).geometry
      if (!g) return
      triangles += g.attributes.position.count / 3
      assert.ok(g.attributes.normal, o.name)
      assert.ok(/** @type {Float32Array} */ (g.attributes.position.array).every(Number.isFinite), `${name}: ${o.name}`)
    })
    assert.ok(triangles < 60_000, `${name}: ${triangles} triangles`)
    dispose(group)
  }
})

test('all the climates turn up', () => {
  const kinds = new Set(Array.from({ length: 80 }, (_, i) => planet(`name ${i}`, { detail: 6 }).facts.kind))
  assert.equal(kinds.size, 6)
})

test('dice and noise stay in range', () => {
  const r = dice('x')
  const values = Array.from({ length: 2000 }, r)
  assert.ok(values.every((v) => v >= 0 && v < 1))
  assert.ok(Math.abs(values.reduce((a, b) => a + b) / 2000 - 0.5) < 0.03)
  const n = noise(dice('y'))
  for (let i = 0; i < 500; i++) assert.ok(Math.abs(n(i * 0.37, i * 0.11, i * 0.73)) <= 1.1)
  assert.equal(tidy(' Wa  Ji '), 'wa ji')
})

test('says what is there', () => {
  const f = { name: 'x', kind: 'ember', sea: 40, trees: 1, houses: 0, mountains: 2, moons: 1, ring: true }
  assert.equal(describe(f), '2 mountains, 1 tree and no houses. 40% lava. With 1 moon and a ring.')
  assert.equal(describe({ ...f, moons: 0, ring: false, kind: 'meadow' }), '2 mountains, 1 tree and no houses. 40% sea. No moon.')
})
