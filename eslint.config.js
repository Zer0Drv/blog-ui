import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'e2e-artifacts/**', 'backend-e2e/**'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.{js,mjs,vue}'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_', caughtErrors: 'none' }]
    }
  },
  {
    files: ['**/*.vue'],
    rules: { 'vue/no-v-html': 'error' }
  },
  {
    files: ['src/**/*.vue'],
    // 只有登录、兑换授权码及管理二次验证的页面直接提交认证操作。
    ignores: ['src/views/{Login,OAuthCallback,TotpLogin}View.vue', 'src/components/TotpSettings.vue'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['**/stores/auth', '**/stores/auth.js'], message: '请使用 useCurrentUser()' }]
        }
      ]
    }
  },
  {
    files: ['*.js', '**/*.mjs', 'e2e/**', 'performance/**', 'tests/**', '**/*.spec.js'],
    languageOptions: { globals: globals.node }
  }
]
