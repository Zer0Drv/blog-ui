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
export interface MistWake extends Point {
  dx: number
  dy: number
  strength: number
}

const spritesByTheme = new Map<boolean, HTMLCanvasElement[]>()

// These little illuminated density fields are baked once per theme. The moving
// plumes then need only textured quads; no per-frame blur or screen-sized buffer.
function mistSprites(dark: boolean) {
  const cached = spritesByTheme.get(dark)
  if (cached) return cached
  const lattice = Array.from({ length: 256 }, (_, i) => fraction(Math.sin(i * 139.7 + 58.2) * 43758.5))
  function noise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    let u = x - i, v = y - j
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    const k = i + j * 43
    return (lattice[k & 255] * (1 - u) + lattice[(k + 1) & 255] * u) * (1 - v)
      + (lattice[(k + 43) & 255] * (1 - u) + lattice[(k + 44) & 255] * u) * v
  }
  const sprites = Array.from({ length: 3 }, (_, variant) => {
    const sprite = document.createElement('canvas')
    const side = 112
    sprite.width = sprite.height = side
    const s = sprite.getContext('2d')
    if (!s) return sprite
    const stamp = s.createImageData(side, side)
    const density = new Float32Array(side * side)
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const a = x / side * 2 - 1, b = y / side * 2 - 1
        const u = a * 2.5 + variant * 19, v = b * 2.5 + 7
        const wx = u + 1.9 * noise(u + 32, v - 21), wy = v + 1.9 * noise(u - 25, v + 15)
        const f = .55 * noise(wx, wy) + .3 * noise(wx * 2.1 + 6, wy * 2.1) + .15 * noise(wx * 4.4, wy * 4.4)
        const falloff = Math.max(0, 1 - a * a - b * b)
        density[y * side + x] = Math.max(0, (falloff * (.22 + f * 1.25) - .14) * 1.17)
      }
    }
    const colors = dark ? [[186, 122, 173], [229, 155, 112], [163, 132, 213]]
      : [[127, 78, 128], [172, 112, 67], [113, 94, 156]]
    const base = colors[variant]
    for (let y = 2; y < side - 2; y++) {
      for (let x = 2; x < side - 2; x++) {
        const i = y * side + x, d = density[i]
        const rim = Math.max(0, Math.min(1, (d - density[i - 2 * side - 1]) * 8 + d * .16))
        const warm = dark ? 1 : .63
        stamp.data[i * 4] = base[0] + (255 - base[0]) * rim * warm
        stamp.data[i * 4 + 1] = base[1] + (234 - base[1]) * rim * warm
        stamp.data[i * 4 + 2] = base[2] + (225 - base[2]) * rim * warm
        stamp.data[i * 4 + 3] = Math.min(225, (d * .69 + rim * .49 * Math.min(1, d * 4)) * 238)
      }
    }
    s.putImageData(stamp, 0, 0)
    return sprite
  })
  spritesByTheme.set(dark, sprites)
  return sprites
}

function displace(point: Point, wakes: MistWake[], unit = 1) {
  const x = point.x, y = point.y
  for (const wake of wakes) {
    const dx = x - wake.x, dy = y - wake.y
    const rr = dx * dx + dy * dy
    const radius = (29 + wake.strength * 15) * unit
    if (rr >= radius * radius) continue
    const distance = Math.sqrt(rr) || 1
    const influence = (1 - distance / radius) ** 2 * wake.strength * unit
    const twist = Math.tanh((wake.dx * dy - wake.dy * dx) / 11)
    point.x += influence * ((dx - dy * twist * .85) / distance * 18 + wake.dx * 5)
    point.y += influence * ((dy + dx * twist * .85) / distance * 18 + wake.dy * 5)
  }
  return point
}

const currents = [
  [-.16, .19, .26], [.19, -.12, -.28], [.68, -.16, .38], [1.14, .13, -.27],
  [1.16, .79, .36], [.82, 1.17, -.26], [.27, 1.12, .32], [-.17, .82, -.33]
]

