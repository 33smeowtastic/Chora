import * as T from 'three'
import {Ride} from './ride.mjs'
import {model} from './scene.mjs'

const canvas = document.querySelector('canvas')
const hint = document.querySelector('#status')
const up = document.querySelector('#up'), down = document.querySelector('#down')
const prompts = {
  start: '按住前进登车，拖动画面环顾',
  shuttle: '自动摆渡中，靠站后可步行',
  land: '已靠站，向右走进观景梯',
  platform: '向右进梯，向左乘车返程',
  up: '观景梯上行中',
  top: '到达顶层，按下行返回站台',
  down: '观景梯下行中',
  out: '已出梯，向左走上摆渡车',
  home: '已靠岸，向左走回起点'
}
const ride = new Ride(), world = model()
const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80)
const quiet = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = T.MathUtils.clamp
const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'low-power'})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap

// Fit the entire track on desktop. On narrow displays follow the traveller
// only through the middle of the bridge, leaving both stations in view at rest.
let yaw = -.38, pitch = .3, drag
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const halfY = clamp(8 * h / w, 5.3, 6.65)
  const halfX = halfY * w / h
  Object.assign(camera, {left:-halfX, right:halfX, bottom:-halfY, top:halfY})
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(1.65, devicePixelRatio))
  renderer.setSize(w, h, false)
  wake()
}
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  drag = {x:e.clientX, y:e.clientY, yaw, pitch}
}
canvas.onpointermove = e => {
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
  yaw = clamp(drag.yaw + (drag.x - e.clientX) * .006, -1, .95)
  pitch = clamp(drag.pitch + (e.clientY - drag.y) * .005, .09, .76)
  wake()
}
canvas.onlostpointercapture = () => { drag = null }

// Do not carry a held finger or key past a stop. A fresh press is required
// for walking again, and pressing both directions together brakes.
const held = new Map()
function steer(id, direction) {
  if (direction !== undefined) held.set(id, direction)
  else held.delete(id)
  const actions = new Set([...held.values()].filter(Boolean))
  ride.steer(actions.size > 1 ? 'brake' : actions.values().next().value || '')
  up.classList.toggle('held', actions.has('up'))
  down.classList.toggle('held', actions.has('down'))
  wake()
}
function lift(id, step) {
  if (!held.has(id)) return
  const action = held.get(id)
  steer(id)
  // A tap can begin and end between two draws on a slower phone.
  if (step && action && !held.size && !ride.clock.rate) ride.nudge(action)
}
function release() {
  held.clear()
  steer(null)
}
function reset() {
  ride.reset()
  yaw = -.38
  pitch = .3
  drag = null
  release()
}
document.querySelector('#reset').onclick = reset
window.onkeydown = e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return
  if (e.code === 'KeyR') return reset()
  const forward = ['ArrowUp','ArrowRight','KeyW','KeyD'].includes(e.code)
  if (!forward && !['ArrowDown','ArrowLeft','KeyS','KeyA'].includes(e.code)) return
  e.preventDefault()
  if (forward ? !up.disabled : !down.disabled) steer(e.code, forward ? 'up' : 'down')
}
window.onkeyup = e => lift(e.code, true)
for (const button of [down,up]) {
  button.onpointerdown = e => {
    if (e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    steer(e.pointerId, button.id)
  }
  button.onpointermove = e => {
    if (!held.has(e.pointerId)) return
    const target = document.elementFromPoint(e.clientX, e.clientY)
    const direction = (target === down || target === up) && !target.disabled ? target.id : ''
    if (direction !== held.get(e.pointerId)) steer(e.pointerId, direction)
  }
  button.onpointerup = e => lift(e.pointerId, true)
  button.onpointercancel = button.onlostpointercapture = e => lift(e.pointerId, false)
  // Native keyboard and assistive activation take a single step.
  button.onclick = e => {
    if (!e.detail && !held.size) { ride.nudge(button.id); wake() }
  }
}
window.onblur = release
document.onvisibilitychange = release

// No render loop while parked. A drag, input or resize wakes the model.
let requested = 0, last = 0, mode
function wake() {
  if (!requested && !document.hidden) requested = requestAnimationFrame(frame)
}
function frame(now) {
  requested = 0
  ride.advance(last ? Math.min(.065, (now-last)/1000) : 0)
  if (mode !== ride.mode) {
    mode = ride.mode
    hint.textContent = prompts[mode]
    down.disabled = ['shuttle','up','down'].includes(mode)
    up.disabled = down.disabled || mode === 'top'
    down.textContent = mode === 'top' ? '← 下行' : '← 后退'
    down.classList.toggle('next', ['top','out','home'].includes(mode))
    up.classList.toggle('next', ['start','land'].includes(mode))
    if (down.disabled) release()
  }
  const p = ride.pose
  world.pose(p, quiet.matches)
  const limit = Math.max(0, 7.5 - camera.right)
  const x = clamp(p.x, -limit, limit)
  const radius = 22 * Math.cos(pitch)
  camera.position.set(x + radius * Math.sin(yaw), 1.8 + 22 * Math.sin(pitch), radius * Math.cos(yaw))
  camera.lookAt(x, 1.8, 0)
  renderer.render(world.scene, camera)
  last = ride.moving ? now : 0
  if (ride.moving) wake()
}
window.onresize = resize
resize()
