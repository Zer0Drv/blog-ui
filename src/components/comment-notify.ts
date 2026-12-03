import { notify } from '../ui/feedback'
import { t } from '../i18n'

const moderationMessages: Record<string, string> = {
  '包含敏感内容，已进入审核': 'common.commentSensitiveReview',
  '评论已提交，审核通过后展示': 'common.commentPendingReview'
}

// createComment 返回完整 R 体：message 非 success 时（如命中敏感词进入审核）按后端提示 warning，
// 否则提示 successText。返回评论是否直接可见（审核中不可见，调用方不刷新列表/计数）。
export function notifyCommentResult(res: { message?: string } | null | undefined, successText: string) {
  if (res?.message && res.message !== 'success') {
    const translation = moderationMessages[res.message]
    notify.warning(translation ? t(translation) : res.message)
    return false
  }
  notify.success(successText)
  return true
}
