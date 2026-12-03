const articles = {
  statusFilter: ['按状态筛选', 'Filter by status', 'ステータスで絞り込む'],
  allStatuses: ['全部状态', 'All statuses', 'すべてのステータス'],
  draft: ['草稿', 'Draft', '下書き'],
  published: ['已发布', 'Published', '公開済み'],
  offline: ['已下架', 'Unpublished', '非公開'],
  trash: ['回收站', 'Trash', 'ごみ箱'],
  import: ['导入文章', 'Import articles', '記事をインポート'],
  title: ['标题', 'Title', 'タイトル'],
  status: ['状态', 'Status', 'ステータス'],
  visibility: ['可见性', 'Visibility', '公開範囲'],
  private: ['私密', 'Private', '非公開'],
  updated: ['更新时间', 'Last updated', '更新日時'],
  actions: ['操作', 'Actions', '操作'],
  workingCopy: ['有修改草稿', 'Unpublished changes', '未公開の変更あり'],
  scheduled: ['定时中', 'Scheduled', '予約公開'],
  scheduledTime: ['将于 {time} 发布', 'Scheduled for {time}', '公開予定：{time}'],
  edit: ['编辑', 'Edit', '編集'],
  takeOffline: ['下架', 'Unpublish', '非公開にする'],
  delete: ['删除', 'Delete', '削除'],
  permanentDelete: ['彻底删除', 'Delete permanently', '完全に削除'],
  loading: ['正在加载文章…', 'Loading articles…', '記事を読み込み中…'],
  empty: ['暂无文章', 'No articles yet.', 'まだ記事がありません。'],
  reviewWorkingCopy: ['请先在编辑器中审阅修改草稿，再确认发布', 'Review the draft in the editor before publishing.', '公開する前にエディターで下書きを確認してください。'],
  confirmPublish: ['确认发布《{title}》？', 'Publish {title}?', '「{title}」を公開しますか？'],
  confirmOffline: ['确认下架《{title}》？', 'Unpublish {title}?', '「{title}」を非公開にしますか？'],
  publishedSuccess: ['发布成功', 'Article published.', '記事を公開しました。'],
  offlineSuccess: ['下架成功', 'Article unpublished.', '記事を非公開にしました。'],
  confirmDelete: ['确认删除《{title}》？删除后可在回收站恢复。', 'Move {title} to the trash? You can restore it later.', '「{title}」をごみ箱へ移動しますか？後で復元できます。'],
  deleted: ['已删除，可在回收站恢复', 'Moved to the trash. You can restore it later.', 'ごみ箱に移動しました。後で復元できます。'],
  confirmRestore: ['确认恢复《{title}》？恢复后将回到草稿状态。', 'Restore {title} as a draft?', '「{title}」を下書きとして復元しますか？'],
  restored: ['已恢复为草稿', 'Restored as a draft.', '下書きとして復元しました。'],
  confirmPermanentDelete: ['确认彻底删除《{title}》？删除后不可恢复！', 'Permanently delete {title}? This cannot be undone.', '「{title}」を完全に削除しますか？この操作は元に戻せません。'],
  deletedPermanently: ['已彻底删除', 'Permanently deleted.', '完全に削除しました。']
}

