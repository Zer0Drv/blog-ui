import { describe, it, expect, vi, beforeEach } from 'vitest'
import { notify } from '../../ui/feedback'
import { notifyCommentResult } from '../comment-notify'
import { setLocale } from '../../i18n'

vi.mock('../../ui/feedback', () => ({
  notify: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }
}))

describe('notifyCommentResult（评论结果提示）', () => {
  beforeEach(() => {
    setLocale('zh-CN')
    vi.clearAllMocks()
  })

  it('message 为 success 时提示成功文案，返回可见', () => {
    const visible = notifyCommentResult({ code: '200', message: 'success' }, '评论成功')

    expect(notify.success).toHaveBeenCalledWith('评论成功')
    expect(notify.warning).not.toHaveBeenCalled()
    expect(visible).toBe(true)
  })

  it('命中敏感词（message 非 success）时按后端文案 warning，返回不可见', () => {
    const visible = notifyCommentResult({ code: '200', message: '内容命中敏感词，进入审核' }, '评论成功')

    expect(notify.warning).toHaveBeenCalledWith('内容命中敏感词，进入审核')
    expect(notify.success).not.toHaveBeenCalled()
    expect(visible).toBe(false)
  })

  it('res 为空或缺 message 时按成功处理', () => {
    expect(notifyCommentResult(null, '评论成功')).toBe(true)
    expect(notifyCommentResult({}, '回复成功')).toBe(true)
    expect(notify.success).toHaveBeenCalledTimes(2)
    expect(notify.warning).not.toHaveBeenCalled()
  })

  it('本地化服务端固定审核反馈，评论仍未公开', () => {
    setLocale('en-US')
    try {
      expect(notifyCommentResult({ message: '评论已提交，审核通过后展示' }, 'Submitted')).toBe(false)
      expect(notify.warning).toHaveBeenCalledWith('Comment submitted. It will appear once approved.')
      expect(notify.success).not.toHaveBeenCalled()
    } finally { setLocale('zh-CN') }
  })
})