export function makeAtmosphericField(w: number, h: number, dark: boolean) {
  const stamps = mistSprites(dark)
  const short = Math.min(w, h), unit = Math.min(2.7, Math.max(1.55, short / 315))
  const count = w < 710 ? 10 : 15
  const p = { x: 0, y: 0 }
  const gradient = (ctx: Context, x: number, y: number, distance: number) => {
    const paint = ctx.createRadialGradient(x, y, 0, x, y, distance)
    paint.addColorStop(0, dark ? '#ffdda9' : '#986e48')
    paint.addColorStop(.53, dark ? '#edb2c2' : '#a57391')
    paint.addColorStop(1, dark ? '#cba2e2' : '#8872a3')
    return paint
  }
  // Distant vapour is soft by design. Paint this layer below device resolution
  // at its own cadence, keeping the optical glass and engraved lines sharp.
  const surface = document.createElement('canvas')
  const resolution = Math.min(.62, 800 / Math.max(w, h))
  surface.width = Math.max(1, Math.ceil(w * resolution))
  surface.height = Math.max(1, Math.ceil(h * resolution))
  const field = surface.getContext('2d')
  field?.setTransform(surface.width / w, 0, 0, surface.height / h, 0, 0)
  function paint(ctx: Context, time: number, cx: number, cy: number, ringRadius: number, wakes: MistWake[]) {
    ctx.save()
    const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.13
    ctx.strokeStyle = gradient(ctx, cx, cy, far)
    const steps = 110
    for (let i = 0; i < 5; i++) {
      const age = fraction(.035 * time + i / 5 + .073)
      const radius = (1 - age) * far + age * ringRadius * .35
      const visibility = Math.sin(age * Math.PI) ** .5
      ctx.beginPath()
      for (let j = 0; j <= steps; j++) {
        const angle = j * tau / steps
        const crest = radius * (1 + .065 * Math.sin(3 * angle + age * 8) + .038 * Math.cos(5 * angle - time * .14 + i))
        p.x = cx + Math.cos(angle) * crest
        p.y = cy + Math.sin(angle) * crest * .96
        displace(p, wakes, unit)
        if (!j) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      ctx.closePath()
      ctx.lineWidth = Math.max(4, short * .009)
      ctx.globalAlpha = visibility * (dark ? .044 : .05)
      ctx.stroke()
      ctx.lineWidth = Math.max(.85, short * .0019)
      ctx.globalAlpha = visibility * (dark ? .23 : .22)
      ctx.stroke()
    }
    for (let i = 0; i < currents.length; i++) {
      const [sx, sy, curvature] = currents[i]
      const dx = cx - sx * w, dy = cy - sy * h
      const length = Math.hypot(dx, dy) || 1
      const ax = dx / length, ay = dy / length
      for (let j = 0; j < count; j++) {
        const f = fraction((j + .73 * i) / count + time * (.022 + i % 3 * .002))
        const envelope = Math.sin(Math.PI * f)
        const eddy = f * 12 + i * 1.81 - time * .20
        const bend = envelope * (length * curvature + Math.sin(eddy) * short * .045)
        p.x = cx - dx * (1 - f) - ay * bend
        p.y = cy - dy * (1 - f) + ax * bend
        displace(p, wakes, unit)
        const flowAngle = Math.atan2(dy, dx) + Math.atan(Math.PI * curvature * Math.cos(f * Math.PI))
        const width = short * (.18 + .12 * (1 - f)) + length / count * .65
        const height = short * (.065 + .088 * (1 - f)) * (.9 + .23 * Math.sin(eddy))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(flowAngle + .16 * Math.sin(eddy))
        ctx.globalAlpha = (.2 + .55 * envelope) * (dark ? .32 : .28)
        ctx.drawImage(stamps[i % 3], -width / 2, -height / 2, width, height)
        ctx.restore()
      }
    }
    // A moving fingertip also gathers the thin air between the denser streams.
    const wake = wakes[wakes.length - 1]
    if (wake) {
      const side = unit * 21
      const heading = Math.atan2(wake.dy, wake.dx) + time * .2
      for (let i = 0; i < 6; i++) {
        const angle = heading + i * tau / 6
        ctx.save()
        ctx.translate(wake.x + Math.cos(angle) * side * .76, wake.y + Math.sin(angle) * side * .76)
        ctx.rotate(angle + 1.15)
        ctx.globalAlpha = Math.min(.38, wake.strength * .32)
        ctx.drawImage(stamps[i % 3], -side * .63, -side * .22, side * 1.26, side * .44)
        ctx.restore()
      }
    }
    ctx.restore()
  }
  let lastTime = -1, lastX = -1, lastY = -1
  let lastTipX = -1, lastTipY = -1, lastStrength = 0
  return (stage: Context, time: number, x: number, y: number, radius: number, wakes: MistWake[]) => {
    if (!field) return
    const tip = wakes[wakes.length - 1]
    const tipX = tip?.x ?? -1, tipY = tip?.y ?? -1, strength = tip?.strength ?? 0
    if (time < lastTime || time - lastTime >= .055 || Math.abs(x - lastX) + Math.abs(y - lastY) > 3
      || Math.abs(tipX - lastTipX) + Math.abs(tipY - lastTipY) > 2 || Math.abs(strength - lastStrength) > .08) {
      field.clearRect(0, 0, w, h)
      paint(field, time, x, y, radius, wakes)
      lastTime = time
      lastX = x
      lastY = y
      lastTipX = tipX
      lastTipY = tipY
      lastStrength = strength
    }
    stage.drawImage(surface, 0, 0, w, h)
  }
}

export function makeSealMist(dark: boolean, narrow: boolean) {
  const sprites = mistSprites(dark)
  const particleCount = narrow ? 17 : 23
  const point = { x: 0, y: 0 }
  const edge = Array.from({ length: 49 }, () => ({ x: 0, y: 0 }))
  const tints = dark ? ['#f8a6da', '#ffdaa3', '#cfb7ff'] : ['#914a83', '#ba7840', '#8673ad']
  return (ctx: Context, time: number, progress: number, wakes: MistWake[]) => {
    ctx.save()
    const opacity = ctx.globalAlpha
    // A slow pressure pulse travels out behind the seal and expires in the mist.
    for (let i = 0; i < 2; i++) {
      const age = fraction(time * .087 + i * .5 + .18)
      const r = 92 + age * 38
      ctx.globalAlpha = opacity * Math.sin(age * Math.PI) ** 2
      const ripple = ctx.createRadialGradient(0, 0, r - 3, 0, 0, r + 2)
      ripple.addColorStop(0, '#0000')
      ripple.addColorStop(.69, dark ? '#e7b1d51d' : '#986c9621')
      ripple.addColorStop(.76, dark ? '#ffd2ae40' : '#9c675238')
      ripple.addColorStop(1, '#0000')
      ctx.fillStyle = ripple
      ctx.beginPath()
      ctx.arc(0, 0, r + 2, 0, tau)
      ctx.fill()
    }
    for (let stream = 0; stream < 4; stream++) {
      const palette = stream % 3
      const phase = time * .11 + stream * 1.84
      const start = stream * tau / 4 - 2.8 + .12 * Math.sin(phase) + progress * .64
      const sweep = 1.7 + .26 * Math.sin(phase * .71)
      function sample(out: Point, f: number, offset: number) {
        const angle = start + f * sweep
        const curl = 3.2 * Math.sin(f * 10 - phase * 2) + 2.2 * Math.cos(f * 17 + phase)
        const radius = 104 + 4.3 * Math.cos(angle * 2 - phase) + curl + offset
        out.x = Math.cos(angle) * radius
        out.y = Math.sin(angle) * radius
        return displace(out, wakes)
      }
      // Overlapping, tangent-stretched billows break at the tips. Their density,
      // lighting and rotation vary while the illuminated edge follows the same flow.
      for (let i = 0; i < particleCount; i++) {
        const f = fraction((i + .3) / particleCount + time * (.012 + stream * .001))
        const weight = Math.sin(Math.PI * f) ** .8
        const eddy = f * 16 - phase * 2.2
        const angle = start + f * sweep
        sample(point, f, 4 + 4 * Math.sin(eddy * .8))
        ctx.save()
        ctx.translate(point.x, point.y)
        ctx.rotate(angle + Math.PI / 2 + Math.sin(eddy) * .4)
        const wide = 27 + 15 * weight + 5 * Math.cos(eddy)
        const high = 13 + 15 * weight + 6 * Math.sin(eddy)
        ctx.globalAlpha = opacity * weight * (.38 + .13 * Math.sin(i * 4.3 + phase))
        ctx.drawImage(sprites[palette], -wide / 2, -high / 2, wide, high)
        ctx.restore()
      }
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath()
        for (let j = 0; j < edge.length; j++) {
          const f = j / (edge.length - 1)
          const offset = 6 + strand * 2.1 + (2 + strand) * Math.sin(f * 12 - phase * 2.4 + strand * .6)
          const pos = sample(edge[j], f, offset)
          if (j === 0) ctx.moveTo(pos.x, pos.y)
          else ctx.lineTo(pos.x, pos.y)
        }
        const from = edge[0], to = edge[edge.length - 1]
        const line = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
        line.addColorStop(0, '#0000')
        line.addColorStop(.33, tints[palette] + 'ad')
        line.addColorStop(.55, tints[palette])
        line.addColorStop(1, '#0000')
        ctx.strokeStyle = line
        ctx.lineWidth = strand ? .29 : 1.25
        ctx.globalAlpha = opacity * (strand ? .74 : .22)
        ctx.stroke()
        if (!strand) {
          ctx.lineWidth = .34
          ctx.globalAlpha = opacity * .86
          ctx.stroke()
        }
      }
    }
    ctx.restore()
  }
}
