// Fractions of the finale's sticky scroll distance, shared by the glass, ink and stage.
export const mirrorCracksAt = .28
export const mirrorImpactAt = .74
export const mirrorShardsAt = .78
export const mirrorInkCompleteAt = .97

// The card and camera share a fixed point on the glass throughout the zoom.
export const mirrorHit = { x: .5, y: .46 } as const

export function mirrorCameraScale(progress: number) {
  function ease(from: number, to: number) {
    const t = Math.max(0, Math.min(1, (progress - from) / (to - from)))
    return t * t * (3 - 2 * t)
  }
  const anticipation = ease(.25, .705)
  const kick = ease(.705, mirrorImpactAt + .009)
  const settle = ease(mirrorImpactAt + .009, .88)
  return 1 - .105 * anticipation + .145 * kick - .04 * settle
}

// Project the objects around the strike point, keeping the canvas itself full bleed.
export function mirrorCamera(progress: number, width: number, height: number) {
  const scale = mirrorCameraScale(progress)
  return { scale, x: width * mirrorHit.x * (1 - scale), y: height * mirrorHit.y * (1 - scale) }
}
