import { describe, expect, it } from 'vitest'
import { satellitePose } from '../crystalScatter'
import { mirrorImpactAt, mirrorShardsAt } from '../mirrorTimeline'

const stones = [0, 1, 2, 3, 4]

function poses(progress: number, width = 1280, height = 800, shiftX = 0, clock = 1.5) {
  const scale = Math.min(width * .30, height * .40) / 100
  return stones.map(i => satellitePose(i, progress, clock, i * Math.PI * 2 / stones.length,
    width * .5 + shiftX, height * .46, scale, width, height, 0))
}

describe('crystal scatter', () => {
  it('pulls in several directions before contact and staggers detachment after the mirror opens', () => {
    const calm = poses(0)
    const loaded = poses(mirrorImpactAt - .01)
    const offsets = loaded.map((stone, i) => ({
      x: stone.x - calm[i].x, y: stone.y - calm[i].y
    }))
    expect(offsets.some(delta => delta.x > 15)).toBe(true)
    expect(offsets.some(delta => delta.x < -15)).toBe(true)
    expect(offsets.some(delta => delta.y > 15)).toBe(true)
    expect(offsets.some(delta => delta.y < -15)).toBe(true)
    expect(loaded.every(stone => stone.split > 0)).toBe(true)

    // Moving only the original cluster exposes whether the stone is still tethered.
    function tetherWeights(t: number) {
      const fixed = poses(t)
      return poses(t, 1280, 800, 100).map((p, i) => (p.x - fixed[i].x) / 100)
    }
    for (const weight of tetherWeights(mirrorShardsAt)) expect(weight).toBeCloseTo(1)
    const firstRelease = tetherWeights(mirrorShardsAt + .02)
    expect(firstRelease.some(weight => weight < .90)).toBe(true)
    expect(firstRelease.some(weight => weight > .99)).toBe(true)
    for (const weight of tetherWeights(1)) expect(weight).toBeCloseTo(0)
  })

  it.each([[1280, 800], [390, 844]])('scatters into separate visible regions at %i × %i', (width, height) => {
    const resting = poses(1, width, height).map(p => ({ x: p.x / width, y: p.y / height }))
    const quadrants = new Set<string>()
    for (const [i, p] of resting.entries()) {
      expect(p.x).toBeGreaterThan(0)
      expect(p.x).toBeLessThan(1)
      expect(p.y).toBeGreaterThan(0)
      expect(p.y).toBeLessThan(1)
      expect(Math.hypot(p.x - .5, p.y - .46)).toBeGreaterThan(.24)
      quadrants.add(`${p.x > .5}:${p.y > .5}`)
      for (const neighbor of resting.slice(i + 1)) {
        expect(Math.hypot(p.x - neighbor.x, p.y - neighbor.y)).toBeGreaterThan(.16)
      }
    }
    expect(quadrants.size).toBeGreaterThanOrEqual(3)
  })

  it('reproduces held and reversed poses at a fixed clock while ambient motion continues after release', () => {
    const stops = [.13, .58, mirrorImpactAt, .83, .92, 1]
    const forward = stops.map(t => poses(t))
    for (const i of stops.keys()) expect(poses(stops[i])).toEqual(forward[i])
    for (let i = stops.length - 1; i >= 0; i--) expect(poses(stops[i])).toEqual(forward[i])
    const settled = poses(1)
    const later = poses(1, 1280, 800, 0, 2.5)
    for (const [i, stone] of later.entries()) {
      expect(Math.hypot(stone.x - settled[i].x, stone.y - settled[i].y)).toBeGreaterThan(.1)
    }
  })
})
