<template>
  <div class="captcha-input">
    <input
      v-model="code"
      :placeholder="t('components.captcha.placeholder')"
      :aria-label="t('components.captcha.placeholder')"
      maxlength="8"
      class="captcha-field"
    />
    <button type="button" class="captcha-refresh" :aria-label="t('components.captcha.refresh')" @click="refresh">
      <img v-if="image" class="captcha-img" :src="image" :alt="t('components.captcha.graphic')" />
      <span v-else class="captcha-placeholder">{{ t('components.captcha.load') }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getCaptcha } from '../api/captcha'
import { t } from '../i18n'

type Captcha = { captchaId: string; captchaCode: string }
const props = withDefaults(defineProps<{ scene: string; modelValue?: Captcha }>(), {
  modelValue: () => ({ captchaId: '', captchaCode: '' })
})
const emit = defineEmits<{ 'update:modelValue': [Captcha] }>()

const image = ref('')
const code = computed({
  get: () => props.modelValue.captchaCode,
  set: captchaCode => emit('update:modelValue', { captchaId: props.modelValue.captchaId, captchaCode })
})
let latestRequest = 0

// 加载/刷新验证码：换新 captchaId 并清空已输入字符（一次性验证码，失败即废）
async function refresh() {
  const requestId = ++latestRequest
  try {
    const data = await getCaptcha(props.scene)
    if (requestId !== latestRequest) return
    image.value = data.imageBase64 || ''
    emit('update:modelValue', { captchaId: data.captchaId || '', captchaCode: '' })
  } catch { /* 拦截器已提示 */ }
}

// 挂载与 scene 变化时自动加载一次
onMounted(refresh)
watch(() => props.scene, refresh)
onBeforeUnmount(() => { latestRequest += 1 })

// 父组件在再次触发 CAPTCHA_REQUIRED 时调用换新图
defineExpose({ refresh })
</script>

<style scoped lang="less">
.captcha-input {
  display: flex;
  gap: 8px;
  width: 100%;
}
.captcha-field {
  flex: 1;
  min-width: 0;
  padding: .5rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
}
.captcha-refresh {
  min-height: 2.75rem;
  padding: .15rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
}
.captcha-img {
  display: block;
  height: 36px;
  width: 96px;
  object-fit: cover;
}
.captcha-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font-size: 12px;
  user-select: none;
}
</style>
