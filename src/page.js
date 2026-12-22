import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { describe, dispose, planet } from './planet.js'
import { tidy } from './random.js'

const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id))
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(2, devicePixelRatio))
renderer.shadowMap.enabled = true
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enablePan = false
controls.enableDamping = true
controls.minDistance = 3.4
controls.maxDistance = 14

const sun = new THREE.DirectionalLight('#fff1d8', 3.4)
sun.position.set(-3.2, 3.4, 4)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 12 })
sun.shadow.normalBias = 0.02
const air = new THREE.HemisphereLight('#ffffff', '#8a6f8f', 1.5)
// The light stays over your shoulder while you turn the planet.
camera.add(sun, sun.target)
sun.target.position.set(0, 0, -7)
scene.add(camera, air)

/** @type {ReturnType<typeof planet> | null} */
let now = null
let born = 0

/** @param {string} name */
function show(name) {
  const next = planet(name || 'tiny planet')
  if (now) { scene.remove(now.group); dispose(now.group) }
  now = next
  born = performance.now()
  scene.add(next.group)
  scene.background = new THREE.Color(next.climate.sky)
  air.color.set(next.climate.sky).lerp(new THREE.Color('#ffffff'), 0.6)
  const root = document.documentElement
  root.style.setProperty('--sky', next.climate.sky)
  root.classList.toggle('dark', next.climate.kind === 'ember')
  $('facts').textContent = describe(next.facts)
  $('view').setAttribute('aria-label', `The planet ${name}. ${describe(next.facts)}`)
  document.title = name ? `${name}, a tiny planet` : 'tiny-planet: type a name, get its planet'
}

const fromLink = () => { try { return decodeURIComponent(location.hash.slice(1)).slice(0, 40) } catch { return '' } }
const FIRST = ['Karachi', 'Mama', 'Monday', 'Luna', 'Home']
const input = $('name')
input.value = fromLink() || FIRST[Math.floor(Math.random() * FIRST.length)]
show(input.value)
/** @type {any} */
let wait = 0
input.addEventListener('input', () => {
  clearTimeout(wait)
  wait = setTimeout(() => {
    if (!now || tidy(input.value) === tidy(now.facts.name)) return
    history.replaceState(null, '', `#${encodeURIComponent(input.value.trim())}`)
    show(input.value.trim())
  }, 260)
})
input.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') input.blur() })
addEventListener('hashchange', () => { input.value = fromLink(); show(input.value) })

/** @param {any} button @param {string} text */
function say(button, text) {
  button.dataset.was ??= button.textContent
  button.textContent = text
  clearTimeout(button.wait)
  button.wait = setTimeout(() => { button.textContent = button.dataset.was }, 1800)
}
/** @param {Blob} blob @param {string} end */
function save(blob, end) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${tidy(input.value).replace(/[\\/:*?"<>|\s]+/g, '-') || 'tiny-planet'}.${end}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
$('link').onclick = async () => {
  const url = `${location.origin}${location.pathname}#${encodeURIComponent(input.value.trim())}`
  try { await navigator.clipboard.writeText(url); say($('link'), 'Copied') } catch { location.hash = url.split('#')[1]; say($('link'), 'It is in the address bar') }
}
$('picture').onclick = () => {
  // A square one, whatever the window looks like.
  const size = renderer.getSize(new THREE.Vector2())
  const ratio = renderer.getPixelRatio()
  renderer.setPixelRatio(1)
  renderer.setSize(1600, 1600, false)
  const shot = new THREE.PerspectiveCamera().copy(camera, false)
  shot.clearViewOffset()
  shot.aspect = 1
  shot.position.setLength(8.2)
  shot.updateProjectionMatrix()
  renderer.render(scene, shot)
  renderer.domElement.toBlob((/** @type {Blob | null} */ blob) => { if (blob) save(blob, 'png') }, 'image/png')
  renderer.setPixelRatio(ratio)
  renderer.setSize(size.x, size.y, false)
}
$('model').onclick = async () => {
  if (!now) return
  say($('model'), 'Packing...')
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
  const model = /** @type {ArrayBuffer} */ (await new GLTFExporter().parseAsync(now.group, { binary: true }))
  save(new Blob([model], { type: 'model/gltf-binary' }), 'glb')
  say($('model'), 'Saved')
}

function fit() {
  const [w, h] = [innerWidth, innerHeight]
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  // The planet sits in the room above the name, and is as big as that room lets it be.
  const room = Math.max(160, h - $('name').parentElement.offsetHeight - 40)
  camera.setViewOffset(w, h, 0, (h - room) / 2 - 14, w, h)
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  camera.position.setLength(Math.max(1.55 / (half * (room / h)), 1.5 / (half * camera.aspect)))
  controls.maxDistance = Math.max(14, camera.position.length() * 1.6)
  camera.updateProjectionMatrix()
}
camera.position.set(0.6, 0.9, 7)
addEventListener('resize', fit)
fit()

let last = performance.now()
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, (time - last) / 1000)
  last = time
  if (now) {
    const age = still ? 1 : Math.min(1, (performance.now() - born) / 700)
    const back = 1 + 2.2 * (age - 1) ** 3 + 1.2 * (age - 1) ** 2
    now.group.scale.setScalar(Math.max(0.001, back))
    if (!still) {
      now.group.rotation.y += dt * 0.12
      for (const o of now.group.children) {
        if (o.name === 'Clouds') o.rotation.y += dt * 0.03
        const m = o.userData
        if (m.radius) { m.angle += dt * m.speed; o.position.set(Math.cos(m.angle) * m.radius, m.y, Math.sin(m.angle) * m.radius) }
      }
    }
  }
  controls.update()
  renderer.render(scene, camera)
})
