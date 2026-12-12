import { defineAsyncComponent } from 'vue'

// 直到文档模式确定才实例化对应的编辑器，配置和样式必须先于 MdEditor 挂载。
export const MdEditor = defineAsyncComponent(() => import('./markdownEditor'))
export const RichEditor = defineAsyncComponent(() => import('../components/RichEditor.vue'))
