import test from 'node:test'
import assert from 'node:assert/strict'
import {Ride, centre, dock, door, edge, rise} from '../example/ride.mjs'

// Drive the same public inputs as the example. Never skip directly to a
// station: the incoming velocity and the previous direction matter there.
function trip(hz = 60) {
  const ride = new Ride()
  function tick() {
    const before = ride.pose
    ride.advance(1 / hz)
    const p = ride.pose
    assert.ok(Math.abs(p.x - before.x) < 4 / hz, 'unexpected jump along the track')
    if (Math.abs(p.car) < dock) assert.equal(p.x, p.car, 'rider left a moving shuttle')
    if (p.open < 1) assert.equal(p.x, centre, 'door closed on a passenger')
    if (p.height > 0) assert.equal(p.open, 0, 'cabin moved with open doors')
  }
  function until(condition) {
    for (let i = 0; i < 10 * hz; i++) {
      tick()
      if (condition(ride.pose)) return
    }
    assert.fail('Timeout in ' + ride.mode + ' at x=' + ride.pose.x)
  }
  function rest(mode) {
    const pose = ride.pose
    assert.equal(ride.mode, mode)
    assert.equal(ride.moving, false, 'arrival must end the held stride')
    ride.steer('')
    for (let i = 0; i < 2 * hz; i++) tick()
    assert.equal(ride.mode, mode)
    assert.deepEqual(ride.pose, pose, 'release must not start the next leg')
  }
  return {ride, until, rest}
}

for (const hz of [16, 24, 60, 120]) {
  test('walk, board, ascend, descend and return at ' + hz + ' Hz', () => {
    const {ride, until, rest} = trip(hz)
    rest('start')
    ride.steer('up')
    until(() => ride.mode === 'shuttle')
    assert.ok(ride.pose.x >= -edge && ride.pose.x < -dock)
    ride.steer('')
    until(p => p.car > 0)
    ride.steer('down') // a stray key during transit must not queue a return
    until(() => ride.mode === 'land')
    rest('land')
    assert.equal(ride.pose.x, dock)

    ride.steer('up')
    until(() => ride.mode === 'up')
    assert.ok(ride.pose.x >= door && ride.pose.x < centre)
    ride.steer('')
    until(p => p.height > rise / 2)
    until(() => ride.mode === 'top')
    rest('top')
    assert.equal(ride.pose.height, rise)
    ride.steer('down')
    ride.steer('')
    until(p => p.height < rise / 2)
    assert.equal(ride.mode, 'down')
    until(() => ride.mode === 'out')
    rest('out')
    assert.ok(ride.pose.x > edge && ride.pose.x < door)
    assert.equal(ride.pose.height, 0)
    assert.equal(ride.pose.open, 1)

    ride.steer('down')
    until(() => ride.mode === 'shuttle')
    assert.ok(ride.pose.x <= edge && ride.pose.x > dock)
    until(p => p.car < 0)
    until(() => ride.mode === 'home')
    rest('home')
    assert.equal(ride.pose.x, -dock)
    ride.steer('down')
    until(p => p.x === -centre)
    ride.steer('')
    rest('start')
  })
}

test('reversing just before either deck or the lift stops the last stride', () => {
  const {ride, until} = trip(120)
  function retreat(direction, boundary, sign) {
    until(p => sign * (boundary - p.x) < .025)
    ride.steer(direction)
    ride.steer('') // even a press released between frames must cancel boarding
    until(() => !ride.moving)
    assert.ok(sign * (boundary - ride.pose.x) > 0, 'crossed while braking')
    ride.steer(direction)
    until(p => sign * (boundary - p.x) > .2)
  }
  ride.steer('up')
  retreat('down', -edge, 1)
  assert.equal(ride.pose.car, -dock)
  ride.steer('up')
  until(() => ride.mode === 'land')
  ride.steer('up')
  retreat('down', door, 1)
  retreat('up', edge, -1)
  assert.equal(ride.pose.car, dock)
  assert.equal(ride.mode, 'platform')
})

test('a tap walks one step and reset interrupts both vehicles', () => {
  const {ride, until, rest} = trip()
  const initial = ride.pose
  ride.nudge('up')
  until(() => !ride.moving)
  assert.ok(ride.pose.x > -centre && ride.pose.x < -edge)
  rest('start')
  ride.steer('up')
  until(p => Math.abs(p.car) < 1)
  ride.reset()
  rest('start')
  assert.deepEqual(ride.pose, initial)
  ride.steer('up')
  until(() => ride.mode === 'land')
  ride.steer('up')
  until(p => p.height > rise / 2)
  ride.reset()
  rest('start')
  assert.deepEqual(ride.pose, initial)
})
