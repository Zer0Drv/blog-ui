import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from '../sanitize'
import { safeRedirect } from '../safeRedirect'
import { safeHttpUrl } from '../safeHttpUrl'

describe('编辑与阅读共用的内容策略', () => {
  it('禁止表单和页面定位样式，保留文字与排版', () => {
    const output = sanitizeHtml('<p id="app" style="position: fixed; z-index: 9; color: red">文字</p>' +
      '<style>p{color:blue}</style><form><button>按钮</button><input><select></select><textarea></textarea></form>')
    expect(output).toContain('color: red')
    expect(output).not.toMatch(/<(style|form|input|button|textarea|select)|position|z-index|id=/)
  })
  it('保留目录、代码、表格、公式与链接', () => {
    const result = sanitizeHtml('<h2 id="hello">章节</h2><pre><code>demo</code></pre>' +
      '<table><tbody><tr><td>1</td></tr></tbody></table><span class="katex" style="height: 1em"><math><mi>x</mi></math></span>' +
      '<a href="https://example.com">链接</a>')
    for (const token of ['id="hello"', '<code>demo', '<td>1', 'katex', 'height: 1em', '<mi>x', 'rel="noopener noreferrer"']) {
      expect(result).toContain(token)
    }
  })
  it('站内回跳保留路径参数和锚点', () => {
    expect(safeRedirect('/article/2?a=b#comment-1')).toBe('/article/2?a=b#comment-1')
    for (const path of [undefined, ['/login'], '//example.org', 'https://example.org', '/\\example.org']) {
      expect(safeRedirect(path)).toBe('/')
    }
  })
  it('友链只接受有效的 HTTP(S) URL', () => {
    expect(safeHttpUrl('https://example.org')).toBe('https://example.org')
    for (const value of ['file:///tmp', 'data:,x', '//example.org', 'http://', null]) expect(safeHttpUrl(value)).toBe('')
  })
})
