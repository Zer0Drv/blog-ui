export type Point = { x: number; y: number }
type Seam = { points: Point[]; start: number; duration: number; hairline?: boolean }
type Pane = { x: number; y: number; path: Path2D; speed: number; spin: number; bend: number; size: number; left: number; top: number; width: number; height: number }
type Mote = { angle: number; distance: number; phase: number; width: number }
type Glass = { width: number; height: number; at: Point; radius: number; seams: Seam[]; panes: Pane[]; motes: Mote[] }
type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const noise = (i: number) => { const n = Math.sin(i * 127.1 + 9.2) * 43758.54; return n - Math.floor(n) }

export function makeGlass(width: number, height: number, at: Point): Glass {
  const rim = [[0, 0], [.19, 0], [.46, 0], [.74, 0], [1, 0], [1, .33], [1, .71], [1, 1],
    [.73, 1], [.41, 1], [.15, 1], [0, 1], [0, .67], [0, .31]].map(([x, y]) => ({ x: x * width, y: y * height }))
  const rings = [rim.map(() => at), ...[.16, .49].map((r, j) => rim.map((p, i) => {
    const k = r * (.65 + noise(i + j * 20) * .7)
    const wobble = (noise(i + 30 * j) - .5) * k * .20
    return { x: lerp(at.x, p.x, k) - (p.y - at.y) * wobble, y: lerp(at.y, p.y, k) + (p.x - at.x) * wobble }
  })), rim]
  const seams: Seam[] = []
  const panes: Pane[] = []
  function seam(a: Point, b: Point, seed: number, start: number, duration: number) {
    const dx = b.x - a.x, dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    const points = [a]
    for (let k = 1; k <= 3; k++) {
      const t = k / 4 + (noise(seed + k) - .5) * .10
      const kink = (noise(seed + k * 9) - .5) * Math.min(14, length * .15) / (length || 1)
      points.push({ x: lerp(a.x, b.x, t) - dy * kink, y: lerp(a.y, b.y, t) + dx * kink })
    }
    points.push(b)
    seams.push({ points, start, duration })
    if (duration > .20 && seed % 3 === 0) {
      const spur = points[2], side = seed % 2 ? .20 : -.16
      const end = { x: spur.x + dx * .29 - dy * side, y: spur.y + dy * .29 + dx * side }
      seams.push({ points: [spur, { x: lerp(spur.x, end.x, .56) + dx * .024, y: lerp(spur.y, end.y, .56) }, end],
        start: start + duration * .52, duration: duration * .77, hairline: true })
    }
    return points
  }
  const spokes = rings.slice(1).map((ring, j) => ring.map((p, i) => seam(rings[j][i], p, j * 50 + i,
    [0, .18, .43][j] + noise(i + 5) * .13, [.24, .31, .40][j])))
  const links = rings.slice(1, 3).map((ring, j) => ring.map((p, i) =>
    seam(p, ring[(i + 1) % rim.length], 200 + j * 50 + i, .22 + j * .27 + noise(i + 77) * .19, .19)))
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < rim.length; i++) {
      const next = (i + 1) % rim.length
      const outer = links[j]?.[i] ?? [rim[i], rim[next]]
      const inner = links[j - 1]?.[i] ?? [at]
      const vertices = [...spokes[j][i], ...outer.slice(1), ...spokes[j][next].slice(0, -1).reverse(), ...inner.slice(0, -1).reverse()]
      const corners = [rings[j][i], rings[j + 1][i], rings[j + 1][next], rings[j][next]]
      const x = corners.reduce((v, p) => v + p.x, 0) / 4, y = corners.reduce((v, p) => v + p.y, 0) / 4
      const path = new Path2D()
      vertices.forEach((p, k) => k ? path.lineTo(p.x - x, p.y - y) : path.moveTo(p.x - x, p.y - y))
      path.closePath()
      const left = Math.max(0, Math.floor(Math.min(...vertices.map(p => p.x)) - 2))
      const right = Math.min(width, Math.ceil(Math.max(...vertices.map(p => p.x)) + 2))
      const top = Math.max(0, Math.floor(Math.min(...vertices.map(p => p.y)) - 2))
      const bottom = Math.min(height, Math.ceil(Math.max(...vertices.map(p => p.y)) + 2))
      const widthOfPane = right - left, heightOfPane = bottom - top
      const seed = i + 15 * j
      panes.push({ x, y, path, left, top, width: widthOfPane, height: heightOfPane, size: Math.max(widthOfPane, heightOfPane),
        speed: .94 + noise(seed + 89) * 1.1, spin: (noise(seed + 47) - .5) * 1.9, bend: .8 + noise(seed + 69) * 2 })
    }
  }
  const motes = Array.from({ length: width < 650 ? 30 : 48 }, (_, i) => ({
    angle: i * 2.39996 + noise(i) * .22, distance: .22 + noise(i + 49) * .85, phase: noise(i + 32), width: .4 + noise(i + 84) * 1.15
  }))
  return { at, width, height, radius: Math.hypot(width, height) * .57, seams, panes, motes }
}

