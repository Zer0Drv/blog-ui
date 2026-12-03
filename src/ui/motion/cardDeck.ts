// Master engravings are drawn once in card coordinates, then projected onto the
// moving planes. Everything in the deck, including the suit marks, is geometry.
const width = 100
const height = 140
const tau = Math.PI * 2
type Suit = 'heart' | 'diamond' | 'spade'
type Brush = CanvasRenderingContext2D

function pip(ctx: Brush, suit: Suit, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.fillStyle = color
  ctx.beginPath()
  if (suit === 'diamond') {
    ctx.moveTo(0, -.58)
    ctx.lineTo(.39, 0)
    ctx.lineTo(0, .58)
    ctx.lineTo(-.39, 0)
  } else if (suit === 'heart') {
    ctx.moveTo(0, .52)
    ctx.bezierCurveTo(-.2, .26, -.61, -.01, -.43, -.32)
    ctx.bezierCurveTo(-.34, -.52, -.10, -.51, 0, -.29)
    ctx.bezierCurveTo(.14, -.53, .43, -.50, .47, -.24)
    ctx.bezierCurveTo(.54, -.01, .24, .26, 0, .52)
  } else {
    ctx.moveTo(0, -.59)
    ctx.bezierCurveTo(-.08, -.36, -.52, -.12, -.49, .12)
    ctx.bezierCurveTo(-.47, .39, -.18, .43, -.03, .23)
    ctx.quadraticCurveTo(-.05, .44, -.21, .55)
    ctx.lineTo(.21, .55)
    ctx.quadraticCurveTo(.05, .44, .03, .23)
    ctx.bezierCurveTo(.19, .44, .47, .39, .49, .12)
    ctx.bezierCurveTo(.52, -.12, .08, -.36, 0, -.59)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function rosette(ctx: Brush, x: number, y: number, radius: number, petals: number, rotation = 0) {
  ctx.beginPath()
  for (let step = 0; step <= 240; step++) {
    const a = tau * step / 240
    const r = radius * (.78 + .22 * Math.cos(petals * a))
    const px = x + Math.cos(a + rotation) * r
    const py = y + Math.sin(a + rotation) * r
    if (step === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
}

function frame(ctx: Brush, inset: number, radius: number, color: string | CanvasGradient, weight: number) {
  ctx.beginPath()
  ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, radius)
  ctx.strokeStyle = color
  ctx.lineWidth = weight
  ctx.stroke()
}

function crown(ctx: Brush) {
  ctx.strokeStyle = '#9c743f'
  ctx.lineWidth = .6
  rosette(ctx, 50, 70, 31, 8)
  rosette(ctx, 50, 70, 28, 8, Math.PI / 8)
  ctx.beginPath()
  ctx.moveTo(30, 60)
  ctx.lineTo(40, 68)
  ctx.lineTo(43, 56)
  ctx.lineTo(50, 65)
  ctx.lineTo(57, 54)
  ctx.lineTo(61, 68)
  ctx.lineTo(71, 58)
  ctx.lineTo(65, 81)
  ctx.quadraticCurveTo(50, 78, 35, 81)
  ctx.closePath()
  ctx.fillStyle = '#95384d'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(36, 84)
  ctx.quadraticCurveTo(50, 81, 64, 84)
  ctx.lineWidth = 1.5
  ctx.stroke()
  pip(ctx, 'diamond', 50, 73, 10, '#f3dba4')
}

function drawFace(ctx: Brush, rank: string, suit: Suit) {
  const ink = suit === 'spade' ? '#2e2634' : '#963b4e'
  frame(ctx, 3.4, 4.5, '#957442', .7)
  frame(ctx, 5.4, 3.4, '#bf9d67', .42)
  for (let corner = 0; corner < 2; corner++) {
    ctx.save()
    if (corner) { ctx.translate(width, height); ctx.rotate(Math.PI) }
    ctx.fillStyle = ink
    ctx.font = 'bold 19px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText(rank, 14.5, 23)
    pip(ctx, suit, 14.5, 31, 10, ink)
    ctx.restore()
  }
  if (rank === 'Q') crown(ctx)
  else if (rank === '7') {
    for (const x of [33, 67]) {
      for (const y of [38, 70, 102]) pip(ctx, suit, x, y, 16, ink)
    }
    pip(ctx, suit, 50, 53, 16, ink)
  } else {
    ctx.strokeStyle = '#be9864'
    ctx.lineWidth = .48
    rosette(ctx, 50, 69, 35, 12)
    pip(ctx, suit, 50, 69, 50, ink)
    pip(ctx, 'diamond', 50, 68, 12, '#e4bd7e')
    for (const y of [28, 112]) pip(ctx, 'diamond', 50, y, 5, '#9b7849')
  }
}

function drawBack(ctx: Brush) {
  frame(ctx, 3.3, 4.5, '#f5deb0', 2)
  frame(ctx, 5.8, 2.7, '#d3a968', .7)
  ctx.save()
  ctx.beginPath()
  ctx.rect(8, 8, 84, 124)
  ctx.clip()
  ctx.strokeStyle = '#c99a6c45'
  ctx.lineWidth = .5
  for (let x = -140; x < 240; x += 6) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 125, height)
    ctx.moveTo(x, 0)
    ctx.lineTo(x - 125, height)
    ctx.stroke()
  }
  ctx.restore()
  for (const y of [36, 104]) {
    ctx.strokeStyle = '#dcba80'
    ctx.lineWidth = .65
    rosette(ctx, 50, y, 24, 9)
    rosette(ctx, 50, y, 19, 9, Math.PI / 9)
    pip(ctx, 'diamond', 50, y, 15, '#ddba79')
  }
  ctx.beginPath()
  ctx.arc(50, 70, 22, 0, tau)
  ctx.fillStyle = '#392339'
  ctx.fill()
  ctx.strokeStyle = '#f1d79b'
  ctx.stroke()
  rosette(ctx, 50, 70, 19, 8)
  // This emblem belongs to the deck. It gives away neither rank nor suit.
  ctx.beginPath()
  for (let n = 0; n < 16; n++) {
    const angle = n * tau / 16 - Math.PI / 2
    const radius = n % 2 ? 3 : n % 4 ? 7 : 12
    const x = 50 + radius * Math.cos(angle), y = 70 + radius * Math.sin(angle)
    if (n === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = '#edca8e'
  ctx.fill()
  for (const x of [15, 85]) {
    for (const y of [17, 123]) pip(ctx, 'diamond', x, y, 8, '#ead49d')
  }
}

function engraving(rank?: string, suit?: Suit) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 3
  canvas.height = height * 3
  const ctx = canvas.getContext('2d')!
  ctx.scale(3, 3)
  ctx.beginPath()
  ctx.roundRect(.6, .6, width - 1.2, height - 1.2, 6)
  ctx.clip()
  const paper = ctx.createLinearGradient(0, 0, width, height)
  paper.addColorStop(0, rank ? '#fff7de' : '#71384b')
  paper.addColorStop(.48, rank ? '#f3e3c2' : '#432437')
  paper.addColorStop(1, rank ? '#ceab79' : '#291d32')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  // Fine brushing is baked into the stock. The moving highlight is lit on the projected card.
  ctx.strokeStyle = rank ? '#82554114' : '#fae2ba13'
  ctx.lineWidth = .24
  ctx.beginPath()
  for (let n = 0; n < 106; n++) {
    const x = (n * 37) % width
    const y = (n * 23.7) % height
    ctx.moveTo(x, y)
    ctx.lineTo(x + 3 + n % 14, y - .65)
  }
  ctx.stroke()
  const foil = ctx.createLinearGradient(6, 5, 89, 110)
  foil.addColorStop(0, '#ffefbb')
  foil.addColorStop(.28, '#95704f')
  foil.addColorStop(.46, '#f1dfb5')
  foil.addColorStop(.69, '#b08a5e')
  foil.addColorStop(1, '#ebce9b')
  frame(ctx, 1.6, 5.4, foil, 2.4)
  if (rank && suit) drawFace(ctx, rank, suit)
  else drawBack(ctx)
  return canvas
}

export function engraveDeck() {
  return {
    faces: [engraving('Q', 'heart'), engraving('7', 'diamond'), engraving('A', 'spade')],
    back: engraving()
  }
}
