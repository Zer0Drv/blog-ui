// ParticleText.vue: sampleText alpha-grid selection, population limit and deterministic seeds.
// https://github.com/DavidHDev/vue-bits/blob/2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16/src/content/TextAnimations/ParticleText/ParticleText.vue
// Copyright David Haz. See ../LICENSE.md. Positions are relative to the already typeset text.
export interface GlyphParticle {
  x: number
  y: number
  weight: number
  seed: number
  depth: number
}

export function sampleParticleText(image: ImageData, density: number, scale: number) {
  const { width, height, data } = image
  const step = Math.max(2, Math.floor(density * scale))
  const targets: { x: number; y: number; alpha: number }[] = []
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha > 40) targets.push({ x, y, alpha: alpha / 255 })
    }
  }
  const maxParticles = Math.max(900, Math.min(5200, Math.floor(width * height / (scale * scale * 90))))
  const stride = Math.max(1, Math.ceil(targets.length / maxParticles))
  const grains: GlyphParticle[] = targets.filter((_, index) => index % stride === 0).map((target, index) => ({
    x: target.x, y: target.y, weight: target.alpha,
    seed: ((index * 9301 + 49297) % 233280) / 233280,
    depth: .45 + (((index * 233 + 97) % 1000) / 1000) * .9
  }))
  return { grains, cell: step }
}
