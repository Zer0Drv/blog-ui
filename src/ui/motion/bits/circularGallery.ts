// CircularGallery.vue: arcOf, scroll follow, pointer release and nearest.
// https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/Components/CircularGallery/CircularGallery.vue
// Copyright David Haz. See ../LICENSE.md. Coordinates here use DOM pixels (y down).
export function galleryArc(x: number, half: number, depth: number) {
  if (!depth) return { y: 0, angle: 0 }
  const radius = (half * half + depth * depth) / (2 * Math.abs(depth))
  const reach = Math.min(Math.abs(x), half, radius * .999)
  const y = radius - Math.sqrt(radius * radius - reach * reach)
  const angle = Math.sign(x) * Math.asin(reach / radius)
  return depth > 0 ? { y, angle } : { y: -y, angle: -angle }
}

/** Fraction of the rotated card that lies beyond the left or right clip edge. */
export function galleryClipping(x: number, angle: number, scale: number, cardWidth: number, stageWidth: number) {
  const height = cardWidth * 1.3
  const span = scale * (Math.abs(Math.cos(angle)) * cardWidth + Math.abs(Math.sin(angle)) * height)
  // The CSS transform origin sits 2% below the card's middle.
  const center = x + Math.sin(angle) * height * .02 * scale
  const clipped = (Math.abs(center) + span / 2 - stageWidth / 2) / span
  return { fraction: Math.min(1, Math.max(0, clipped)), span }
}

export function followGallery(scroll: number, target: number, seconds: number, scrollEase: number) {
  const dt = Math.min(.05, Math.max(.0005, seconds))
  const follow = 1 - Math.pow(1 - scrollEase, dt * 60)
  const next = scroll + (target - scroll) * follow
  return Math.abs(target - next) < .05 ? target : next
}

export interface DragSample { x: number; t: number }

export function snapGallery(scroll: number, spacing: number, samples: DragSample[], now: number) {
  let target = scroll
  if (samples.length > 1) {
    const a = samples[0], b = samples[samples.length - 1]
    if (now - b.t < 110) {
      const span = Math.max(b.t - a.t, 16)
      const speed = (b.x - a.x) / span * 1000
      // Limit the upstream 180 ms throw on a short article hand.
      const throwLimit = spacing * .5
      target -= Math.max(-throwLimit, Math.min(throwLimit, speed * .18))
    }
  }
  return Math.round(target / Math.max(spacing, 1))
}
