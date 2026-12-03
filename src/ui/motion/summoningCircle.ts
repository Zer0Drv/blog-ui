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

export function drawOrbitSparks(ctx: Context, time: number, progress: number, dark: boolean) {
  ctx.save()
  const opacity = ctx.globalAlpha
  for (let i = 0; i < 3; i++) {
    const head = -1.2 + i * 2.24 + (i % 2 ? -1 : 1) * (.14 * time + progress * 1.42)
    const sweep = .64 + i * .19, radius = 104 + i * 2.3
    ctx.beginPath()
    ctx.arc(0, 0, radius, head - sweep, head)
    ctx.strokeStyle = dark ? '#f7bc8156' : '#9e784d70'
    ctx.lineWidth = .3
    ctx.stroke()
    for (let j = 0; j < 24; j++) {
      const age = j / 24, angle = head - age * sweep
      const flicker = Math.sin(j * 5.5 + i + time * 1.05)
      const orbit = radius + age * (1.1 + 1.5 * flicker)
      const s = j === 0 ? .95 : .1 + .3 * (1 - age)
      ctx.globalAlpha = opacity * (.3 + .67 * (1 - age))
      ctx.fillStyle = dark ? '#ffe3af' : '#98613f'
      ctx.beginPath()
      ctx.arc(Math.cos(angle) * orbit, Math.sin(angle) * orbit, s, 0, tau)
      ctx.fill()
    }
    ctx.globalAlpha = opacity
  }
  ctx.restore()
}

// Points share a spline-like height field, so the drifting grains read as fine
// streams of light over a plane, with a low, rolling bank on the horizon.
export function makeFloor(w: number, h: number, dark: boolean) {
  const narrow = w < 710
  const veil = [0, 1, 2, 3, 4, 5].map(band => {
    const count = narrow ? 105 : 228
    return Array.from({ length: count }, (_, i) => {
      const a = fraction(Math.sin(i * 94.7 + band * 12.2 + 7) * 48672.3)
      const b = fraction(Math.sin(i * 11.3 + band * 23.1 + 5) * 9851.7)
      return { u: (i + a) / count, offset: (b - .5) * (b - .5) * Math.sign(b - .5), size: .36 + a * .84 }
    })
  })
  return (ctx: Context, time: number, x: number, y: number, px: number, py: number, radius: number) => {
    const floorY = h * (narrow ? .83 : .85) + py * 4
    const basinX = x + px * 6, basinY = floorY + (y - h * .42) * .11
    const alluvial = ctx.createLinearGradient(0, 0, w, 0)
    alluvial.addColorStop(0, dark ? '#c1779200' : '#85406100')
    alluvial.addColorStop(.24, dark ? '#b46f9e66' : '#87465a4a')
    alluvial.addColorStop(.46, dark ? '#e69ebda0' : '#a0637780')
    alluvial.addColorStop(.74, dark ? '#ffd39bdb' : '#a36d42bc')
    alluvial.addColorStop(1, dark ? '#c681b06b' : '#95627d7a')
    const width = w * 1.04
    for (let band = 0; band < veil.length; band++) {
      const depth = band / 5
      const phase = time * (.12 + depth * .045) + band * 1.8
      function elevation(u: number) {
        const distance = (u * width - basinX) / w
        const valley = Math.min(1, Math.abs(distance) * 2.7)
        const ridges = Math.sin(u * 12 + phase) + .46 * Math.sin(u * 23 - phase * .65 + depth)
        return basinY + h * ((depth - .47) * .15 + valley * (.018 + .044 * ridges))
          + valley * px * 4
      }
      ctx.strokeStyle = alluvial
      ctx.fillStyle = alluvial
      ctx.lineWidth = .52 + depth * .45
      ctx.beginPath()
      for (let j = 0; j <= 90; j++) {
        const u = j / 90
        const fy = elevation(u)
        if (j === 0) ctx.moveTo(0, fy)
        else ctx.lineTo(u * width, fy)
      }
      ctx.save()
      ctx.lineWidth = 4.2 + depth * 3
      ctx.globalAlpha = dark ? .12 : .065
      ctx.stroke()
      ctx.lineWidth *= 2.7
      ctx.globalAlpha = dark ? .045 : .03
      ctx.stroke()
      ctx.restore()
      ctx.stroke()
      ctx.beginPath()
      for (const dust of veil[band]) {
        const u = fraction(dust.u + time * (.007 + .003 * depth) * (band % 2 ? 1 : -1))
        const cx = u * width, cy = elevation(u) + dust.offset * h * .09
        const size = dust.size * (.63 + depth * .7)
        ctx.moveTo(cx + size, cy)
        ctx.ellipse(cx, cy, size, size * .67, -.15, 0, tau)
      }
      ctx.fill()
    }
    ctx.save()
    ctx.translate(basinX, basinY)
    ctx.scale(radius, radius * .16)
    ctx.rotate(time * .055)
    ctx.lineWidth = .004
    ctx.strokeStyle = dark ? '#efba817e' : '#916b4e93'
    for (const r of [.36, .64, .68, .89, .99, 1.02]) {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, tau)
      ctx.stroke()
    }
    for (let i = 0; i < 2; i++) {
      const age = fraction(time * .12 + i * .5)
      ctx.globalAlpha = Math.sin(Math.PI * age) * .72
      ctx.strokeStyle = dark ? '#ffd4b1' : '#936345'
      ctx.beginPath()
      ctx.arc(0, 0, .08 + age * 1.06, 0, tau)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = dark ? '#efba817e' : '#916b4e93'
    ctx.lineWidth = .009
    for (let i = 0; i < 24; i++) {
      ctx.save()
      ctx.rotate(tau * i / 24)
      ctx.beginPath()
      ctx.moveTo(.7, 0)
      ctx.lineTo(i % 3 ? .76 : .86, 0)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }
}
