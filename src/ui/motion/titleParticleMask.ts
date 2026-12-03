type Line = { text: string; left: number; centerY: number; style: CSSStyleDeclaration }
type Grain = { x: number; y: number; weight: number; spin: number; wind: number }

export interface GlyphCloud {
  atlas: HTMLCanvasElement
  grains: Grain[]
  cell: number
  padding: number
  scale: number
}

const padding = 3

// Measure the rendered lines first so Chinese punctuation, Japanese wraps and
// balanced headings land in the same place as their selectable counterparts.
export function sampleTitle(element: HTMLElement, scale: number): GlyphCloud | null {
  const box = element.getBoundingClientRect()
  if (!box.width || !box.height || box.width * box.height > 600000 || (element.textContent?.length ?? 0) > 1400) return null
  const range = document.createRange()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const lines: Line[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement) continue
    const style = getComputedStyle(node.parentElement)
    let line: Line | undefined
    let offset = 0
    for (const char of node.textContent ?? '') {
      range.setStart(node, offset)
      offset += char.length
      range.setEnd(node, offset)
      const rect = range.getBoundingClientRect()
      if (!rect.width) continue
      const centerY = rect.top - box.top + rect.height / 2 + padding
      const left = rect.left - box.left + padding
      if (!line || Math.abs(line.centerY - centerY) > 1) {
        line = { text: '', left, centerY, style }
        lines.push(line)
      }
      line.text += char
      line.left = Math.min(left, line.left)
    }
  }
  if (!lines.length) return null

  const atlas = document.createElement('canvas')
  atlas.width = Math.ceil((box.width + padding * 2) * scale)
  atlas.height = Math.ceil((box.height + padding * 2) * scale)
  const ctx = atlas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.scale(scale, scale)
  for (const { text, left, centerY, style } of lines) {
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    ctx.fillStyle = style.color
    const metrics = ctx.measureText(text)
    const fontSize = parseFloat(style.fontSize)
    const baseline = ((metrics.fontBoundingBoxAscent ?? fontSize * .8) - (metrics.fontBoundingBoxDescent ?? fontSize * .2)) / 2
    ctx.fillText(text, left, centerY + baseline)
  }

  // Cut the actual ink into small complete tiles. Even the centre of a broad
  // stroke travels with the cloud, and assembling the tiles reconstructs it.
  const { width, height } = atlas
  const pixels = ctx.getImageData(0, 0, width, height).data
  const cell = Math.max(3, Math.ceil(Math.sqrt(width * height / 1500)))
  const grains: Grain[] = []
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      let alpha = 0
      for (let row = y; row < Math.min(height, y + cell); row++) {
        for (let col = x; col < Math.min(width, x + cell); col++) {
          alpha += pixels[(row * width + col) * 4 + 3]
        }
      }
      if (alpha < 24) continue
      const seed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
      const noise = seed - Math.floor(seed)
      grains.push({ x, y, weight: Math.min(1, alpha / (255 * cell * cell)), spin: noise * Math.PI * 2, wind: Math.cos(seed) })
    }
  }
  return grains.length ? { atlas, cell, grains, scale, padding } : null
}
