import { engraveRings, makeRipples, type RippleWake } from './summoningCircle'
import { facetOptics, makeOpticalSample, type OpticalSample } from './stageGlass'
import { satellitePose } from './crystalScatter'
import { mirrorCamera, mirrorImpactAt, mirrorShardsAt } from './mirrorTimeline'

// The astrolabe uses millimetre-like model units. The crystal vertices are projected
// from a separate 3D model so the stone can turn independently of the engraved rings.
type Context = CanvasRenderingContext2D
type Vertex = { x: number; y: number; z: number }
type Point = { x: number; y: number }
const turn = Math.PI * 2
const sin = Math.sin
const cos = Math.cos

export interface StageFrame {
  time: number
  progress: number
  pointerX: number
  pointerY: number
  reveal: number
  finaleProgress?: number
  wakes: RippleWake[]
}

function smooth(start: number, end: number, value: number) {
  const n = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return n * n * (3 - 2 * n)
}

function noise(n: number) {
  const x = sin(n * 127.1 + 19.17) * 43758.5453
  return x - Math.floor(x)
}

function ellipse(ctx: Context, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, turn)
  ctx.stroke()
}

function segmentPath(ctx: Context, points: Point[]) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
  ctx.closePath()
}

function glow(ctx: Context, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(rx, ry)
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

function drawAtmosphere(ctx: Context, w: number, h: number, dark: boolean) {
  const ground = ctx.createLinearGradient(0, h, w, 0)
  ground.addColorStop(0, dark ? '#150e1a' : '#eee3d6')
  ground.addColorStop(.39, dark ? '#201321' : '#fbf3e4')
  ground.addColorStop(.69, dark ? '#3a2636' : '#e5cfc8')
  ground.addColorStop(1, dark ? '#513a3b' : '#e3cab2')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, w, h)
  glow(ctx, w * .78, h * .22, w * .52, h * .91, dark ? '#a866494f' : '#ffe9caad')
  glow(ctx, w * .22, h * .45, w * .56, h * .74, dark ? '#110c1ae3' : '#fff8e9ae')
  // Seeded flecks sit in the paper or velvet, so resizing never re-rolls the grain.
  const flecks = Math.min(9000, Math.round(w * h / 110))
  for (let i = 0; i < flecks; i++) {
    ctx.fillStyle = i % 2 ? (dark ? '#f3d4aa11' : '#7b596313') : (dark ? '#140d1833' : '#fff9eb82')
    const size = .4 + noise(i + 162) * .65
    ctx.fillRect(noise(i + 10) * w, noise(i + 350) * h, size, size)
  }
}

function radialTicks(count: number, radius: number, major: number) {
  const path = new Path2D()
  for (let i = 0; i < count; i++) {
    const angle = turn * i / count
    const depth = i % major === 0 ? 4.3 : (i % 3 === 0 ? 2.7 : 1.5)
    path.moveTo(cos(angle) * radius, sin(angle) * radius)
    path.lineTo(cos(angle) * (radius - depth), sin(angle) * (radius - depth))
  }
  return path
}

function makeStar() {
  const path = new Path2D()
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    const radius = i % 2 ? 1.8 : 6
    if (i === 0) path.moveTo(radius * cos(a), radius * sin(a))
    else path.lineTo(radius * cos(a), radius * sin(a))
  }
  path.closePath()
  return path
}