const attachmentLibrary = {
  searchFiles: ['按文件名搜索', 'Search by filename', 'ファイル名で検索'],
  uploadImage: ['上传图片', 'Upload image', '画像をアップロード'],
  groups: ['分组', 'Groups', 'グループ'],
  addGroup: ['新建分组', 'New group', 'グループを作成'],
  all: ['全部', 'All files', 'すべてのファイル'],
  groupActions: ['“{name}”分组操作', 'Actions for {name}', '「{name}」の操作'],
  rename: ['重命名', 'Rename', '名前を変更'],
  renameGroup: ['重命名分组', 'Rename group', 'グループ名を変更'],
  deleteGroup: ['删除分组', 'Delete group', 'グループを削除'],
  noGroups: ['暂无分组', 'No groups yet.', 'まだグループがありません。'],
  selectGroup: ['移入分组', 'Move to group', 'グループに移動'],
  ungrouped: ['未分组', 'Ungrouped', 'グループなし'],
  previewFile: ['预览 {name}', 'Preview {name}', '「{name}」をプレビュー'],
  copyLink: ['复制链接', 'Copy link', 'リンクをコピー'],
  copyFileLink: ['复制 {name} 的链接', 'Copy link for {name}', '「{name}」のリンクをコピー'],
  deleteFile: ['删除 {name}', 'Delete {name}', '「{name}」を削除'],
  empty: ['暂无附件，点击右上角上传', 'No attachments yet. Upload an image to get started.', '添付ファイルがありません。画像をアップロードしてください。'],
  loading: ['正在加载附件…', 'Loading attachments…', '添付ファイルを読み込み中…'],
  groupNamePrompt: ['请输入分组名', 'Enter a group name', 'グループ名を入力してください'],
  renameGroupPrompt: ['请输入新的分组名', 'Enter a new group name', '新しいグループ名を入力してください'],
  groupRequired: ['分组名不能为空', 'Enter a group name.', 'グループ名を入力してください。'],
  groupTooLong: ['分组名不能超过 64 字', 'Use 64 characters or fewer.', 'グループ名は64文字以内にしてください。'],
  groupCreated: ['分组已创建', 'Group created.', 'グループを作成しました。'],
  groupRenamed: ['已重命名', 'Group renamed.', 'グループ名を変更しました。'],
  confirmDeleteGroup: ['确认删除分组「{name}」？组内仍有附件时无法删除。', 'Delete the {name} group? Move its attachments out first.', '「{name}」を削除しますか？先に添付ファイルをグループから移動してください。'],
  groupDeleted: ['分组已删除', 'Group deleted.', 'グループを削除しました。'],
  uploaded: ['上传成功', 'Image uploaded.', '画像をアップロードしました。'],
  moved: ['已移动', 'Attachment moved.', '添付ファイルを移動しました。'],
  copied: ['链接已复制', 'Link copied.', 'リンクをコピーしました。'],
  copyFailed: ['复制失败，请手动复制：{link}', 'Could not copy. Copy this link manually: {link}', 'コピーできませんでした。次のリンクを手動でコピーしてください：{link}'],
  confirmDeleteFile: ['确认移出附件库？文件先保留，未被引用的对象将在管理员扫描后进入 7 天观察期，再评估物理清理。观察期间管理员可恢复。', 'Remove this attachment? Unreferenced files are kept for review for seven days after an administrator scans them. An administrator can restore them during that period.', '添付ファイルを一覧から削除しますか？参照されていないファイルは管理者のスキャン後に7日間保留され、その間は管理者が復元できます。'],
  deleted: ['已删除', 'Attachment removed.', '添付ファイルを削除しました。']
}

const unsubscribeView = {
  title: ['取消新文章订阅', 'Unsubscribe from new posts', '新着記事の購読を解除'],
  done: ['已取消站内与邮件订阅，后续新文章将不再推送。', 'You are unsubscribed from new-post notifications and emails.', '新着記事のサイト内通知とメール配信を解除しました。'],
  description: ['确认后将关闭本站的新文章推送。重新订阅可在个人设置中开启。', 'Confirm to turn off new-post notifications. You can subscribe again in Settings.', '確認すると新着記事の通知が停止されます。設定からいつでも購読を再開できます。'],
  confirm: ['确认退订', 'Confirm unsubscribe', '購読解除を確定'],
  invalid: ['退订链接无效。', 'This unsubscribe link is invalid.', 'この購読解除リンクは無効です。']
}

const sections = { articles, attachmentLibrary, unsubscribeView }
function catalog(index: 0 | 1 | 2) {
  return Object.fromEntries(Object.entries(sections).flatMap(([section, messages]) =>
    Object.entries(messages).map(([key, values]) => [section + '.' + key, values[index]])
  ))
}

export default { 'zh-CN': catalog(0), 'en-US': catalog(1), 'ja-JP': catalog(2) }
