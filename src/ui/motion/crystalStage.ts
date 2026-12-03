import { drawOrbitSparks, engraveRings, makeFloor } from './summoningCircle'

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
  // Inclined, tapering washes suggest theatre silk without a tiled fabric texture.
  for (let i = 0; i < 15; i++) {
    const y = h * (.51 + i * .046)
    const wash = ctx.createLinearGradient(w * .48, y - h * .07, w * .50, y + h * .09)
    wash.addColorStop(0, dark ? '#4d254200' : '#fff3dc00')
    wash.addColorStop(.48, dark ? '#7e526211' : '#886b7410')
    wash.addColorStop(.55, dark ? '#13091918' : '#fff9e826')
    wash.addColorStop(1, '#0000')
    ctx.fillStyle = wash
    ctx.beginPath()
    ctx.moveTo(-w * .1, y + h * .16)
    ctx.bezierCurveTo(w * .24, y + h * .32, w * .83, y - h * .35, w * 1.1, y - h * .38 + sin(i * .56) * h * .04)
    ctx.bezierCurveTo(w * .81, y - h * .25, w * .22, y + h * .39, -w * .1, y + h * .21)
    ctx.fill()
  }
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

function drawGem(ctx: Context, x: number, y: number, size: number, tilt: number, yaw: number, light: number, dark: boolean) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.scale(size, size)
  const verts = crystal.map(v => {
    const z = sin(yaw) * v.x + cos(yaw) * v.z
    return { x: cos(yaw) * v.x - sin(yaw) * v.z, y: v.y + z * .14, z }
  })
  const order = faces.map((f, i) => ({ f, i, depth: f.reduce((sum, v) => sum + verts[v].z, 0) / f.length }))
    .sort((a, b) => a.depth - b.depth)
  for (const { f, i, depth } of order) {
    const corners = f.map(v => verts[v])
    const normal = yaw - (Math.floor(i / 4) + .72) * turn / 6
    const flash = Math.pow(Math.max(0, cos(normal + light)), 4)
    const level = 19 + (depth + 24) * .40 + flash * 19 + (i % 4 === 0 ? 11 : 0) + (dark ? 0 : 2)
    const fill = ctx.createLinearGradient(-28, -67, 33, 58)
    fill.addColorStop(0, `hsl(${286 + flash * 28} 46% ${level + 19}%)`)
    fill.addColorStop(.32, `hsl(289 34% ${level + 4}%)`)
    fill.addColorStop(.59, `hsl(${269 + flash * 16} 31% ${level - 4}%)`)
    fill.addColorStop(.84, `hsl(${281 + flash * 49} 42% ${level + 9}%)`)
    fill.addColorStop(1, `hsl(34 55% ${level + 18}%)`)
    segmentPath(ctx, corners)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.save()
    ctx.clip()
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
      // The brass rings appear a second time through each plane, displaced and
      // inverted according to the face angle. Their edges separate into two colours.
      for (let band = 0; band < 3; band++) {
        const bend = 21 * sin(normal + band * 2.4 + light * .46)
        const edge = -47 + band * 43 + bend
        const reflected = ctx.createLinearGradient(-31, edge + 18, 23, edge - 16)
        reflected.addColorStop(0, '#f9cc9000')
        reflected.addColorStop(.42, '#e9cb9670')
        reflected.addColorStop(.49, '#ffe7afba')
        reflected.addColorStop(.55, '#705c9c99')
        reflected.addColorStop(1, '#524c7800')
        ctx.fillStyle = reflected
        ctx.beginPath()
        ctx.moveTo(-34, edge + 8)
        ctx.quadraticCurveTo(-2, edge - 3 - bend, 34, edge - 13)
        ctx.lineTo(34, edge - 10)
        ctx.quadraticCurveTo(-2, edge + 2 - bend, -34, edge + 14)
        ctx.closePath()
        ctx.fill()
      }
      // Distinct translucent mineral sheets fracture at sharp angles inside the quartz.
      for (let k = 0; k < 49; k++) {
        const seed = k * 63 + i * 23
        const px = noise(seed + 11) * 72 - 36 + sin(normal) * .9
        const py = noise(seed + 41) * 142 - 64
        const length = 2 + noise(seed + 17) * 15
        ctx.strokeStyle = k % 4 ? '#fff0df6e' : '#351d4a95'
        ctx.lineWidth = k % 4 ? .28 : .56
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(px + length * .36, py - length * .4)
        ctx.lineTo(px + length, py - length * .55 - noise(seed) * 3)
        ctx.stroke()
        if (k % 3 === 0) {
          ctx.lineTo(px + length * .32, py - length * .1)
          ctx.closePath()
          ctx.fillStyle = k % 2 ? '#eedced32' : '#50385c42'
          ctx.fill()
        }
      }
    }
    const gleam = ctx.createLinearGradient(-24, -54, 26, 64)
    const streak = .15 + .67 * (.5 + .5 * sin(normal + light))
    gleam.addColorStop(Math.max(0, streak - .12), '#fff3d800')
    gleam.addColorStop(streak, `rgba(255,241,221,${.18 + flash * .4})`)
    gleam.addColorStop(Math.min(1, streak + .055), '#fff3d800')
    ctx.fillStyle = gleam
    ctx.fillRect(-35, -98, 70, 196)
    ctx.restore()
    segmentPath(ctx, corners)
    ctx.strokeStyle = depth > 0 ? 'rgba(255,227,195,.71)' : 'rgba(118,82,123,.55)'
    ctx.lineWidth = .46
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
  const drawFloor = makeFloor(w, h, dark)
  const brass = dark ? ['#563c3c', '#ffdc95', '#a87658', '#f3cc87', '#66423e'] :
    ['#795447', '#dbaf71', '#976b49', '#f3dca0', '#765246']
  const ink = dark ? '#d8ae7d' : '#836049'
  return ({ time, progress, pointerX, pointerY, reveal }: StageFrame) => {
    ctx.drawImage(backdrop, 0, 0, w, h)
    const narrow = w < 710
    const crossing = smooth(.035, .54, progress), returnToCenter = smooth(.75, .985, progress)
    const drift = crossing * (1 - returnToCenter)
    const approachX = (narrow ? .57 : .75) + crossing * (narrow ? .29 : .12)
    const approachY = (narrow ? .30 : .43) - crossing * (narrow ? .03 : .11)
    const x = w * (approachX + (.5 - approachX) * returnToCenter + reveal * .31) + pointerX * 9
    const y = h * (approachY + (.46 - approachY) * returnToCenter - reveal * .14) + pointerY * 6
    const r = Math.min(w * (narrow ? .449 : .275), h * (narrow ? .256 : .408)) * (1 - .08 * drift - .14 * reveal)
    const scale = r / 100
    const yaw = time * .20 + progress * 3.4 + pointerX * .34
    drawFloor(ctx, time, x, y, pointerX, pointerY, r * 1.28)
    ctx.save()
    ctx.globalAlpha = 1 - .32 * drift - .32 * reveal
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    glow(ctx, 7, 1, 138, 107, dark ? '#d393a52e' : '#fff5e195')

    ctx.save()
    ctx.rotate(-.1 + pointerX * .035 + .09 * returnToCenter + .08 * drift)
    ctx.scale(1, .95 + pointerY * .022 - .12 * drift)
    const metal = ctx.createLinearGradient(-90, 65, 86, -72)
    brass.forEach((c, i) => metal.addColorStop(i / 4, c))
    drawOrbitSparks(ctx, time, progress, dark)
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
    const gx = w * (quartzX + (.5 - quartzX) * returnToCenter - reveal * .31) + pointerX * 14
    const gy = h * (quartzY + (.45 - quartzY) * returnToCenter + reveal * .17) + pointerY * 10
    ctx.save()
    ctx.globalAlpha = 1 - .34 * drift - .23 * reveal
    ctx.translate(gx, gy)
    ctx.scale(scale, scale)
    glow(ctx, 0, 2, 62, 76, dark ? '#ca85b336' : '#fff2dba4')
    const cast = pointerX * 28 + sin(time * .33) * 13 + progress * 22
    const bob = sin(time * .67) * 2.8
    beam(ctx, -5, -17 + bob, -79 - cast, 36 + pointerY * 13, 4.9, dark ? '#e9c5f15a' : '#a489bc56')
    beam(ctx, -4, -15 + bob, -92 - cast, 28 + pointerY * 9, 1.2, dark ? '#ffe8c790' : '#fff8e5e0')
    beam(ctx, 4, 9 + bob, 77 + cast, 23 - pointerY * 18, 3.8, dark ? '#f8d79c52' : '#b3806563')
    beam(ctx, 4, 10 + bob, 73 + cast, 18 - pointerY * 15, 1.3, dark ? '#fae0f185' : '#fff3e4cb')
    for (let i = 0; i < 5; i++) {
      const orbit = i * turn / 5 - .49 + time * .075 + progress * 1.74
      const sx = cos(orbit) * (70 + 6 * sin(i)) + pointerX * (i % 2 ? 4 : -3)
      const sy = sin(orbit) * 53 + sin(time * .75 + i) * 3.6
      const size = .11 + (.5 + .5 * sin(orbit)) * .08
      drawGem(ctx, sx, sy, size, sin(orbit + time * .20) * .76, yaw + i * .93, pointerX * .9 + time * .23, dark)
    }
    drawGem(ctx, 0, bob, .72, -.055 + sin(time * .28) * .043 + pointerX * .025,
      yaw, pointerX * .73 + sin(time * .37) * .56, dark)
    const starX = -4 + sin(yaw) * 12, starY = -28 + bob + sin(time * .4) * 3
    const glitter = .52 + .48 * Math.pow(.5 + .5 * cos(time * .89 + pointerX), 6)
    glow(ctx, starX, starY, 6 * glitter, 6 * glitter, dark ? '#ffedb695' : '#fff1caa0')
    ctx.translate(starX, starY)
    ctx.rotate(.23)
    ctx.scale(glitter, glitter * .65)
    ctx.fillStyle = '#fff0d5'
    ctx.fill(star)
    ctx.restore()
  }
}
