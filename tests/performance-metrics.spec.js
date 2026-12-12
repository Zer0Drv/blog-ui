import { describe, it, expect } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assetSizes, interactionSummary, median, performanceFailures } from '../performance/metrics.mjs'

describe('performance evidence', () => {
  it('enforces the requested JS and CLS budgets, including boundary values', () => {
    const home = raw => performanceFailures({ name: 'home', network: [], requestedAssets: [{ kind: 'js', raw }] })
    expect(home(574252)).toEqual([])
    expect(home(574253)).toHaveLength(1)
    expect(home(0)).toHaveLength(1)
    const article = cls => performanceFailures({ name: 'article', network: [], cls })
    expect(article(0.099)).toEqual([])
    expect(article(0.1)).toHaveLength(1)
    expect(article(null)).toHaveLength(1)
  })

  it('rejects external requests even if failed, and checks both lazy editor entry points', () => {
    const markdown = { path: '/assets/markdownEditor-C9_i.js', sameOrigin: true }
    const rich = { path: '/assets/RichEditor-x-y.js', sameOrigin: true }
    const external = { path: '/extension.js', sameOrigin: false, state: 'failed' }
    for (const [name, own] of [['editor', markdown], ['rich-editor', rich]]) {
      expect(performanceFailures({ name, network: [own] })).toEqual([])
      expect(performanceFailures({ name, network: [own, external] })).toHaveLength(1)
      expect(performanceFailures({ name, network: [markdown, rich] })).toHaveLength(1)
      expect(performanceFailures({ name, network: [] })).toHaveLength(1)
    }
  })

  it('counts an interaction once even when keydown and keyup both report it', () => {
    expect(interactionSummary([{ id: 7, duration: 24 }, { id: 7, duration: 40 }, { id: 14, duration: 16 }]))
      .toEqual({ observedInteractions: 2, labInteractionMaxMs: 40 })
    expect(interactionSummary([])).toEqual({ observedInteractions: 0, labInteractionMaxMs: null })
  })
  it('does not turn missing samples into zero-duration measurements', () => {
    expect(median([null, 40, 24])).toBe(32)
    expect(median([null])).toBeNull()
    expect(median([10, 100, 20])).toBe(20)
  })
  it('counts each fetched local JS/CSS file once and rejects paths outside dist', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'blog-performance-'))
    try {
      await writeFile(join(dir, 'app.js'), 'const sample = 1;\n'.repeat(100))
      const result = await assetSizes([
        { path: '/app.js', sameOrigin: true }, { path: '/app.js', sameOrigin: true },
        { path: '/remote.js', sameOrigin: false }, { path: '/api/articles', sameOrigin: true }
      ], dir)
      expect(result).toHaveLength(1)
      expect(result[0].raw).toBe(1800)
      expect(result[0].gzip).toBeLessThan(result[0].raw)
      expect(result[0].brotli).toBeLessThan(result[0].raw)
      await writeFile(join(dir, 'app.js'), 'changed')
      expect((await assetSizes([{ path: '/app.js', sameOrigin: true }], dir))[0].raw).toBe(7)
      await expect(assetSizes([{ path: '/../escape.js', sameOrigin: true }], dir)).rejects.toThrow('outside dist')
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
})
