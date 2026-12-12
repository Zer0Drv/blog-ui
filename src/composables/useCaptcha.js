import { reactive } from 'vue'
import { CAPTCHA_REQUIRED_CODE } from '../api/captcha'

// 每个提交动作独立持有一次性验证码，换 key 让 CaptchaInput 重新挂载取图。
export function useCaptcha() {
  const captcha = reactive({
    value: null,
    version: 0,
    onError(error) {
      if (error?.code !== CAPTCHA_REQUIRED_CODE && !captcha.value) return
      captcha.value = { captchaId: '', captchaCode: '' }
      captcha.version++
    },
    clear() {
      captcha.value = null
    }
  })
  return captcha
}
