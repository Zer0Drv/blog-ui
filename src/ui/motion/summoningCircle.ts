const tau = Math.PI * 2
type Context = CanvasRenderingContext2D

// Chisel cuts drawn on a common nine-unit body. A few detached accents keep the
// inscription legible while its two rings rotate in opposite directions.
const inscriptions = [
  'M-3 4 L0 -4 L3 4 M-2 1 L2 1 M1 -4 L3 -5',
  'M-3 -4 L2 -1 L-2 2 L3 4 M-2 2 L1 -4',
  'M-2 -4 L-2 4 L3 0 L-2 -2 M1 -4 L3 -3',
  'M0 4 L0 -4 M-3 -2 L0 1 L3 -2 M2 3 L3 2',
  'M-3 3 L0 -4 L3 -1 L0 2 L-1 0 M1 3 L3 4',
  'M-3 -3 L0 -1 L3 -4 M0 -1 L0 4 L3 2',
  'M-3 -2 L1 -4 L-1 0 L3 1 L-2 4 M-3 0 L-2 1',
  'M-2 -4 L1 -1 L-2 2 L1 4 M1 -1 L3 -3 M-2 2 L3 0',
  'M0 -4 L3 -1 L0 2 L-3 -1 Z M0 2 L0 5 M-3 3 L-2 4',
  'M-2 4 L-2 -3 L0 -1 L3 -4 L2 2 L0 4',
  'M-3 2 L0 -4 L3 -2 L1 0 L3 2 M-1 1 L1 4',
  'M-3 -3 L0 -1 L2 -4 M0 -1 L-1 4 L3 1 M-3 0 L-2 1',
]

function radialMatrix(angle: number, radius: number, scale: number) {
  const c = Math.cos(angle), s = Math.sin(angle)
  return new DOMMatrix([c * scale, s * scale, -s * scale, c * scale, s * radius, -c * radius])
}

export function engraveRings() {
  const runes = new Path2D(), constellations = new Path2D(), satellites = new Path2D()
  const glyphs = inscriptions.map(d => new Path2D(d))
  const lozenge = new Path2D('M0 -2.2 L1.2 0 L0 2.2 L-1.2 0 Z')
  const crescent = new Path2D('M0 -80 C-28 -60 -30 -32 0 -15 C-16 -41 -13 -62 0 -80 Z')
  const lance = new Path2D('M0 -104 L2.4 -99 L0 -89 L-2.4 -99 Z M0 -98 L0 -94')
  for (let i = 0; i < 32; i++) {
    const angle = tau * i / 32
    runes.addPath(glyphs[(i * 7 + Math.floor(i / 8)) % glyphs.length], radialMatrix(angle, 86, .97))
    satellites.addPath(lozenge, radialMatrix(angle + tau / 64, 86, .7))
  }
  for (let i = 0; i < 6; i++) {
    constellations.addPath(crescent, radialMatrix(i * tau / 6, 0, 1))
    satellites.addPath(lance, radialMatrix(i * tau / 6, 0, 1))
  }
  return { runes, constellations, satellites }
}

function fraction(n: number) { return n - Math.floor(n) }

type Point = { x: number; y: number }
// Vue Bits adaptation at 2c2abc6e78f3e98df22e62e99e04d1be8cbdcb16 (LICENSE.md).
// src/content/Animations/RippleDistortion/RippleDistortion.vue: waveFragment,
// compositeFragment, spacing and wave growth/decay. Here the displacement is
// evaluated at the crest vertices of the seal's rings instead of image pixels.
export interface RippleWake extends Point {
  radius: number
  targetRadius: number
  opacity: number
}

export function spawnRipple(x: number, y: number, power: number) {
  const radius = 82 * 1.5 * power / 2
  return { x, y, radius, targetRadius: radius * 5, opacity: 1 }
}

export function advanceRipples(wakes: RippleWake[], seconds: number) {
  const growth = 1 - Math.exp(-1.09 * seconds)
  const decay = Math.exp(-seconds * Math.log(500) / 3)
  for (const wave of wakes) {
    wave.radius += (wave.targetRadius - wave.radius) * growth
    wave.opacity *= decay
  }
  while (wakes.length && wakes[0].opacity < .002) wakes.shift()
}

function displace(point: Point, wakes: RippleWake[], strength: number) {
  let amount = 0
  for (const wave of wakes) {
    const dx = point.x - wave.x, dy = point.y - wave.y
    const r = (dx * dx + dy * dy) / (wave.radius * wave.radius)
    if (r >= 1) continue
    const edge = .006737947
    const brush = (Math.exp(-5 * r) - edge) / (1 - edge)
    amount += brush * (.55 + .45 * Math.cos(Math.sqrt(r) * tau * 4)) * wave.opacity ** 2
  }
  if (!amount) return
  const phase = amount * tau
  point.x += Math.sin(phase) * amount * strength
  point.y += Math.cos(phase) * amount * strength
}

function smoothstep(start: number, end: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

// Five thin wavefronts converge on the moving seal. Pointer wakes locally bend
// each crest when it passes through the pointer's path.
export function makeRipples(w: number, h: number, dark: boolean) {
  const short = Math.min(w, h)
  const push = Math.min(66, Math.max(36, short * .072))
  const point = { x: 0, y: 0 }
  const samples = Array.from({ length: 144 }, (_, i) => {
    const angle = i * tau / 144
    return { angle, x: Math.cos(angle), y: Math.sin(angle), sin3: Math.sin(3 * angle), cos3: Math.cos(3 * angle),
      sin5: Math.sin(5 * angle), cos5: Math.cos(5 * angle) }
  })
  return (ctx: Context, time: number, cx: number, cy: number, ringRadius: number, wakes: RippleWake[]) => {
    ctx.save()
    const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.13
    const color = ctx.createRadialGradient(cx, cy, 0, cx, cy, far)
    color.addColorStop(0, dark ? '#ffdda9' : '#986e48')
    color.addColorStop(.53, dark ? '#edb2c2' : '#a57391')
    color.addColorStop(1, dark ? '#cba2e2' : '#8872a3')
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(.85, short * .0015)
    for (let i = 0; i < 5; i++) {
      const age = fraction(.035 * time + i / 5 + .073)
      const radius = (1 - age) * far + age * ringRadius * .35
      // MagicRings.vue ringState('ripple') fades in at birth and out over the
      // last 38% of its cycle. The stage reverses its radius to draw inward.
      const life = smoothstep(0, .12, age) * (1 - smoothstep(.62, 1, age))
      ctx.globalAlpha = life * (dark ? .25 : .23)
      ctx.beginPath()
      // The phase changes for the entire crest; its angular harmonics are fixed.
      const a = age * 8, b = i - time * .14
      const ca = .065 * Math.cos(a), sa = .065 * Math.sin(a)
      const cb = .038 * Math.cos(b), sb = .038 * Math.sin(b)
      for (const sample of samples) {
        const crest = radius * (1 + sample.sin3 * ca + sample.cos3 * sa + sample.cos5 * cb - sample.sin5 * sb)
        point.x = cx + sample.x * crest
        point.y = cy + sample.y * crest * .96
        if (wakes.length) displace(point, wakes, push)
        if (sample.angle === 0) ctx.moveTo(point.x, point.y)
        else ctx.lineTo(point.x, point.y)
      }
      ctx.closePath()
      ctx.stroke()
    }
    ctx.restore()
  }
}
