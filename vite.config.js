import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// 跨域一律走 vite 代理：浏览器只碰同源 5173，后端不开 CORS
//
// 端口只读 VITE_PORT，不要读通用的 PORT：宿主环境（Ekko Studio 等）会把自己的
// 服务端口注入到 PORT，vite 一旦跟着占用，就会和宿主抢端口，进而触发
// 「端口冲突 -> 误杀占用进程 -> 宿主被杀」的连环故障。
export default defineConfig({
  plugins: [
    vue(),
    // 组件测试自行注册 Element Plus 或替身，保留 Vitest 的依赖内联配置。
    !process.env.VITEST && Components({ dirs: [], dts: false, resolvers: [ElementPlusResolver()] })
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // 只聚合目标模块。不要把 Vue 等共享依赖或按图形加载的 Mermaid 子模块一并拉到首屏。
          includeDependenciesRecursively: false,
          groups: [
            { name: 'highlight', test: /\/highlight\.js\/lib\// },
            { name: 'mermaid', test: /\/mermaid\/dist\/mermaid\.core\.mjs/ },
            { name: 'prettier', test: /\/prettier\// }
          ]
        }
      }
    }
  },
  server: {
    port: Number(process.env.VITE_PORT || 5173),
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.API_TARGET || 'http://localhost:8082',
        changeOrigin: true,
        // 浏览器对同源 POST 也会带 Origin 头；宿主预览会把端口重映射（如 7100），
        // 透传的 Origin 命中后端 CORS 兜底白名单（默认仅 5173）→ 403 Invalid CORS request。
        // dev 语义本就是"同源代理、无需 CORS"，故剥掉 Origin 还原该语义。
        configure: proxy => {
          proxy.on('proxyReq', proxyReq => proxyReq.removeHeader('origin'))
        },
        rewrite: p => p.replace(/^\/api/, '')
      },
      // WebSocket（私信/通知实时推送）：同源 /ws 直转后端，不重写路径
      '/ws': {
        target: process.env.API_TARGET || 'http://localhost:8082',
        ws: true
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // vitest 默认 externalize node_modules，async-validator（CJS）经 Node ESM 导入时
    // default 导出拿不到类本身（"AsyncValidator is not a constructor"），inline 后走 esbuild 预打包互操作
    server: {
      deps: {
        inline: ['element-plus', 'async-validator', '@element-plus/icons-vue']
      }
    }
  }
})
