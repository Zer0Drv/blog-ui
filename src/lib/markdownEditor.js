import { config, MdEditor } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import './mdEditorConfig'
import prettier from 'prettier/standalone'
import markdown from 'prettier/plugins/markdown'
import screenfull from 'screenfull'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'

// 只在编辑态需要这些扩展，阅读页不加载格式化、全屏和图片裁剪工具。
config({
  editorExtensions: {
    prettier: { prettierInstance: prettier, parserMarkdownInstance: markdown },
    screenfull: { instance: screenfull },
    cropper: { instance: Cropper }
  }
})

export default MdEditor