export function drawPressure(ctx: Brush, glass: Glass, elapsed: number, stress: number) {
  const { at, radius, width, height, motes } = glass
  const vignette = ctx.createRadialGradient(at.x, at.y, 2, at.x, at.y, radius)
  vignette.addColorStop(0, 'rgba(250,197,136,' + stress * .14 + ')')
  vignette.addColorStop(.35, 'rgba(41,12,41,0)')
  vignette.addColorStop(1, 'rgba(19,5,23,' + stress * .31 + ')')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(at.x, at.y)
  for (const mote of motes) {
    const t = (mote.phase + elapsed / 2400 + .65 * stress ** 2) % 1
    const r = radius * mote.distance * (1 - t) ** 1.55
    const length = radius * (.005 + .042 * stress ** 2) * (.35 + t)
    const angle = mote.angle + .115 * (1 - t)
    const dx = Math.cos(angle), dy = Math.sin(angle)
    ctx.globalAlpha = Math.sin(t * Math.PI) * stress * .78
    ctx.strokeStyle = mote.phase > .62 ? '#ffe5ad' : '#e8adc8'
    ctx.lineWidth = mote.width
    ctx.beginPath()
    ctx.moveTo(dx * r, dy * r)
    ctx.lineTo(dx * (r + length) - dy * length * .12, dy * (r + length) + dx * length * .12)
    ctx.stroke()
  }
  ctx.scale(1, .62)
  for (let i = 0; i < 3; i++) {
    const t = (elapsed / 1340 + i / 3) % 1
    ctx.globalAlpha = Math.sin(t * Math.PI) ** 2 * stress * .39
    ctx.strokeStyle = i === 1 ? '#d58fc7' : '#ffe7ad'
    ctx.lineWidth = .8 + stress * .5
    ctx.beginPath()
    ctx.arc(0, 0, 4 + (1 - t) ** 2 * radius * .30, 0, tau)
    ctx.stroke()
  }
  ctx.restore()
}

// Tint real stage pixels once. During strain, offset these exposures only within
// a few distinct panes, leaving most of the live scene visible through the glass.
export function splitExposure(image: HTMLCanvasElement) {
  return ['#f477a0', '#70e1e5'].map(tint => {
    const plate = document.createElement('canvas')
    plate.width = image.width; plate.height = image.height
    const brush = plate.getContext('2d')
    if (brush) {
      brush.drawImage(image, 0, 0)
      brush.globalCompositeOperation = 'multiply'
      brush.fillStyle = tint; brush.fillRect(0, 0, plate.width, plate.height)
      brush.globalCompositeOperation = 'destination-in'
      brush.drawImage(image, 0, 0)
    }
    return plate
  })
}

