type Context = CanvasRenderingContext2D

// A small crop of the current frame supplies both lenses. Sampling is done by
// drawImage on the GPU-backed canvas, with no full-screen copy or pixel readback.
export function makeOpticalSample(longSide: number, halfExtent: number) {
  const texture = document.createElement('canvas')
  texture.width = texture.height = longSide
  const target = texture.getContext('2d')
  let capturedAt = -1, lastX = -1, lastY = -1
  const capture = (source: Context, cx: number, cy: number, worldScale: number, w: number, h: number, time: number) => {
    if (!target) return
    // The surface normals can move at the stage cadence while the more slowly
    // moving transmitted background is sampled on alternate frames.
    if (time > capturedAt && time - capturedAt < .058 && Math.abs(cx - lastX) + Math.abs(cy - lastY) < 3) return
    const radius = halfExtent * worldScale
    const sx = source.canvas.width / w, sy = source.canvas.height / h
    target.clearRect(0, 0, longSide, longSide)
    target.drawImage(source.canvas, (cx - radius) * sx, (cy - radius) * sy, radius * 2 * sx, radius * 2 * sy,
      0, 0, longSide, longSide)
    capturedAt = time
    lastX = cx
    lastY = cy
  }
  return { texture, capture, halfExtent }
}

export type OpticalSample = ReturnType<typeof makeOpticalSample>

export function drawCrystalBall(ctx: Context, glass: OpticalSample, time: number, progress: number,
  pointer: number, pointerY: number, dark: boolean) {
  ctx.save()
  const radius = 35.5, phase = time * .2 + progress * 2.8, texture = glass.texture
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.clip()
  const uv = texture.width / (glass.halfExtent * 2)
  // Curvature compresses the near rim and magnifies the middle at different
  // rates. Each narrow chord transmits actual moving ink from behind the shell.
  const strips = 36, step = radius * 2 / strips
  for (let i = 0; i < strips; i++) {
    const y = -radius + i * step
    const normal = (y + step * .5) / radius
    const depth = Math.sqrt(Math.max(0, 1 - normal * normal))
    const sx = radius / (1.08 + depth * .76)
    const bend = Math.sin(phase + normal * 4) * 1.45 + pointer * 2.5
    const sy = y * (.99 - depth * .49) - 3.7 * depth
    ctx.drawImage(texture, (glass.halfExtent - sx + bend) * uv, (glass.halfExtent + sy) * uv,
      2 * sx * uv, (step + .45) * uv, -radius, y, radius * 2, step + .22)
  }
  const body = ctx.createRadialGradient(-11, -13, 1, 1, 2, radius + 2)
  body.addColorStop(0, dark ? '#ddd9ff58' : '#fffbe15c')
  body.addColorStop(.28, '#b790ef25')
  body.addColorStop(.69, dark ? '#43205a70' : '#9677a760')
  body.addColorStop(.86, dark ? '#f0bbcf9a' : '#d6a8cf96')
  body.addColorStop(.94, '#ffdb9a9e')
  body.addColorStop(1, '#76435c82')
  ctx.fillStyle = body
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  const twist = pointer * .56 + pointerY * .31
  ctx.beginPath()
  for (let i = 0; i < 32; i++) {
    const orbit = Math.sqrt((i + .4) / 33) * 32
    const a = i * 2.39996 + phase * (.6 + orbit * .025) + twist
    const x = Math.cos(a) * orbit, y = Math.sin(a) * orbit * .82 + Math.sin(phase + i) * 1.2
    const size = .24 + .45 * (.5 + .5 * Math.sin(i * 4 + time * .67))
    ctx.moveTo(x + size, y)
    ctx.arc(x, y, size, 0, Math.PI * 2)
  }
  ctx.fillStyle = dark ? '#fff7dce0' : '#fff9edeb'
  ctx.fill()
  // A slowly turning shell carries slender mineral laminae near its surface.
  for (let i = 0; i < 7; i++) {
    const a = phase + i * Math.PI * 2 / 7
    const edge = Math.cos(a), at = Math.sin(a)
    ctx.beginPath()
    ctx.moveTo(-11, -radius + 2)
    ctx.quadraticCurveTo(edge * 36 - 4, -8 + at * 8, edge * 25, 11 + at * 8)
    ctx.quadraticCurveTo(edge * 17, 24, 7, radius - 1)
    ctx.strokeStyle = dark ? '#ffdfdd48' : '#8e617b50'
    ctx.lineWidth = .35 + .23 * (1 + at)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.ellipse(-10, -radius * .66, 11, 2.7, -.52 + .14 * Math.sin(phase), 0, Math.PI * 2)
  ctx.fillStyle = dark ? '#ffedf2b5' : '#fffdf4c9'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, 0, radius - .54, .2, 5.4)
  ctx.strokeStyle = '#ffefd8b5'
  ctx.lineWidth = .58
  ctx.stroke()
  for (let i = 0; i < 3; i++) {
    const start = phase * .6 + i * 2.11 + twist
    ctx.beginPath()
    for (let j = 0; j <= 26; j++) {
      const t = j / 26, a = start + t * (1.21 + .18 * Math.sin(phase + i))
      const r = radius - 1.7 + Math.sin(t * Math.PI) * (1.1 * Math.sin(j * 1.7 + time * 2) + .49 * Math.cos(j * 3.83 - time))
      const x = Math.cos(a) * r, y = Math.sin(a) * r
      if (j) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.lineWidth = 1.7
    ctx.strokeStyle = dark ? '#ffd6ab4d' : '#9e6f8759'
    ctx.stroke()
    ctx.lineWidth = .46
    ctx.strokeStyle = dark ? '#fff3d9da' : '#fff4e4ed'
    ctx.stroke()
  }
  ctx.restore()
}