function makeSeal() {
  const path = new Path2D()
  for (const offset of [0, Math.PI]) {
    for (let i = 0; i < 3; i++) {
      const a = offset + i * turn / 3 - Math.PI / 2
      const x = cos(a) * 79, y = sin(a) * 79
      if (i === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    }
    path.closePath()
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * turn / 6
    const x = cos(a) * 66, y = sin(a) * 66
    path.moveTo(x + 7, y)
    path.arc(x, y, 7, 0, turn)
  }
  return path
}

// A cut quartz habit with an asymmetric termination. Each face gets a hard optical
// break and its own reflective streaks as its normal turns towards the stage lights.
function cutVertices() {
  const rows = [
    { y: -47, r: .96, skew: .03 }, { y: 33, r: 1, skew: 0 }, { y: 49, r: .80, skew: -.02 }
  ]
  const verts: Vertex[] = [{ x: -5.6, y: -89, z: 2 }]
  for (const [row, shape] of rows.entries()) {
    for (let i = 0; i < 6; i++) {
      const a = (i + .21) * turn / 6 + shape.skew
      const radius = 27 * shape.r * (.92 + noise(i * 9 + 3) * .13)
      verts.push({ x: cos(a) * radius, y: shape.y + (noise(i * 8 + row + 35) - .5) * 10, z: sin(a) * radius })
    }
  }
  verts.push({ x: 3, y: 79, z: -2 })
  return verts
}

const crystal = cutVertices()
const faces: number[][] = []
for (let i = 0; i < 6; i++) {
  const a = 1 + i, b = 1 + (i + 1) % 6
  faces.push([0, a, b], [a, a + 6, b + 6, b], [a + 6, a + 12, b + 12, b + 6], [a + 12, 19, b + 12])
}

// Four transparent mineral layers share the same parallax inside each cut.
// Keep them as model-space paths, so a projected facet needs no extra texture.
type Inclusions = { fine: Path2D; dark: Path2D; lightSheet: Path2D; darkSheet: Path2D }
const inclusions: Inclusions[] = []
function inclusionPaths(face: number) {
  if (inclusions[face]) return inclusions[face]
  const layers = { fine: new Path2D(), dark: new Path2D(), lightSheet: new Path2D(), darkSheet: new Path2D() }
  for (let k = 0; k < 49; k++) {
    const seed = k * 63 + face * 23
    const px = noise(seed + 11) * 72 - 36, py = noise(seed + 41) * 142 - 64
    const length = 2 + noise(seed + 17) * 15
    const vein = new Path2D()
    vein.moveTo(px, py)
    vein.lineTo(px + length * .36, py - length * .4)
    vein.lineTo(px + length, py - length * .55 - noise(seed) * 3)
    const stroke = k % 4 ? layers.fine : layers.dark
    stroke.addPath(vein)
    if (k % 3 === 0) {
      vein.lineTo(px + length * .32, py - length * .1)
      vein.closePath()
      const sheet = k % 2 ? layers.lightSheet : layers.darkSheet
      sheet.addPath(vein)
    }
  }
  inclusions[face] = layers
  return layers
}

function bodyGradient(ctx: Context, level: number, flash: number) {
  const fill = ctx.createLinearGradient(-28, -67, 33, 58)
  fill.addColorStop(0, `hsl(${286 + flash * 28} 46% ${level + 19}%)`)
  fill.addColorStop(.32, `hsl(289 34% ${level + 4}%)`)
  fill.addColorStop(.59, `hsl(${269 + flash * 16} 31% ${level - 4}%)`)
  fill.addColorStop(.84, `hsl(${281 + flash * 49} 42% ${level + 9}%)`)
  fill.addColorStop(1, `hsl(34 55% ${level + 18}%)`)
  return fill
}

function specularGradient(ctx: Context, streak: number, flash: number) {
  const gleam = ctx.createLinearGradient(-24, -54, 26, 64)
  gleam.addColorStop(Math.max(0, streak - .12), '#fff3d800')
  gleam.addColorStop(streak, `rgba(255,241,221,${.18 + flash * .4})`)
  gleam.addColorStop(Math.min(1, streak + .055), '#fff3d800')
  return gleam
}

// Satellite faces are only a few pixels wide. Share a palette at their scale
// while retaining continuous light on the large stone and live refraction on all six.
function satelliteLighting(ctx: Context) {
  const bodies = new Map<number, CanvasGradient>(), glints = new Map<number, CanvasGradient>()
  return {
    body(level: number, flash: number) {
      const light = Math.round(flash * 8), shade = Math.round(level / 2)
      const key = shade * 9 + light
      let fill = bodies.get(key)
      if (!fill) { fill = bodyGradient(ctx, shade * 2, light / 8); bodies.set(key, fill) }
      return fill
    },
    specular(streak: number, flash: number) {
      const light = Math.round(flash * 8), angle = Math.round(streak * 32)
      const key = angle * 9 + light
      let fill = glints.get(key)
      if (!fill) { fill = specularGradient(ctx, angle / 32, light / 8); glints.set(key, fill) }
      return fill
    }
  }
}

function drawGem(ctx: Context, x: number, y: number, size: number, tilt: number, yaw: number, light: number,
  dark: boolean, glass: OpticalSample, split: number, palette?: ReturnType<typeof satelliteLighting>) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.scale(size, size)
  const sy = sin(yaw), cy = cos(yaw), st = sin(tilt), ct = cos(tilt)
  const verts = crystal.map(v => {
    const z = sy * v.x + cy * v.z
    return { x: cy * v.x - sy * v.z, y: v.y + z * .14, z }
  })
  const order = faces.map((f, i) => ({ f, i, depth: f.reduce((sum, v) => sum + verts[v].z, 0) / f.length }))
    .sort((a, b) => a.depth - b.depth)
  for (const { f, i, depth } of order) {
    const corners = f.map(v => verts[v])
    const [a, b, c] = corners
    if ((b.x - a.x) * (c.y - a.y) <= (c.x - a.x) * (b.y - a.y)) continue
    if (split > .045) {
      // Disperse the actual facet edges along the crystal's local light axis.
      ctx.save()
      ctx.translate(split, -split * .72)
      segmentPath(ctx, corners)
      ctx.strokeStyle = '#ff6399c4'
      ctx.lineWidth = 1.25
      ctx.stroke()
      ctx.translate(-split * 2, split * 1.44)
      segmentPath(ctx, corners)
      ctx.strokeStyle = '#69d9ecd9'
      ctx.stroke()
      ctx.restore()
    }
    const optics = facetOptics(a, b, c, 12 + Math.max(0, depth) * .56)
    const normal = yaw - (Math.floor(i / 4) + .72) * turn / 6
    const flash = Math.pow(Math.max(0, cos(normal + light)), 4)
    const level = 19 + (depth + 24) * .40 + flash * 19 + (i % 4 === 0 ? 11 : 0) + (dark ? 0 : 2)
    segmentPath(ctx, corners)
    ctx.fillStyle = palette ? palette.body(level, flash) : bodyGradient(ctx, level, flash)
    ctx.fill()
    ctx.save()
    ctx.clip()
    if (depth > -3) {
      // Refract the live scene separately through each polished cut. A deep face
      // transmits an oblique, magnified patch of the engraved rings and passing wavefronts.
      const bendX = size * (optics.dx * ct - optics.dy * st)
      const bendY = size * (optics.dx * st + optics.dy * ct)
      const xx = 1.12 + .26 * cos(normal), xy = sin(normal) * .20
      const yx = cos(normal) * .11, yy = 1.12 + .18 * sin(normal)
      const det = xx * yy - xy * yx
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
      for (const v of corners) {
        const tx = size * (v.x * ct - v.y * st)
        const ty = size * (v.x * st + v.y * ct)
        const u = (tx * yy - ty * yx) / det, s = (ty * xx - tx * xy) / det
        left = Math.min(left, u - 1)
        right = Math.max(right, u + 1)
        top = Math.min(top, s - 1)
        bottom = Math.max(bottom, s + 1)
      }
      const uv = glass.texture.width / (glass.halfExtent * 2)
      ctx.save()
      ctx.scale(1 / size, 1 / size)
      ctx.rotate(-tilt)
      ctx.transform(xx, xy, yx, yy, 0, 0)
      ctx.globalAlpha *= optics.transmission * (size > .4 ? .85 : .72)
      ctx.drawImage(glass.texture, (glass.halfExtent + x + bendX + left) * uv, (glass.halfExtent + y + bendY + top) * uv,
        (right - left) * uv, (bottom - top) * uv, left, top, right - left, bottom - top)
      ctx.restore()
    }
    if (size > .4 && depth > -6) {
      // Feathers and internal fracture planes seen through the polished facets.
      const first = corners[0], last = corners[corners.length - 1]
      const middle = corners.reduce((p, v) => ({ x: p.x + v.x / corners.length, y: p.y + v.y / corners.length }), { x: 0, y: 0 })
      const facet = ctx.createLinearGradient(first.x, first.y, middle.x + 10, middle.y + 25)
      facet.addColorStop(0, '#fff5d4b0')
      facet.addColorStop(1, '#a981d00c')
      ctx.fillStyle = facet
      segmentPath(ctx, [first, { x: middle.x + 4 * sin(i), y: middle.y + 6 }, last])
      ctx.fill()
      const veins = inclusionPaths(i)
      ctx.save()
      ctx.translate(sin(normal) * .9, 0)
      ctx.strokeStyle = '#351d4a95'
      ctx.lineWidth = .56
      ctx.stroke(veins.dark)
      ctx.strokeStyle = '#fff0df6e'
      ctx.lineWidth = .28
      ctx.stroke(veins.fine)
      ctx.fillStyle = '#50385c42'
      ctx.fill(veins.darkSheet)
      ctx.fillStyle = '#eedced32'
      ctx.fill(veins.lightSheet)
      ctx.restore()
    }
    const streak = .15 + .67 * (.5 + .5 * sin(normal + light))
    ctx.fillStyle = palette ? palette.specular(streak, flash) : specularGradient(ctx, streak, flash)
    ctx.fillRect(-35, -98, 70, 196)
    ctx.restore()
    segmentPath(ctx, corners)
    ctx.strokeStyle = depth > 0 ? 'rgba(255,227,195,.71)' : 'rgba(118,82,123,.55)'
    ctx.lineWidth = .46 + optics.rim * 1.8
    ctx.stroke()
  }
  ctx.restore()
}

