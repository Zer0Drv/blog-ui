import { expect, it } from 'vitest'
import { compileScript, parse } from 'vue/compiler-sfc'

it('每个 Markdown 编辑器与预览均须绑定统一消毒函数', () => {
  const sources = import.meta.glob('../../**/*.vue', { query: '?raw', import: 'default', eager: true })
  const bindings = []
  for (const [path, source] of Object.entries(sources)) {
    const { descriptor } = parse(source, { filename: path })
    function visit(node) {
      if (['MdEditor', 'MdPreview'].includes(node.tag)) {
        bindings.push(node.tag)
        expect(compileScript(descriptor, { id: path }).bindings, path).toHaveProperty('sanitizeHtml')
        const binding = node.props.find(p => p.name === 'bind' && p.arg?.content === 'sanitize')
        expect(binding?.exp?.content, path).toBe('sanitizeHtml')
      }
      node.children?.forEach(visit)
    }
    if (descriptor.template) visit(descriptor.template.ast)
  }
  expect(bindings).toContain('MdEditor')
  expect(bindings).toContain('MdPreview')
})
