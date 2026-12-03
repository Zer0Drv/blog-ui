import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { apiErrorMessage } from '../api/errorMessages'

// Navigation may reuse a view; late responses must not restore the previous series.
export function useSeriesResource<Args extends unknown[], Data, Empty = null>(
  fetcher: (...args: Args) => Promise<Data>, empty: Empty | null = null
) {
  const data = shallowRef<Data | Empty | null>(empty)
  const loading = ref(false)
  const error = ref('')
  let sequence = 0
  let active = true
  function reset() { sequence++; data.value = empty; loading.value = false; error.value = '' }
  async function load(...args: Args) {
    if (!active) return
    const current = ++sequence
    data.value = empty
    error.value = ''
    loading.value = true
    try {
      const result = await fetcher(...args)
      if (active && current === sequence) data.value = result
      return active && current === sequence ? result : undefined
    } catch (e) {
      if (active && current === sequence) {
        const code = e && typeof e === 'object' && 'code' in e && typeof e.code === 'string' ? e.code : undefined
        error.value = apiErrorMessage(code, e instanceof Error ? e.message : undefined, 'errors.load')
      }
    } finally {
      if (active && current === sequence) loading.value = false
    }
  }
  onBeforeUnmount(() => { active = false; sequence++ })
  return { data, loading, error, load, reset }
}
