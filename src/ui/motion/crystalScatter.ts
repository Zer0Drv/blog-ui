import { mirrorImpactAt, mirrorShardsAt } from './mirrorTimeline'

// Screen-space destinations leave the center clear for the revealed story.
// Each facet follows its own escape direction, release delay, arc and tumble.
const flights = [
  { x: .83, y: .18, angle: -.63, delay: .012, bend: -.085, roll: 3.1 },
  { x: .89, y: .71, angle: .61, delay: .002, bend: .072, roll: -2.8 },
  { x: .56, y: .86, angle: 1.64, delay: .024, bend: -.055, roll: 4.4 },
  { x: .09, y: .43, angle: 3.37, delay: .008, bend: .065, roll: -4.0 },
  { x: .24, y: .20, angle: 4.30, delay: .034, bend: -.10, roll: 2.7 }
]

function fraction(value: number) { return Math.max(0, Math.min(1, value)) }
function mix(a: number, b: number, weight: number) { return a + (b - a) * weight }

export function satellitePose(index: number, finale: number, time: number, orbit: number, originX: number,
  originY: number, scale: number, w: number, h: number, pointerX: number) {
  const shot = flights[index]
  const load = fraction((finale - .18 - shot.delay * 3) / (mirrorImpactAt - .18 - shot.delay * 3))
  const slack = load * load * (3 - 2 * load)
  const impulse = fraction((finale - mirrorShardsAt - shot.delay) / (1 - mirrorShardsAt - shot.delay))
  const flight = 1 - (1 - impulse) ** 2.65
  const envelope = slack * (1 - flight)
  const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle)
  // A stone lunges out, catches briefly, then pulls harder in the next beat.
  const tug = .5 + .5 * Math.sin(finale * (63 + index * 7) + index * 2.1)
  const reach = slack * (20 + (24 + index * 3) * tug)
  const jitter = slack ** 2 * Math.sin(finale * (133 + index * 13) + index) * (3 + index)
  const orbitX = Math.cos(orbit) * (70 + 6 * Math.sin(index)) + pointerX * (index % 2 ? 4 : -3)
  const orbitY = Math.sin(orbit) * 53 + Math.sin(time * .75 + index) * 3.6
  const boundX = originX + scale * (orbitX + dx * reach - dy * jitter)
  const boundY = originY + scale * (orbitY + dy * reach + dx * jitter)
  const arc = Math.sin(impulse * Math.PI) * shot.bend * Math.min(w, h)
  return {
    x: mix(boundX, w * shot.x + scale * 3 * Math.sin(time * .63 + index), flight) - dy * arc,
    y: mix(boundY, h * shot.y + scale * 3 * Math.cos(time * .52 + index), flight) + dx * arc,
    tilt: Math.sin(orbit + time * .20) * .76 + envelope * Math.sin(finale * (75 + index * 9)) * .31 + shot.roll * flight,
    turn: shot.roll * flight * 1.7 + envelope * Math.cos(finale * 96 + index) * .18,
    size: (.11 + (.5 + .5 * Math.sin(orbit)) * .08) * (1 + flight * (index % 2 ? -.16 : .22)),
    split: envelope * (1 + tug * 3)
  }
}
