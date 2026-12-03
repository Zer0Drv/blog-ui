declare module '@wangeditor/editor-for-vue' {
  import type { IDomEditor, IEditorConfig, IToolbarConfig } from '@wangeditor/editor'
  import type { HTMLAttributes } from 'vue'

  export const Editor: new () => { $props: HTMLAttributes & {
    modelValue?: string
    defaultConfig?: Partial<IEditorConfig>
    mode?: 'default' | 'simple'
    'onUpdate:modelValue'?: (value: string) => void
    onOnCreated?: (editor: IDomEditor) => void
  } }

  export const Toolbar: new () => { $props: HTMLAttributes & {
    editor?: IDomEditor
    defaultConfig?: Partial<IToolbarConfig>
    mode?: 'default' | 'simple'
  } }
}
