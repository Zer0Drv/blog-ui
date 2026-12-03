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
  workingCopy: ['有未发布的修改', 'Unpublished changes', '未公開の変更あり'],
  scheduled: ['已安排发布', 'Scheduled', '公開予約済み'],
  scheduledTime: ['将于 {time} 发布', 'Scheduled for {time}', '公開予定：{time}'],
  edit: ['编辑', 'Edit', '編集'],
  takeOffline: ['下架', 'Unpublish', '非公開にする'],
  delete: ['删除', 'Delete', '削除'],
  permanentDelete: ['彻底删除', 'Delete permanently', '完全に削除'],
  loading: ['正在加载文章…', 'Loading articles…', '記事を読み込み中…'],
  empty: ['这里暂时没有文章。可以写一篇，也可以导入手头的稿子。', 'No articles in this view. Start a draft or import something you’ve written.', 'ここにはまだ記事がありません。新しく書くか、手元の原稿をインポートできます。'],
  reviewWorkingCopy: ['这篇文章有未发布的修改。请先打开编辑器，核对后再发布。', 'Open the editor and check the unpublished changes before publishing.', '未公開の変更があります。エディターで内容を確認してから公開してください。'],
  confirmPublish: ['确认发布《{title}》？', 'Publish {title}?', '「{title}」を公開しますか？'],
  confirmOffline: ['确认下架《{title}》？', 'Unpublish {title}?', '「{title}」を非公開にしますか？'],
  publishedSuccess: ['文章已发布', 'Article published.', '記事を公開しました。'],
  offlineSuccess: ['文章已下架', 'Article unpublished.', '記事を非公開にしました。'],
  confirmDelete: ['把《{title}》移到回收站？之后可以恢复。', 'Move “{title}” to the trash? You can restore it later.', '「{title}」をごみ箱に移しますか？後で復元できます。'],
  deleted: ['已移到回收站，可以恢复', 'Moved to the trash. You can restore it later.', 'ごみ箱に移しました。後で復元できます。'],
  confirmRestore: ['把《{title}》恢复为草稿？', 'Restore “{title}” as a draft?', '「{title}」を下書きとして復元しますか？'],
  restored: ['已恢复为草稿', 'Restored as a draft.', '下書きとして復元しました。'],
  confirmPermanentDelete: ['彻底删除《{title}》？删除后无法恢复。', 'Permanently delete “{title}”? This cannot be undone.', '「{title}」を完全に削除しますか？削除後は復元できません。'],
  deletedPermanently: ['已彻底删除', 'Permanently deleted.', '完全に削除しました。']
}

const attachmentLibrary = {
  searchFiles: ['按文件名搜索', 'Search by filename', 'ファイル名で検索'],
  uploadImage: ['上传图片', 'Upload image', '画像をアップロード'],
  groups: ['分组', 'Groups', 'グループ'],
  addGroup: ['新建分组', 'New group', 'グループを作成'],
  all: ['全部', 'All files', 'すべてのファイル'],
  groupActions: ['分组「{name}」的操作', 'Actions for the {name} group', 'グループ「{name}」の操作'],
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
  empty: ['这里没有附件。可以上传图片，也可以换个文件名或分组再找。', 'No files here. Upload an image, search for another filename, or choose a different group.', 'ここにはファイルがありません。画像をアップロードするか、ファイル名やグループを変えて探せます。'],
  loading: ['正在加载附件…', 'Loading attachments…', '添付ファイルを読み込み中…'],
  groupNamePrompt: ['请输入分组名', 'Enter a group name', 'グループ名を入力してください'],
  renameGroupPrompt: ['请输入新的分组名', 'Enter a new group name', '新しいグループ名を入力してください'],
  groupRequired: ['分组名不能为空', 'Enter a group name.', 'グループ名を入力してください。'],
  groupTooLong: ['分组名不能超过 64 字', 'Use 64 characters or fewer.', 'グループ名は64文字以内にしてください。'],
  groupCreated: ['分组已创建', 'Group created.', 'グループを作成しました。'],
  groupRenamed: ['已重命名', 'Group renamed.', 'グループ名を変更しました。'],
  confirmDeleteGroup: ['删除分组「{name}」？组内有附件时，请先把附件移出。', 'Delete the group “{name}”? If it still contains files, move them out first.', 'グループ「{name}」を削除しますか？ファイルが残っている場合は、先に移動してください。'],
  groupDeleted: ['分组已删除', 'Group deleted.', 'グループを削除しました。'],
  uploaded: ['上传成功', 'Image uploaded.', '画像をアップロードしました。'],
  moved: ['附件已移动', 'Attachment moved.', '添付ファイルを移動しました。'],
  copied: ['链接已复制', 'Link copied.', 'リンクをコピーしました。'],
  copyFailed: ['复制失败，请手动复制：{link}', 'Could not copy. Copy this link manually: {link}', 'コピーできませんでした。次のリンクを手動でコピーしてください：{link}'],
  confirmDeleteFile: ['把这个附件移出附件库？文件会先保留。管理员扫描后，没有被引用的文件会进入 7 天观察期，期间管理员可以恢复。观察期结束后才会评估是否彻底清理。', 'Remove this attachment from the library? The file stays in storage. If an administrator’s scan finds it unused, a seven-day review period begins. An administrator can restore it during that time. Permanent deletion is considered afterward.', '添付ファイルを一覧から外しますか？ファイル自体は残ります。管理者のスキャンで未使用と判定されると、7日間の保留期間に入ります。その間は管理者が復元できます。完全に削除するかどうかは保留期間後に判断します。'],
  deleted: ['已从附件库移出', 'Removed from the library.', '添付ファイルを一覧から外しました。']
}

const unsubscribeView = {
  title: ['取消新文章订阅', 'Unsubscribe from new posts', '新着記事の購読を解除'],
  done: ['已取消站内与邮件订阅，后续新文章将不再推送。', 'You are unsubscribed from new-post notifications and emails.', '新着記事のサイト内通知とメール配信を解除しました。'],
  description: ['退订后，站内和邮件都不会再提醒你有新文章。想继续收，在个人设置里重新订阅就好。', 'Unsubscribing turns off both on-site alerts and emails about new posts. You can subscribe again in your settings.', '購読を解除すると、新着記事のサイト内通知とメールが止まります。再開したくなったら、個人設定から購読できます。'],
  confirm: ['确认退订', 'Unsubscribe', '購読を解除する'],
  invalid: ['退订链接无效。', 'This unsubscribe link is invalid.', 'この購読解除リンクは無効です。']
}

const sections = { articles, attachmentLibrary, unsubscribeView }
function catalog(index: 0 | 1 | 2) {
  return Object.fromEntries(Object.entries(sections).flatMap(([section, messages]) =>
    Object.entries(messages).map(([key, values]) => [section + '.' + key, values[index]])
  ))
}

export default { 'zh-CN': catalog(0), 'en-US': catalog(1), 'ja-JP': catalog(2) }