function beam(ctx: Context, x: number, y: number, dx: number, dy: number, spread: number, color: string) {
  const gradient = ctx.createLinearGradient(x, y, x + dx, y + dy)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, '#0000')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + dx, y + dy - spread)
  ctx.lineTo(x + dx * 1.13, y + dy + spread)
  ctx.closePath()
  ctx.fill()
}

export function createCrystalStage(ctx: Context, w: number, h: number, dark: boolean) {
  const backdrop = document.createElement('canvas')
  const backingScale = Math.min(1, 1500 / Math.max(w, h))
  backdrop.width = Math.max(1, Math.ceil(w * backingScale))
  backdrop.height = Math.max(1, Math.ceil(h * backingScale))
  const background = backdrop.getContext('2d')
  if (background) drawAtmosphere(background, backdrop.width, backdrop.height, dark)
  const outerTicks = radialTicks(156, 97, 13), innerTicks = radialTicks(72, 72, 6)
  const star = makeStar(), seal = makeSeal()
  const etching = engraveRings()
  const narrow = w < 710
  const drawRipples = makeRipples(w, h, dark)
  const splinterPalette = satelliteLighting(ctx)
  const quartzSample = makeOpticalSample(narrow ? 236 : 360, 130)
  const splinterSamples = Array.from({length: 5}, () => makeOpticalSample(narrow ? 60 : 80, 23))
  const brass = dark ? ['#563c3c', '#ffdc95', '#a87658', '#f3cc87', '#66423e'] :
    ['#795447', '#dbaf71', '#976b49', '#f3dca0', '#765246']
  const ink = dark ? '#d8ae7d' : '#836049'
  return ({ time, progress, pointerX, pointerY, reveal, finaleProgress: finale = 0, wakes }: StageFrame) => {
    ctx.drawImage(backdrop, 0, 0, w, h)
    const crossing = smooth(.035, .54, progress), returnToCenter = smooth(.75, .985, progress)
    const drift = crossing * (1 - returnToCenter)
    const approachX = (narrow ? .57 : .75) + crossing * (narrow ? .29 : .12)
    const approachY = (narrow ? .30 : .43) - crossing * (narrow ? .03 : .11)
    const x = w * (approachX + (.5 - approachX) * returnToCenter + reveal * .31) + pointerX * 9
    const y = h * (approachY + (.46 - approachY) * returnToCenter - reveal * .14) + pointerY * 6
    const r = Math.min(w * (narrow ? .449 : .275), h * (narrow ? .256 : .408)) * (1 - .08 * drift - .14 * reveal)
    const scale = r / 100
    const yaw = time * .20 + progress * 3.4 + pointerX * .34
    // The metal responds as a heavy rotating disc; quartz responds to the same
    // scroll impulse later, on a different axis, with much faster oscillation.
    const charge = smooth(.20, mirrorImpactAt, finale) * (1 - smooth(mirrorImpactAt, .95, finale))
    const elapsed = Math.max(0, finale - mirrorImpactAt)
    const sealShock = Math.exp(-18 * elapsed) * sin(elapsed * 90)
    const rimShift = charge * (.8 + 1.9 * Math.abs(sin(finale * 76))) + 3.8 * Math.abs(sealShock)
    const camera = mirrorCamera(finale, w, h)
    drawRipples(ctx, time, x * camera.scale + camera.x, y * camera.scale + camera.y, r * camera.scale, wakes)
    ctx.save()
    ctx.transform(camera.scale, 0, 0, camera.scale, camera.x, camera.y)
    ctx.save()
    ctx.globalAlpha = 1 - .32 * drift - .32 * reveal
    ctx.translate(x + charge * sin(finale * 94) * 5 + sealShock * 13,
      y + charge * cos(finale * 71) * 2 - sealShock * 4)
    ctx.scale(scale, scale)

    ctx.save()
    const roll = -.1 + pointerX * .035 + .09 * returnToCenter + .08 * drift + charge * sin(finale * 49) * .026 + sealShock * .075
    const aspect = .95 + pointerY * .022 - .12 * drift
    ctx.rotate(roll)
    ctx.scale(1, aspect)
    const metal = ctx.createLinearGradient(-90, 65, 86, -72)
    brass.forEach((c, i) => metal.addColorStop(i / 4, c))
    ctx.strokeStyle = dark ? '#281b24' : '#957868'
    ctx.lineWidth = 4.5
    ellipse(ctx, 0, 1.4, 99, 99)
    ctx.strokeStyle = metal
    ctx.lineWidth = 3
    ellipse(ctx, 0, 0, 99, 99)
    ctx.lineWidth = .56
    for (const radius of [101.6, 97.7, 92.5, 91.5, 80.6, 79, 74, 61]) ellipse(ctx, 0, 0, radius, radius)
    ctx.save()
    ctx.rotate(time * .063 + progress * 2.38 + pointerX * .1)
    ctx.strokeStyle = ink
    ctx.lineWidth = .42
    ctx.stroke(outerTicks)
    if (rimShift > .04) {
      ctx.save()
      ctx.translate(rimShift * .94, rimShift * .19)
      ctx.strokeStyle = '#ef688ab8'
      ctx.lineWidth = .85
      ctx.stroke(etching.runes)
      ellipse(ctx, 0, 0, 92.5, 92.5)
      ctx.translate(-1.88 * rimShift, -.38 * rimShift)
      ctx.strokeStyle = '#71dce6c4'
      ctx.stroke(etching.runes)
      ellipse(ctx, 0, 0, 92.5, 92.5)
      ctx.restore()
    }
    // Line the punch in dark metal, then catch its bevel with a displaced leaf edge.
    ctx.save()
    ctx.translate(.12, .34)
    ctx.strokeStyle = dark ? '#251326' : '#7b5147'
    ctx.lineWidth = 1.56
    ctx.stroke(etching.runes)
    ctx.restore()
    ctx.strokeStyle = dark ? '#ffda9b' : '#8c542d'
    ctx.lineWidth = .8
    ctx.stroke(etching.runes)
    ctx.strokeStyle = metal
    ctx.lineWidth = .52
    ctx.stroke(etching.satellites)
    ctx.restore()
    ctx.save()
    ctx.rotate(-time * .089 - progress * 2.84 + pointerY * .08)
    ctx.strokeStyle = metal
    ctx.lineWidth = .51
    ctx.stroke(seal)
    ctx.strokeStyle = dark ? '#e5bfa086' : '#9b716786'
    ctx.lineWidth = .39
    ctx.stroke(etching.constellations)
    ctx.lineWidth = .31
    ctx.stroke(innerTicks)
    ctx.restore()
    ctx.restore()
    ctx.restore()
    // The quartz passes diagonally under the seal, returns for the last cut,
    // then drifts out into a separate pool of light on the other side of the title.
    const quartzX = (narrow ? .56 : .73) - crossing * (narrow ? .36 : .49)
    const quartzY = (narrow ? .30 : .41) + crossing * (narrow ? .31 : .23)
    const quartzLag = Math.max(0, finale - .755)
    const quartzShock = Math.exp(-16 * quartzLag) * sin(quartzLag * 124)
    const offset = smooth(.01, .32, finale) * (1 - smooth(mirrorImpactAt, 1, finale))
    const quartzSplit = charge * (.45 + 1.08 * Math.abs(cos(finale * 103))) + 2.1 * Math.abs(quartzShock)
    const originX = w * (quartzX + (.5 - quartzX) * returnToCenter - offset * .13) + pointerX * 14
    const originY = h * (quartzY + (.45 - quartzY) * returnToCenter + offset * .095) + pointerY * 10
    const impulse = Math.max(0, Math.min(1, (finale - mirrorShardsAt) / (1 - mirrorShardsAt)))
    const flight = 1 - (1 - impulse) ** 2.2
    const gx = originX * (1 - flight) + (w * .17 + 7 * sin(time * .58)) * flight
      + charge * sin(finale * 143 + .8) * 2.7 - quartzShock * 6
    const gy = originY * (1 - flight) + (h * .71 + 6 * cos(time * .47)) * flight
      + h * .075 * sin(impulse * Math.PI) - charge * cos(finale * 121) * 7 + quartzShock * 18
    const coreTilt = -.055 + sin(time * .28) * .043 + pointerX * .025 - 1.04 * flight
    ctx.save()
    ctx.globalAlpha = 1 - .34 * drift - .23 * reveal
    quartzSample.capture(ctx, gx, gy, scale, time)
    for (let i = 0; i < splinterSamples.length; i++) {
      const orbit = i * turn / 5 - .49 + time * .075 + progress * 1.74
      const piece = satellitePose(i, finale, time, orbit, originX, originY, scale, w, h, pointerX)
      const dx = (piece.x - gx) / scale, dy = (piece.y - gy) / scale
      // In orbit all six minerals fit in one sample. Only a stone escaping its
      // edge needs another, much smaller texture from its new location.
      const shared = Math.max(Math.abs(dx), Math.abs(dy)) < quartzSample.halfExtent - 23
      const sample = shared ? quartzSample : splinterSamples[i]
      if (!shared) sample.capture(ctx, piece.x, piece.y, scale, time)
      ctx.save()
      ctx.translate(shared ? gx : piece.x, shared ? gy : piece.y)
      ctx.scale(scale, scale)
      drawGem(ctx, shared ? dx : 0, shared ? dy : 0, piece.size, piece.tilt, yaw + i * .93 + piece.turn,
        pointerX * .9 + time * .23, dark, sample, piece.split, splinterPalette)
      ctx.restore()
    }
    ctx.translate(gx, gy)
    ctx.scale(scale, scale)
    glow(ctx, 0, 2, 62, 76, dark ? '#ca85b336' : '#fff2dba4')
    const cast = pointerX * 28 + sin(time * .33) * 13 + progress * 22
    const bob = sin(time * .67) * 2.8
    beam(ctx, -5, -17 + bob, -79 - cast, 36 + pointerY * 13, 4.9, dark ? '#e9c5f15a' : '#a489bc56')
    beam(ctx, -4, -15 + bob, -92 - cast, 28 + pointerY * 9, 1.2, dark ? '#ffe8c790' : '#fff8e5e0')
    beam(ctx, 4, 9 + bob, 77 + cast, 23 - pointerY * 18, 3.8, dark ? '#f8d79c52' : '#b3806563')
    beam(ctx, 4, 10 + bob, 73 + cast, 18 - pointerY * 15, 1.3, dark ? '#fae0f185' : '#fff3e4cb')
    drawGem(ctx, 0, bob, .72 - .12 * flight, coreTilt,
      yaw + quartzShock * .32 + flight * 1.72, pointerX * .73 + sin(time * .37) * .56, dark, quartzSample, quartzSplit)
    ctx.rotate(coreTilt)
    const starX = -4 + sin(yaw) * 12, starY = -28 + bob + sin(time * .4) * 3
    const glitter = .52 + .48 * Math.pow(.5 + .5 * cos(time * .89 + pointerX), 6)
    glow(ctx, starX, starY, 6 * glitter, 6 * glitter, dark ? '#ffedb695' : '#fff1caa0')
    ctx.translate(starX, starY)
    ctx.rotate(.23)
    ctx.scale(glitter, glitter * .65)
    ctx.fillStyle = '#fff0d5'
    ctx.fill(star)
    ctx.restore()
    ctx.restore()
  }
}
