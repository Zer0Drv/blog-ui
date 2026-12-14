import { onMounted, ref } from 'vue'

// 文章与评论的 TRASH 仅是查询条件，服务端返回的仍是删除前的状态。
export function useStatusPage(fetchPage) {
  const rows = ref([])
  const total = ref(0)
  const page = ref(1)
  const size = ref(10)
  const status = ref('')
  const loading = ref(false)
  let generation = 0

  async function load() {
    const request = ++generation
    const filter = status.value || undefined
    loading.value = true
    try {
      const data = await fetchPage({ page: page.value, size: size.value, status: filter })
      if (request !== generation) return
      const records = data.records || []
      rows.value = filter === 'TRASH' ? records.map(row => ({ ...row, status: 'TRASH' })) : records
      total.value = Number(data.total) || 0
    } catch { /* 拦截器已提示 */ } finally {
      if (request === generation) loading.value = false
    }
  }

  function onFilter() {
    page.value = 1
    rows.value = []
    void load()
  }

  onMounted(load)
  return { rows, total, page, size, status, loading, load, onFilter }
}
