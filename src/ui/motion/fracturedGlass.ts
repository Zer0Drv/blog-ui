export type Point = { x: number; y: number }
type Cut = { from: Point; to: Point; start: number; duration: number; bevel: number }
type Pane = {
  center: Point; path: Path2D; left: number; top: number; width: number; height: number
  travel: Point; twist: number; fold: number; tone: number
}
export type Glass = { width: number; height: number; cuts: Cut[]; panes: Pane[] }
type Brush = CanvasRenderingContext2D

// The same six through-cuts both score the surface and split its polygons.
// Two glancing cuts leave a particularly long, narrow splinter toward the left.
const scores = [
  [0, .81, .94, 0, 0, .46, 1.6],
  [.44, 0, 1, .94, .13, .45, .95],
  [.13, 1, .77, 0, .29, .49, 1.2],
  [1, .73, 0, .37, .43, .46, .8],
  [0, .64, .66, 0, .52, .45, .96],
  [1, .13, .64, 1, .64, .36, .74],
] as const

const clamp = (x: number) => Math.max(0, Math.min(1, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const signedDistance = (cut: Cut, p: Point) =>
  (cut.to.x - cut.from.x) * (p.y - cut.from.y) - (cut.to.y - cut.from.y) * (p.x - cut.from.x)

function cleave(polygon: Point[], cut: Cut): Point[][] {
  const negative: Point[] = [], positive: Point[] = []
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    const va = signedDistance(cut, a), vb = signedDistance(cut, b)
    if (va <= 0) negative.push(a)
    if (va >= 0) positive.push(a)
    if (va * vb < 0) {
      const t = va / (va - vb)
      const hit = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
      negative.push(hit)
      positive.push(hit)
    }
  }
  return [positive, negative].filter(part => part.length >= 3)
}

export function makeGlass(width: number, height: number): Glass {
  const cuts = scores.map(([x1, y1, x2, y2, start, duration, bevel]) => ({
    from: { x: x1 * width, y: y1 * height }, to: { x: x2 * width, y: y2 * height }, start, duration, bevel
  }))
  let faces: Point[][] = [[{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]]
  for (const cut of cuts) faces = faces.flatMap(face => cleave(face, cut))
  const panes = faces.map((vertices, i) => {
    const center = {
      x: vertices.reduce((sum, p) => sum + p.x, 0) / vertices.length,
      y: vertices.reduce((sum, p) => sum + p.y, 0) / vertices.length
    }
    const path = new Path2D()
    path.moveTo(vertices[0].x - center.x, vertices[0].y - center.y)
    for (const p of vertices.slice(1)) path.lineTo(p.x - center.x, p.y - center.y)
    path.closePath()
    const left = Math.max(0, Math.floor(Math.min(...vertices.map(p => p.x))))
    const right = Math.min(width, Math.ceil(Math.max(...vertices.map(p => p.x))))
    const top = Math.max(0, Math.floor(Math.min(...vertices.map(p => p.y))))
    const bottom = Math.min(height, Math.ceil(Math.max(...vertices.map(p => p.y))))
    const side = Math.sign(signedDistance(cuts[0], center)) || 1
    const tone = (i * .61803398875 + .21) % 1
    return {
      center, path, left, top, width: right - left, height: bottom - top, tone,
      travel: { x: (center.x - width * .45) * 1.8 + side * width * (.16 + tone * .1),
        y: (center.y - height * .42) * 1.35 + side * height * (.13 + tone * .24) },
      twist: side * (.13 + tone * .61), fold: side * (.87 + tone * 1.47)
    }
  }).filter(pane => pane.width > 0 && pane.height > 0)
  return { width, height, cuts, panes }
}

function strokeCut(ctx: Brush, from: Point, to: Point, start: number, end: number) {
  ctx.beginPath()
  ctx.moveTo(lerp(from.x, to.x, start), lerp(from.y, to.y, start))
  ctx.lineTo(lerp(from.x, to.x, end), lerp(from.y, to.y, end))
  ctx.stroke()
}

export function drawPressure(ctx: Brush, glass: Glass, stress: number) {
  const { width, height } = glass
  const veil = ctx.createLinearGradient(0, height, width, 0)
  veil.addColorStop(0, 'rgba(22,6,36,' + stress * .3 + ')')
  veil.addColorStop(.44, 'rgba(137,83,111,0)')
  veil.addColorStop(.66, 'rgba(223,166,101,' + stress * .095 + ')')
  veil.addColorStop(1, 'rgba(24,9,37,' + stress * .29 + ')')
  ctx.fillStyle = veil
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  for (const [i, cut] of glass.cuts.slice(0, 3).entries()) {
    const position = (.19 + i * .24 + stress * .33) % .93
    const span = .009 + stress * .045
    ctx.strokeStyle = i === 0 ? '#ffdc9d' : '#dcb4d9'
    ctx.globalAlpha = stress * .52
    ctx.lineWidth = .65
    strokeCut(ctx, cut.from, cut.to, position, Math.min(1, position + span * 2))
    ctx.globalAlpha = stress * .82
    ctx.lineWidth = 1.15
    strokeCut(ctx, cut.from, cut.to, position + span * .65, position + span * .93)
  }
  ctx.restore()
}

// Exposures have actual stage pixels. Their split only shows inside the panes
// that slip, so the rest of the underlying moving scene remains visible.
export function splitExposure(image: HTMLCanvasElement) {
  return ['#fb86ac', '#74e4ea'].map(tint => {
    const plate = document.createElement('canvas')
    plate.width = image.width
    plate.height = image.height
    const brush = plate.getContext('2d')
    if (brush) {
      brush.drawImage(image, 0, 0)
      brush.globalCompositeOperation = 'multiply'
      brush.fillStyle = tint
      brush.fillRect(0, 0, plate.width, plate.height)
      brush.globalCompositeOperation = 'destination-in'
      brush.drawImage(image, 0, 0)
    }
    return plate
  })
}

function reflect(ctx: Brush, glass: Glass, pane: Pane, plate: HTMLCanvasElement, dx = 0, dy = 0) {
  const sourceX = Math.max(0, Math.min(glass.width - pane.width, pane.left + dx))
  const sourceY = Math.max(0, Math.min(glass.height - pane.height, pane.top + dy))
  const sx = plate.width / glass.width, sy = plate.height / glass.height
  ctx.save()
  ctx.clip(pane.path)
  ctx.drawImage(plate, sourceX * sx, sourceY * sy, pane.width * sx, pane.height * sy,
    pane.left - pane.center.x, pane.top - pane.center.y, pane.width, pane.height)
  ctx.restore()
}

export function drawCracks(ctx: Brush, glass: Glass, progress: number, plates: HTMLCanvasElement[]) {
  const shifted = progress ** 1.45
  for (let i = 1; i < glass.panes.length; i += 3) {
    const pane = glass.panes[i], plate = plates[i % 2]
    if (!plate) continue
    const shift = (i % 2 ? -1 : 1) * Math.min(24, glass.width * .024) * shifted
    ctx.save()
    ctx.translate(pane.center.x, pane.center.y)
    ctx.globalAlpha = shifted * (.25 + pane.tone * .30)
    reflect(ctx, glass, pane, plate, shift, shift * .31)
    ctx.restore()
  }
  for (const cut of glass.cuts) {
    const t = clamp((progress - cut.start) / cut.duration)
    if (t === 0) continue
    const growth = t * (2 - t)
    const dx = cut.to.x - cut.from.x, dy = cut.to.y - cut.from.y, length = Math.hypot(dx, dy)
    const offset = (1 + 4.2 * shifted) * cut.bevel
    const nx = -dy / length * offset, ny = dx / length * offset
    ctx.save()
    ctx.translate(nx, ny)
    ctx.strokeStyle = '#e8709ab9'
    ctx.lineWidth = cut.bevel * 1.3
    strokeCut(ctx, cut.from, cut.to, 0, growth)
    ctx.translate(-2 * nx, -2 * ny)
    ctx.strokeStyle = '#77c9d4cf'
    strokeCut(ctx, cut.from, cut.to, 0, growth)
    ctx.restore()
    ctx.strokeStyle = '#211126e8'
    ctx.lineWidth = cut.bevel * (2 + shifted * 1.4)
    strokeCut(ctx, cut.from, cut.to, 0, growth)
    ctx.strokeStyle = '#fae5c6df'
    ctx.lineWidth = cut.bevel * .88
    strokeCut(ctx, cut.from, cut.to, 0, growth)
    if (growth < 1) {
      ctx.strokeStyle = '#fff0d4'
      ctx.lineWidth = cut.bevel * 1.7
      strokeCut(ctx, cut.from, cut.to, Math.max(0, growth - .043), growth)
    }
  }
}

export function drawImpact(ctx: Brush, glass: Glass, t: number) {
  const { width, height } = glass
  // A hard ink exposure holds comfortably if the reader parks on the impact.
  ctx.fillStyle = 'rgba(19,9,28,' + .62 * (1 - t) + ')'
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.globalAlpha = 1 - t * .65
  for (const [i, cut] of glass.cuts.entries()) {
    const length = Math.hypot(cut.to.x - cut.from.x, cut.to.y - cut.from.y)
    const thickness = (i === 0 ? 7 : 2.8) * Math.min(1, width / 800)
    const offsetX = (cut.from.y - cut.to.y) / length * thickness
    const offsetY = (cut.to.x - cut.from.x) / length * thickness
    const crest = .19 + (i * .23) % .57
    ctx.fillStyle = i % 2 ? '#c699b8' : '#ffe6bb'
    ctx.beginPath()
    ctx.moveTo(cut.from.x, cut.from.y)
    ctx.lineTo(lerp(cut.from.x, cut.to.x, crest) + offsetX, lerp(cut.from.y, cut.to.y, crest) + offsetY)
    ctx.lineTo(cut.to.x, cut.to.y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

export function drawShards(ctx: Brush, glass: Glass, t: number, plate?: HTMLCanvasElement) {
  const fly = t * (.5 + t * .98)
  for (const pane of glass.panes) {
    ctx.save()
    ctx.globalAlpha = 1 - t ** 1.35
    ctx.translate(pane.center.x + pane.travel.x * fly, pane.center.y + pane.travel.y * fly + glass.height * t ** 2 * .22)
    ctx.rotate(pane.twist * t)
    ctx.transform(Math.cos(pane.fold * t), 0, pane.twist * t * .32, 1 + t * .06, 0, 0)
    if (plate) reflect(ctx, glass, pane, plate, pane.twist * t * 23, pane.fold * t * 12)
    const size = Math.max(pane.width, pane.height)
    const sweep = (t * 1.45 + pane.tone - .75) * size
    const shine = ctx.createLinearGradient(sweep - size * .38, -size * .23, sweep + size * .40, size * .13)
    shine.addColorStop(0, '#45345443')
    shine.addColorStop(.42, '#ae8dad20')
    shine.addColorStop(.505, '#ffedceba')
    shine.addColorStop(.54, '#b3d9d664')
    shine.addColorStop(1, '#351d4152')
    ctx.fillStyle = shine
    ctx.fill(pane.path)
    ctx.strokeStyle = '#26172bc4'
    ctx.lineWidth = 2.8
    ctx.stroke(pane.path)
    ctx.strokeStyle = '#ffe7c4e0'
    ctx.lineWidth = 1.05
    ctx.stroke(pane.path)
    ctx.restore()
  }
}
