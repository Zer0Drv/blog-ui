import createDOMPurify from 'dompurify'

// 私有实例避免钩子改变 Markdown 依赖内部使用的 DOMPurify。
const purifier = createDOMPurify(window)
const options = {
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'option', 'fieldset'],
  FORBID_ATTR: ['name', 'autofocus', 'contenteditable']
}

// 仅保留正常排版及 KaTeX 公式尺寸。使用 CSSOM 解析，丢弃定位、层叠和外部资源。
const typography = /^(color|background-color|font-(size|style|weight|family)|text-(align|decoration)|vertical-align|white-space|line-height)$/
const dimension = /^(height|width|min-width|margin-(left|right)|padding-left|border-bottom-width|top)$/
purifier.addHook('uponSanitizeAttribute', (node, attr) => {
  if (attr.attrName === 'id') {
    attr.keepAttr = /^H[1-6]$/i.test(node.tagName) || node.namespaceURI === 'http://www.w3.org/2000/svg'
  }
  if (attr.attrName !== 'style') return
  const kept = []
  const style = node.style
  for (let i = 0; i < style?.length; i++) {
    const prop = style.item(i)
    const value = style.getPropertyValue(prop)
    if (typography.test(prop) || (dimension.test(prop) && /^-?[\d.]+(?:px|em|rem|%)?$/.test(value))) {
      kept.push(prop + ': ' + value)
    }
  }
  attr.keepAttr = kept.length > 0
  attr.attrValue = kept.join('; ')
})
purifier.addHook('afterSanitizeAttributes', node => {
  if (node.nodeName === 'A' && node.hasAttribute('href')) node.setAttribute('rel', 'noopener noreferrer')
})

export function sanitizeHtml(dirty) {
  return purifier.sanitize(dirty || '', options)
}
