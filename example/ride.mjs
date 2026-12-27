// Use the actual station clock and boarding logic. Only the scenery and
// its scale are local to this example. Coordinates below are in metres.
import {Station, boarding, advanceTo} from '../preview/root-approach.mjs'
import {Passage} from '../preview/route.mjs'
import {Gate, tramTime, ascent} from '../preview/transit.mjs'

export const dock = 2.75, edge = 3.8, door = 5.2, centre = 6, rise = 2.9
const lerp = (a, b, u) => a + (b - a) * Math.max(0, Math.min(1, u))
const fraction = (t, a, b) => (t - a) / (b - a)

export class Ride {
  station = new Station()
  clock = new Passage()

  constructor() { this.reset() }
  reset() {
    this.station.start()
    this.clock.reset(false)
    this.clock.rate = 0
    this.t = Gate.step
    this.phase = 'walk'
    this.input = ''
  }
  get mode() {
    if (this.phase !== 'walk') return this.phase
    if (this.station.tram) return 'shuttle'
    if (this.t > Gate.step && this.t <= Gate.aboard && this.station.returning) return 'home'
    if (this.t === Gate.land) return 'land'
    if (this.t === Gate.sill && this.station.returning) return 'out'
    return this.t < Gate.land ? 'start' : 'platform'
  }
  get moving() {
    return this.phase === 'walk'
      ? Boolean(this.input || this.station.tram || this.station.tap || this.clock.rate ||
          this.clock.progress !== Number(this.station.back))
      : this.phase !== 'top'
  }
  steer(input) {
    if (this.phase === 'top' && input === 'down') {
      this.phase = 'down'
      return
    }
    if (this.phase !== 'walk' || this.station.tram) return
    // Record reversals between two animation frames, including short taps.
    this.input = input
    this.station.aim(input)
  }
  nudge(input) {
    this.steer(input)
    if (this.input) {
      this.station.nudge(input, .56)
      this.input = ''
    }
  }
  advance(dt) {
    const {station, clock, phase} = this
    if (phase === 'walk') {
      const trip = station.tram
      this.t = station.move(clock, this.t, Gate.step, dt * (trip ? 2.5 : 1.65), this.input, 0)
      // A held key cannot start another journey on arrival.
      if (trip !== station.tram) this.input = ''
      if (station.inCabin(this.t)) {
        this.phase = 'up'
        this.input = ''
      }
    } else if (phase === 'up') {
      this.t = Math.min(Gate.dock, clock.step(this.t, 3.6 * dt, false))
      if (this.t === Gate.dock) { clock.rate = 0; this.phase = 'top' }
    } else if (phase === 'down') {
      this.t = Math.max(Gate.sill, advanceTo(clock, this.t, 3.6 * dt, true, Gate.sill))
      if (this.t === Gate.sill) {
        clock.rate = 0
        station.start(true)
        this.phase = 'walk'
      }
    }
  }
  get pose() {
    const {t} = this
    const car = lerp(-dock, dock, tramTime(t))
    const x = t < boarding.outbound ? lerp(-centre, -edge, fraction(t, Gate.step, boarding.outbound))
      : t < Gate.aboard ? lerp(-edge, -dock, fraction(t, boarding.outbound, Gate.aboard))
      : t < Gate.land ? car
      : t < boarding.inbound ? lerp(dock, edge, fraction(t, Gate.land, boarding.inbound))
      : t < boarding.cabin ? lerp(edge, door, fraction(t, boarding.inbound, boarding.cabin))
      : lerp(door, centre, fraction(t, boarding.cabin, Gate.cage))
    const u = lerp(0, 1, fraction(t, Gate.cage, Gate.rise))
    const height = rise * ascent(t) / ascent(Gate.dock)
    const walk = Math.min(Math.abs(this.clock.rate), Math.abs(x-car)*5, (centre-Math.abs(x))*5)
    const turn = lerp(0, 1, fraction(t, Gate.dock - 3.6, Gate.dock))
    const facing = this.phase === 'down' ? 1 : Math.max(this.clock.facing,turn*turn*(3-2*turn))
    return {x, car, height, open: 1 - u*u*(3-2*u), facing, walk}
  }
}