export function drawCracks(ctx: Brush, glass: Glass, progress: number, plates: HTMLCanvasElement[]) {
  const shifted = progress ** 1.65
  for (let k = 4; k < glass.panes.length; k += 7) {
    const pane = glass.panes[k]
    const plate = plates[k % 2]
    if (!plate) continue
    ctx.save()
    ctx.translate(pane.x, pane.y)
    ctx.clip(pane.path)
    ctx.globalAlpha = shifted * .46
    const dx = (k % 2 ? -1 : 1) * (2 + 12 * shifted)
    ctx.drawImage(plate, pane.left * plate.width / glass.width, pane.top * plate.height / glass.height,
      pane.width * plate.width / glass.width, pane.height * plate.height / glass.height,
      pane.left - pane.x + dx, pane.top - pane.y + dx * .23, pane.width, pane.height)
    ctx.restore()
  }
  const main = new Path2D(), fine = new Path2D()
  for (const seam of glass.seams) {
    const t = clamp((progress - seam.start) / seam.duration)
    if (t <= 0) continue
    const path = seam.hairline ? fine : main
    const end = t * (seam.points.length - 1)
    path.moveTo(seam.points[0].x, seam.points[0].y)
    for (let i = 1; i < seam.points.length && i - 1 < end; i++) {
      const a = seam.points[i - 1], b = seam.points[i], step = Math.min(1, end - i + 1)
      path.lineTo(lerp(a.x, b.x, step), lerp(a.y, b.y, step))
    }
  }
  ctx.save()
  const offset = .4 + 2.9 * shifted
  ctx.translate(offset, .65 * offset); ctx.strokeStyle = 'rgba(239,83,144,.68)'; ctx.lineWidth = 1.25; ctx.stroke(main)
  ctx.translate(-2 * offset, -offset); ctx.strokeStyle = 'rgba(79,196,210,.68)'; ctx.stroke(main)
  ctx.restore()
  ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(38,17,32,.84)'; ctx.stroke(main)
  ctx.lineWidth = .95; ctx.strokeStyle = '#ffe8c5'; ctx.stroke(main)
  ctx.lineWidth = .65; ctx.strokeStyle = '#ffe1c9cf'; ctx.stroke(fine)
}

export function drawImpact(ctx: Brush, glass: Glass, t: number) {
  const { at, radius, width, height, motes } = glass
  ctx.fillStyle = 'rgba(21,8,30,' + (.55 * (1 - t)) + ')'; ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.globalAlpha = 1 - t * .68
  for (const mote of motes) {
    const angle = mote.angle, tip = (mote.phase > .78 ? .01 : .14 + mote.phase * .7) * radius
    const w = .0008 + mote.width * .002
    ctx.fillStyle = mote.phase < .72 ? '#ffe7bf' : '#ce80ab'
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * tip, Math.sin(angle) * tip)
    ctx.lineTo(Math.cos(angle - w) * radius * 1.8, Math.sin(angle - w) * radius * 1.8)
    ctx.lineTo(Math.cos(angle + w) * radius * 1.8, Math.sin(angle + w) * radius * 1.8)
    ctx.fill()
  }
  ctx.fillStyle = '#ffefc9'
  const spoke = radius * (.30 + .08 * t)
  ctx.beginPath(); ctx.moveTo(-spoke, 0); ctx.lineTo(-5, -4); ctx.lineTo(0, -spoke * .43)
  ctx.lineTo(4, -4); ctx.lineTo(spoke, 0); ctx.lineTo(4, 4); ctx.lineTo(0, spoke * .43); ctx.lineTo(-5, 4); ctx.fill()
  ctx.restore()
}

export function drawShards(ctx: Brush, glass: Glass, t: number, plate?: HTMLCanvasElement) {
  const { at, width, height } = glass
  const fly = t * (.65 + t * .8)
  for (const p of glass.panes) {
    ctx.save()
    ctx.globalAlpha = (1 - t ** 1.4)
    ctx.translate(p.x + (p.x - at.x) * fly * p.speed, p.y + (p.y - at.y) * fly * p.speed + height * t ** 2 * .34)
    ctx.rotate(t * p.spin)
    ctx.scale(Math.cos(t * p.bend), 1 + t * .09)
    if (plate) {
      ctx.save()
      ctx.clip(p.path)
      ctx.drawImage(plate, p.left * plate.width / width, p.top * plate.height / height,
        p.width * plate.width / width, p.height * plate.height / height, p.left - p.x, p.top - p.y, p.width, p.height)
      ctx.restore()
    }
    const sweep = (t * 1.5 + p.spin * .24 - .7) * p.size
    const shine = ctx.createLinearGradient(sweep - p.size * .5, -p.size * .22, sweep + p.size * .46, p.size * .21)
    shine.addColorStop(0, '#45345443'); shine.addColorStop(.43, '#ae8dad23')
    shine.addColorStop(.51, '#ffedcea0'); shine.addColorStop(.57, '#9ec7c65e'); shine.addColorStop(1, '#351d414d')
    ctx.fillStyle = shine; ctx.fill(p.path)
    ctx.strokeStyle = '#fff0cecc'; ctx.lineWidth = 1.15; ctx.stroke(p.path)
    ctx.restore()
  }
}
