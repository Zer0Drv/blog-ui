import { nextTick, onUnmounted, ref, watch } from 'vue'
import { listComments, listReplies } from '../api/comment'

// 生成器在请求前暂停。每批只读取有限页，继续时从暂停位置恢复，不重查之前的页。
export function* findComment({ id, articleId, sort, size, replySize, currentPage, records, total }) {
  const matches = row => String(row.id) === id
  const last = Math.max(currentPage, Math.ceil(total / size))
  for (let index = 0; index <= last; index++) {
    if (index === currentPage) continue
    const page = index || currentPage
    const roots = index === 0 ? records : (yield () => listComments(articleId, sort, page, size)).records || []
    if (roots.some(root => matches(root) || root.replies?.some(matches))) return { page, roots }

    for (const root of roots) {
      if (!(root.replyCount > (root.replies?.length || 0))) continue
      let count = root.replyCount
      for (let n = 1; (n - 1) * replySize < count; n++) {
        const data = yield () => listReplies(root.id, n, replySize)
        const list = data.records || []
        if (!list.length) break
        count = Number(data.total) || count
        if (list.some(matches)) return { page, roots, rootId: root.id, replies: { page: n, list, total: count } }
      }
    }
  }
}

export function useCommentAnchor({ props, page, size, sort, total, comments, expanded, replySize, loading }) {
  const state = ref('')
  const target = ref('')
  let cursor
  let generation = 0

  function cancel() {
    generation++
    cursor = null
    state.value = ''
    target.value = ''
  }

  async function resume() {
    const version = generation
    const id = target.value
    state.value = 'searching'
    try {
      for (let remaining = 10; !cursor.done && remaining > 0; remaining--) {
        const data = await cursor.value()
        if (version !== generation) return
        cursor = search.next(data)
      }
      if (!cursor.done) {
        state.value = 'paused'
        return
      }
      const found = cursor.value
      if (!found) {
        state.value = 'missing'
        return
      }
      state.value = ''
      page.value = found.page
      comments.value = found.roots
      for (const key of Object.keys(expanded)) delete expanded[key]
      if (found.replies) expanded[found.rootId] = found.replies
      await nextTick()
      if (version !== generation) return
      const element = document.querySelector('.comment-section #comment-' + id)
      element?.scrollIntoView?.({ block: 'center' })
      element?.focus({ preventScroll: true })
    } catch {
      if (version === generation) state.value = 'error'
    }
  }

  let search
  function locate() {
    cancel()
    const id = /^#comment-(\d+)$/.exec(props.anchor)?.[1]
    if (!id || loading.value) return
    target.value = id
    search = findComment({
      id, articleId: props.articleId, sort: sort.value, size: size.value, replySize,
      currentPage: page.value, records: comments.value, total: total.value
    })
    cursor = search.next()
    void resume()
  }
  watch(() => props.anchor, locate)
  onUnmounted(cancel)
  return { state, target, cancel, resume, locate }
}
