import { sampleParticleText, type GlyphParticle } from './bits/particleText'

type Line = { text: string; left: number; centerY: number; style: CSSStyleDeclaration }

export interface GlyphCloud {
  atlas: HTMLCanvasElement
  grains: GlyphParticle[]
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

  const image = ctx.getImageData(0, 0, atlas.width, atlas.height)
  // Use Particle Text's default 4px sampling on display type and a finer grid
  // on small CJK strokes. Both use the same bounded, alpha-weighted point cloud.
  const density = Math.max(2, Math.min(4, parseFloat(lines[0].style.fontSize) / 9))
  const { grains, cell } = sampleParticleText(image, density, scale)
  return grains.length ? { atlas, cell, grains, scale, padding } : null
}
