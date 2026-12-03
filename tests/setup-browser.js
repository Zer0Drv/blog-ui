// Existing UI fixtures assert Simplified Chinese copy.
if (typeof window !== 'undefined') {
  Object.defineProperty(window.navigator, 'languages', {
    configurable: true,
    value: ['zh-CN']
  })
}
