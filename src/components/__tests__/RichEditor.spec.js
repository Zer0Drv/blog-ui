import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import RichEditor from '../RichEditor.vue'
import { uploadAndResolveUrl } from '../../api/upload'
import { i18nChangeLanguage } from '@wangeditor/editor'
import { setLocale } from '../../i18n'

vi.mock('@wangeditor/editor', () => ({ i18nAddResources: vi.fn(), i18nChangeLanguage: vi.fn() }))

// stub 掉 wangeditor 的 Editor/Toolbar：本组件的契约是「生命周期唯一主人 +
// v-model 透传 + customUpload 走 uploadAndResolveUrl」，不测 wangeditor 自身
vi.mock('@wangeditor/editor-for-vue', () => ({
  Editor: {
    name: 'Editor',
    props: ['modelValue', 'defaultConfig', 'mode'],
    emits: ['update:modelValue', 'on-created'],
    template: '<div class="editor-stub" />'
  },
  Toolbar: {
    name: 'Toolbar',
    props: ['editor', 'defaultConfig', 'mode'],
    template: '<div class="toolbar-stub" />'
  }
}))

vi.mock('../../api/upload', () => ({
  uploadAndResolveUrl: vi.fn()
}))

const mounted = []
function mountEditor(props = {}) {
  const wrapper = mount(RichEditor, { props })
  mounted.push(wrapper)
  return wrapper
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) if (wrapper.exists()) wrapper.unmount()
})

function findEditor(wrapper) {
  return wrapper.findComponent({ name: 'Editor' })
}

describe('RichEditor', () => {
  beforeEach(() => {
    setLocale('zh-CN')
    vi.clearAllMocks()
  })

  it('v-model 透传：modelValue 下发给 Editor，Editor 回写时原样上抛', async () => {
    const wrapper = mountEditor({ modelValue: '<p>hello</p>' })

    expect(findEditor(wrapper).props('modelValue')).toBe('<p>hello</p>')

    findEditor(wrapper).vm.$emit('update:modelValue', '<p>world</p>')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['<p>world</p>'])
  })

  it('on-created 注入的实例归组件持有：Toolbar 收到同一实例', async () => {
    const wrapper = mountEditor()
    const fakeEditor = { destroy: vi.fn() }

    findEditor(wrapper).vm.$emit('on-created', fakeEditor)
    await flushPromises()

    expect(wrapper.findComponent({ name: 'Toolbar' }).props('editor')).toBe(fakeEditor)
  })

  it('unmount 时销毁编辑器实例（destroy 有且仅有一次）', async () => {
    const wrapper = mountEditor()
    const fakeEditor = { destroy: vi.fn() }
    findEditor(wrapper).vm.$emit('on-created', fakeEditor)
    await flushPromises()

    wrapper.unmount()
    expect(fakeEditor.destroy).toHaveBeenCalledTimes(1)
  })

  it('未创建实例即卸载不报错（destroy 不调用）', () => {
    const wrapper = mountEditor()
    expect(() => wrapper.unmount()).not.toThrow()
  })

  it('customUpload 经 uploadAndResolveUrl 上传并以展示 URL 插图', async () => {
    uploadAndResolveUrl.mockResolvedValue('/api/uploads/202401/a.png')
    const wrapper = mountEditor({ placeholder: '写点什么' })

    const config = findEditor(wrapper).props('defaultConfig')
    expect(config.placeholder).toBe('写点什么')

    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const insertFn = vi.fn()
    await config.MENU_CONF.uploadImage.customUpload(file, insertFn)

    expect(uploadAndResolveUrl).toHaveBeenCalledWith(file)
    expect(insertFn).toHaveBeenCalledWith('/api/uploads/202401/a.png', 'a.png', '/api/uploads/202401/a.png')
  })

  it('customUpload 上传失败时不插图（拦截器已提示，静默兜底）', async () => {
    uploadAndResolveUrl.mockRejectedValue(new Error('网络错误'))
    const wrapper = mountEditor()

    const insertFn = vi.fn()
    const config = findEditor(wrapper).props('defaultConfig')
    await config.MENU_CONF.uploadImage.customUpload(new File(['x'], 'a.png'), insertFn)

    expect(insertFn).not.toHaveBeenCalled()
  })

  it('height prop 驱动 CSS 变量（默认 480px）', () => {
    expect(mountEditor().attributes('style')).toContain('--rt-editor-height: 480px')
    expect(mountEditor({ height: '600px' }).attributes('style')).toContain('--rt-editor-height: 600px')
  })

  it('上传中切换到日语会等待插图，并保留编辑器当前内容', async () => {
    let finishUpload
    uploadAndResolveUrl.mockImplementationOnce(() => new Promise(resolve => { finishUpload = resolve }))
    const wrapper = mountEditor({ modelValue: '<p>保留的正文</p>' })
    const editor = { destroy: vi.fn(), getHtml: () => '<p>保留的正文和插图</p>' }
    findEditor(wrapper).vm.$emit('on-created', editor)
    const config = findEditor(wrapper).props('defaultConfig')
    const insertImage = vi.fn()
    const pending = config.MENU_CONF.uploadImage.customUpload(new File(['x'], 'a.png'), insertImage)

    setLocale('ja-JP')
    await flushPromises()
    expect(i18nChangeLanguage).not.toHaveBeenCalledWith('ja')
    expect(editor.destroy).not.toHaveBeenCalled()

    finishUpload('/api/uploads/a.png')
    await pending
    await flushPromises()
    expect(insertImage).toHaveBeenCalledWith('/api/uploads/a.png', 'a.png', '/api/uploads/a.png')
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['<p>保留的正文和插图</p>'])
    expect(editor.destroy).toHaveBeenCalledOnce()
    expect(i18nChangeLanguage).toHaveBeenCalledWith('ja')
    wrapper.unmount()
    setLocale('zh-CN')
  })
})
