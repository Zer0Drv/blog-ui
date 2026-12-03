import type { Locale } from '../i18n'

const articles = {
  all: ['全部状态', 'All statuses', 'すべてのステータス'],
  filterStatus: ['按状态筛选', 'Filter by status', 'ステータスで絞り込む'],
  keyword: ['搜索标题或摘要', 'Search titles or summaries', 'タイトルまたは概要を検索'],
  export: ['批量导出', 'Export selected', '選択した記事をエクスポート'],
  exportCount: ['批量导出（{count}）', 'Export selected ({count})', '選択した記事をエクスポート（{count} 件）'],
  select: ['选择', 'Select', '選択'],
  selectPage: ['选择当前页全部文章', 'Select all articles on this page', 'このページの記事をすべて選択'],
  selectRow: ['选择文章「{title}」', 'Select article “{title}”', '記事「{title}」を選択'],
  title: ['标题', 'Title', 'タイトル'],
  slug: ['固定链接', 'Slug', 'スラッグ'],
  author: ['作者', 'Author', '著者'],
  status: ['状态', 'Status', 'ステータス'],
  visibility: ['可见性', 'Visibility', '公開範囲'],
  top: ['置顶', 'Pin', '固定表示'],
  recommended: ['推荐', 'Recommend', 'おすすめ'],
  views: ['浏览量', 'Views', '閲覧数'],
  date: ['时间', 'Date', '日時'],
  actions: ['操作', 'Actions', '操作'],
  open: ['查看', 'Open', '表示'],
  takeOffline: ['强制下架', 'Take offline', '公開を停止'],
  forceDelete: ['强制删除', 'Delete permanently', '完全に削除'],
  confirmOffline: ['确认强制下架《{title}》？', 'Take “{title}” offline?', '「{title}」の公開を停止しますか？'],
  confirmDelete: ['确认永久删除《{title}》？作者会收到通知，删除后无法恢复。', 'Permanently delete “{title}”? This cannot be undone. The author will be notified.', '「{title}」を完全に削除しますか？元に戻せません。著者に通知されます。'],
  deleted: ['已永久删除', 'Article permanently deleted', '記事を完全に削除しました'],
  pinned: ['已置顶', 'Article pinned', '記事を固定表示しました'],
  unpinned: ['已取消置顶', 'Article unpinned', '記事の固定表示を解除しました'],
  addedRecommendation: ['已设为推荐', 'Article recommended', '記事をおすすめに追加しました'],
  removedRecommendation: ['已取消推荐', 'Recommendation removed', '記事をおすすめから外しました'],
  statusDRAFT: ['草稿', 'Draft', '下書き'],
  statusPUBLISHED: ['已发布', 'Published', '公開済み'],
  statusOFFLINE: ['已下架', 'Offline', '公開停止'],
  statusTRASH: ['回收站', 'In trash', 'ごみ箱'],
  visibilityPUBLIC: ['公开', 'Public', '公開'],
  visibilityPASSWORD: ['密码保护', 'Password-protected', 'パスワード保護'],
  visibilityPRIVATE: ['私密', 'Private', '非公開'],
  empty: ['这份列表里还没有文章。', 'No articles in this list.', 'この一覧に記事はありません。']
} satisfies Record<string, readonly [string, string, string]>

function values(messages: Record<string, readonly [string, string, string]>, index: 0 | 1 | 2) {
  return Object.fromEntries(Object.entries(messages).map(([key, value]) => [key, value[index]]))
}

const auth = {
  account: ['入场账号', 'Your account', 'アカウント'],
  signIn: ['登录', 'Sign in', 'ログイン'],
  register: ['注册', 'Register', '登録'],
  reset: ['重置密码', 'Reset password', 'パスワードを再設定'],
  username: ['用户名', 'Username', 'ユーザー名'],
  password: ['密码', 'Password', 'パスワード'],
  imageCode: ['图形验证码', 'Image verification', '画像認証'],
  forgot: ['忘记密码？', 'Forgot your password?', 'パスワードをお忘れですか？'],
  github: ['用 GitHub 入场', 'Sign in with GitHub', 'GitHubでログイン'],
  usernameLength: ['3～32 位字母、数字或下划线', '3–32 letters, digits or underscores', '英数字またはアンダースコア 3～32 文字'],
  registerLength: ['6～64 个字符', '6–64 characters', '6～64 文字'],
  optionalName: ['昵称（可选）', 'Display name (optional)', '表示名（任意）'],
  email: ['邮箱', 'Email', 'メールアドレス'],
  code: ['验证码', 'Verification code', '確認コード'],
  sixDigits: ['6 位数字', '6 digits', '6 桁の数字'],
  sendCode: ['发送验证码', 'Send code', '確認コードを送信'],
  seconds: ['{count} 秒', '{count}s', '{count} 秒'],
  registerSubmit: ['注册并登录', 'Create account and sign in', '登録してログイン'],
  newPassword: ['新密码', 'New password', '新しいパスワード'],
  confirmPassword: ['确认密码', 'Confirm password', 'パスワードを確認'],
  oauthFailed: ['GitHub 登录失败，请重试', 'GitHub sign-in failed. Please try again.', 'GitHub ログインに失敗しました。もう一度お試しください。'],
  expired: ['登录已过期，请重新登录', 'Your session expired. Please sign in again.', 'セッションが期限切れです。再度ログインしてください。'],
  signedIn: ['登录成功', 'Signed in', 'ログインしました'],
  emailFirst: ['请先填写邮箱', 'Enter your email first', '先にメールアドレスを入力してください'],
  codeSent: ['验证码已发送', 'Verification code sent', '確認コードを送信しました'],
  registered: ['注册成功', 'Account created', 'アカウントを作成しました'],
  invalidEmail: ['请输入正确的邮箱地址', 'Enter a valid email address', '有効なメールアドレスを入力してください'],
  requireCode: ['请输入验证码', 'Enter the verification code', '確認コードを入力してください'],
  resetLength: ['密码长度须为 6～32 个字符', 'Use 6–32 characters', '6～32 文字で入力してください'],
  passwordMismatch: ['两次输入的密码不一致', 'The passwords do not match', 'パスワードが一致しません'],
  resetComplete: ['密码已重置，请使用新密码登录', 'Password reset. Sign in with your new password.', 'パスワードを再設定しました。新しいパスワードでログインしてください。'],
  mfa: ['两步验证', 'Two-step verification', '二段階認証'],
  mfaInstructions: ['打开验证器，填入 6 位动态码。手边没有验证器，也可以用一枚尚未使用的恢复码。动态码只能用一次。', 'Enter the six-digit code from your authenticator, or use an unused recovery code. Each authenticator code works only once.', '認証アプリの6桁のコードを入力してください。アプリが手元にない場合は未使用のリカバリーコードも使えます。認証コードは一度だけ有効です。'],
  mfaCode: ['动态码或恢复码', 'Authenticator or recovery code', '認証コードまたはリカバリーコード'],
  verifyAndSignIn: ['验证并登录', 'Verify and sign in', '認証してログイン'],
  restart: ['重新登录', 'Restart sign-in', 'ログインをやり直す'],
  mfaTimeout: ['这次验证保留五分钟。刷新页面后，需要重新登录。', 'You have five minutes to finish this check. Refreshing the page means signing in again.', '認証できるのは5分間です。ページを更新した場合はログインし直してください。'],
  oauthPending: ['正在用 GitHub 账号登录…', 'Signing in with GitHub…', 'GitHubアカウントでログイン中…'],
  oauthReturning: ['登录失败，正在返回登录页…', 'Sign-in failed. Returning to the sign-in page…', 'ログインに失敗しました。ログイン画面に戻ります…'],
  oauthMissing: ['GitHub 登录失败：未获取到授权码', 'GitHub sign-in failed: no authorization code was received.', 'GitHub ログインに失敗しました。認可コードを受信できませんでした。'],
  oauthComplete: ['GitHub 登录成功', 'Signed in with GitHub', 'GitHub でログインしました'],
  oauthInvalid: ['GitHub 授权码无效或已过期，请重试', 'The GitHub authorization code is invalid or expired. Please try again.', 'GitHub の認可コードが無効か、期限切れです。もう一度お試しください。']
} satisfies Record<string, readonly [string, string, string]>

const settings = {
  title: ['个人设置', 'Personal settings', '個人設定'],
  profile: ['我在这里的署名', 'How I appear on the site', 'サイトに載せるプロフィール'],
  avatar: ['头像', 'Profile picture', 'プロフィール画像'],
  changeAvatar: ['更换头像', 'Change profile picture', 'プロフィール画像を変更'],
  remove: ['移除', 'Remove', '削除'],
  nickname: ['昵称', 'Display name', '表示名'],
  bio: ['自我介绍', 'About me', '自己紹介'],
  saveProfile: ['保存资料', 'Save profile', 'プロフィールを保存'],
  security: ['账号安全', 'Account security', 'アカウントのセキュリティ'],
  oldPassword: ['旧密码', 'Current password', '現在のパスワード'],
  oldPasswordMissing: ['请输入旧密码', 'Enter your current password', '現在のパスワードを入力してください'],
  changePassword: ['修改密码', 'Change password', 'パスワードを変更'],
  preferences: ['提醒我的方式', 'How I get notified', '通知の受け取り方'],
  emailNotification: ['评论邮件', 'Email notifications', 'メール通知'],
  emailNotificationHelp: ['开启后，新通知也会送到你的邮箱。', 'Turn this on to receive new notifications by email as well.', 'オンにすると、新しい通知がメールにも届きます。'],
  nicknameMissing: ['昵称不能为空', 'Enter a display name', '表示名を入力してください'],
  profileSaved: ['资料已保存', 'Profile saved', 'プロフィールを保存しました'],
  passwordSaved: ['密码已修改，请重新登录', 'Password changed. Please sign in again.', 'パスワードを変更しました。再度ログインしてください。'],
  emailEnabled: ['已开启邮件通知', 'Email notifications enabled', 'メール通知を有効にしました'],
  emailDisabled: ['已关闭邮件通知', 'Email notifications disabled', 'メール通知を無効にしました']
} satisfies Record<string, readonly [string, string, string]>

const cleanup = {
  observeHelp: ['先从附件库移除文件，再扫描未被引用的对象。上传已满 1 天且没有引用的文件会进入 7 天观察期。这 7 天里，原链接仍然可用。', 'Remove the file from the attachment library, then scan for unreferenced objects. Files at least one day old with no references enter a seven-day observation period. Their links still work during that time.', 'まず添付一覧からファイルを外し、参照されていないオブジェクトをスキャンします。アップロードから1日以上経った未参照ファイルは7日間の観察対象になります。その間も元のリンクは有効です。'],
  referencesHelp: ['文章、历史版本、自动保存的草稿或回收站里仍在用的图片都会保留。物理删除后无法恢复。', 'Images still used in articles, version history, autosaved drafts or Trash are kept. Permanent deletion cannot be undone.', '記事、過去の版、自動保存した下書き、ごみ箱で使っている画像は残します。物理削除したファイルは復元できません。'],
  managedHelp: ['仅可预览或下载系统管理的 JPG、PNG、GIF 和 WebP 图片。', 'Preview and download are available for managed JPG, PNG, GIF and WebP images.', 'プレビューとダウンロードは、システム管理下の JPG、PNG、GIF、WebP 画像で利用できます。'],
  scan: ['扫描孤儿对象', 'Scan for unreferenced files', '未参照ファイルをスキャン'],
  reclaimed: ['已确认回收对象大小：{size}', 'Confirmed size reclaimed: {size}', '確認済みの回収サイズ：{size}'],
  sizeHelp: ['统计使用已删除对象的逻辑大小。实际磁盘空间受 MinIO 保留和存储策略影响。', 'This figure reports the logical size of deleted objects. Actual disk space depends on MinIO retention and storage settings.', '削除したオブジェクトの論理サイズです。実際のディスク容量は MinIO の保持・ストレージ設定によって異なります。'],
  scanResult: ['本次扫描 {scanned} 个对象，保护 {protected} 个，新增或重置观察期 {marked} 个。', 'Scanned {scanned} objects, protected {protected}, and started or reset observation for {marked}.', '{scanned} 件を確認し、{protected} 件を保護しました。{marked} 件の監視期間を開始またはリセットしました。'],
  countByState: ['{state}：{count} 个 / {size}', '{state}: {count} / {size}', '{state}：{count} 件 / {size}'],
  object: ['对象', 'Object', 'オブジェクト'],
  size: ['大小', 'Size', 'サイズ'],
  status: ['状态', 'Status', 'ステータス'],
  eligible: ['观察期结束', 'Observation ends', '監視期間の終了'],
  actions: ['操作', 'Actions', '操作'],
  fileType: ['文件类型：{type}', 'File type: {type}', 'ファイル形式：{type}'],
  unknownType: ['未知', 'Unknown', '不明'],
  noPreview: ['不可预览', 'Preview unavailable', 'プレビューできません'],
  unsupported: ['不支持此文件：仅可预览或下载系统管理的图片', 'This file is unsupported. Only managed images can be previewed or downloaded.', 'このファイルは対象外です。プレビューやダウンロードができるのはシステム管理下の画像のみです。'],
  restore: ['恢复并保留', 'Restore and retain', '復元して保持'],
  retryPurge: ['重试清理', 'Retry cleanup', 'クリーンアップを再試行'],
  purge: ['物理删除', 'Delete permanently', '完全に削除'],
  purgeTitle: ['物理删除附件', 'Permanently delete attachment', '添付ファイルを完全に削除'],
  confirmPurge: ['确认物理删除 {key}（{size}）？删除后无法恢复。执行前会重新检查引用。', 'Permanently delete {key} ({size})? The system checks for references again before deletion. This cannot be undone.', '{key}（{size}）を完全に削除しますか？削除前に参照を再確認します。この操作は元に戻せません。'],
  scanComplete: ['扫描完成', 'Scan complete', 'スキャンが完了しました'],
  restored: ['对象已恢复并保留', 'Object restored and retained', 'オブジェクトを復元して保持しました'],
  notReclaimed: ['对象已不存在，未计入回收空间', 'The object was already missing. No space was counted as reclaimed.', 'オブジェクトはすでに存在しません。回収サイズには加算されませんでした。'],
  referencesFound: ['发现引用，已保留对象', 'Object retained because references were found', '参照が見つかったため、オブジェクトを保持しました'],
  observationRestarted: ['对象发生变化，已重新开始观察期', 'The object changed. Its observation period restarted.', 'オブジェクトが変更されたため、監視期間を再開しました。'],
  empty: ['清理记录还是空的。扫描后在这里查看结果。', 'No cleanup records yet. Scan to check for unused files.', '整理の記録はまだありません。スキャンすると結果をここで確認できます。'],
  paging: ['第 {page} 页 · 共 {count} 个对象', 'Page {page}, {count} total objects', '{page} ページ目、全 {count} 件'],
  loadFailed: ['加载失败，当前列表可能不是最新状态。{message}', 'Could not load the latest list. {message}', '最新の一覧を読み込めませんでした。{message}'],
  refreshFailed: ['操作已完成。列表没能刷新，请重新加载查看结果。', 'The action finished. Reload the list to see the result.', '操作は完了しました。一覧を更新できなかったため、読み込み直して結果を確認してください。'],
  operationPending: ['还无法确认操作是否完成。{message}', 'The outcome is still unconfirmed. {message}', '操作が完了したか確認できません。{message}'],
  stateOBSERVING: ['观察中', 'Under observation', '監視中'],
  stateRETAINED: ['引用保护', 'Protected by a reference', '参照により保持'],
  stateRESTORED: ['已恢复保留', 'Restored and retained', '復元・保持済み'],
  statePURGING: ['清理待完成', 'Cleanup pending', 'クリーンアップ保留'],
  stateDELETED: ['已物理删除', 'Permanently deleted', '完全に削除済み'],
  stateMISSING: ['对象已不存在', 'Object missing', 'オブジェクトなし']
} satisfies Record<string, readonly [string, string, string]>

const pages = {
  create: ['新建页面', 'New page', '新規ページ'],
  delete: ['删除页面', 'Delete page', 'ページを削除'],
  confirmDelete: ['删除「{title}」？导航入口会隐藏，原来的固定链接仍保留占位。', 'Delete “{title}”? Its navigation link will disappear. The permalink will stay reserved.', '「{title}」を削除しますか？ナビのリンクは非表示になりますが、元のパーマリンクは確保されたままです。'],
  deleted: ['页面已删除', 'Page deleted', 'ページを削除しました']
} satisfies Record<string, readonly [string, string, string]>

const subscriptionStats = {
  title: ['新作送到了哪里', 'New article deliveries', '新着記事のお届け状況'],
  subscribers: ['订阅用户', 'Subscribers', '購読者'],
  pendingArticles: ['待处理文章', 'Pending articles', '処理待ちの記事'],
  notifications: ['站内通知投递', 'In-app deliveries', 'サイト内通知の配信'],
  emailsSent: ['邮件发送', 'Emails sent', 'メール送信数'],
  emailsDev: ['开发邮件', 'Development emails', '開発用メール'],
  failed: ['失败记录', 'Failed deliveries', '配信失敗'],
  help: ['公开文章一发布就进入推送队列，定时文章到点才推送。发送失败最多重试 3 次。没有配置 SMTP 时，开发邮件只记入日志。', 'Public articles enter the delivery queue on publication. Scheduled articles go out at the appointed time. Failed deliveries get up to three retries. Without SMTP, development emails are logged only.', '公開記事は公開と同時に配信待ちに入り、予約記事は指定時刻に配信します。配信失敗時の再試行は最大3回です。SMTP未設定の場合、開発用メールはログへの記録のみです。']
} satisfies Record<string, readonly [string, string, string]>

const siteSettings = {
  name: ['站点名称', 'Site name', 'サイト名'],
  description: ['站点描述', 'Site description', 'サイトの説明'],
  logo: ['站点 Logo', 'Site logo', 'サイトのロゴ'],
  icp: ['ICP 备案号', 'ICP registration number', 'ICP 届出番号'],
  footer: ['页脚文本', 'Footer text', 'フッターのテキスト'],
  address: ['站点地址', 'Public site URL', '公開サイトの URL'],
  addressHelp: ['填写读者实际访问的网址。RSS 和邮件里的链接会用它。', 'Enter the public address readers use. RSS and email links point there.', '読者がアクセスする公開URLを入力します。RSSやメール内のリンクに使います。'],
  review: ['评论审核', 'Moderate comments', 'コメントを承認制にする'],
  reviewHelp: ['开启后，评论先送审。通过的评论才会出现在文章下方。', 'Turn this on to review new comments before they appear under an article.', 'オンにすると、新しいコメントは承認されてから記事に表示されます。'],
  friendLinks: ['友情链接', 'Friend links', '相互リンク'],
  friendLinksHelp: ['保存后生效。开启时，已启用的友链会出现在页脚和友链页。', 'Save to apply. When this is on, enabled links appear in the footer and on the links page.', '保存すると反映されます。オンの間、有効なリンクがフッターとリンク集に表示されます。'],
  navigation: ['页面导航', 'Page navigation', 'ページナビゲーション'],
  unpublished: ['未发布', 'Unpublished', '未公開'],
  moveUp: ['上移', 'Move up', '上へ移動'],
  moveDown: ['下移', 'Move down', '下へ移動'],
  navigationHelp: ['导航最多放 20 个入口。未发布、已下架或已删除的页面会自动隐藏。改过固定链接的页面，要在这里重新选择。', 'Add up to 20 navigation links. Unpublished, offline and deleted pages are hidden automatically. If a permalink changes, select that page again here.', 'ナビに載せられるのは20件までです。未公開・掲載停止・削除済みのページは自動で隠れます。パーマリンクを変えたページはここで選び直してください。'],
  saved: ['站点设置已保存', 'Site settings saved', 'サイト設定を保存しました']
} satisfies Record<string, readonly [string, string, string]>

const systemSettings = {
  save: ['保存更改', 'Save changes', '変更を保存'],
  resetHelp: ['重置会恢复部署配置或内置默认值。若参数标有「重启生效」，保存后还要重启服务。', 'Reset restores the deployment setting or built-in default. If a setting requires a restart, save it first and then restart the service.', 'リセットするとデプロイ時の設定か既定値に戻ります。再起動が必要な項目は、保存してからサービスを再起動してください。'],
  hot: ['热生效', 'Applies immediately', '即時反映'],
  restart: ['重启生效', 'Requires restart', '再起動が必要'],
  awaitingRestart: ['待重启', 'Awaiting restart', '再起動待ち'],
  reset: ['重置', 'Reset', 'リセット'],
  currentSource: ['来源：{source} · 默认值：{value}', 'Source: {source}. Default: {value}', '設定元：{source}。既定値：{value}'],
  activeValue: ['当前生效：{value}', 'Active value: {value}', '現在の適用値：{value}'],
  audit: ['变更记录', 'Change history', '変更履歴'],
  timestamp: ['时间', 'Date', '日時'],
  operator: ['修改人 ID', 'Operator ID', '変更者 ID'],
  parameter: ['参数', 'Setting', '設定'],
  action: ['操作', 'Action', '操作'],
  oldValue: ['旧值', 'Previous value', '変更前の値'],
  newValue: ['新值', 'New value', '変更後の値'],
  codeExpiry: ['新验证码有效期（秒）', 'Verification code lifetime (seconds)', '確認コードの有効期限（秒）'],
  jwtExpiry: ['Access JWT 有效期（毫秒，最长 15 分钟）', 'Access JWT lifetime (milliseconds, up to 15 minutes)', 'アクセス JWT の有効期限（ミリ秒、最大 15 分）'],
  sameSite: ['认证 Cookie 的 SameSite（None 需要 Secure）', 'Session cookie SameSite (None requires Secure)', '認証 Cookie の SameSite（None では Secure が必要）'],
  dailyUploadLimit: ['每用户每日上传次数上限', 'Daily upload limit per user', 'ユーザーごとの 1 日あたりのアップロード上限'],
  uploadByteLimit: ['单张图片大小上限（字节，最多 5 MB）', 'Maximum image size (bytes, up to 5 MB)', '画像 1 枚の最大サイズ（バイト、上限 5 MB）'],
  uploadExtensions: ['允许上传的图片扩展名', 'Allowed image extensions', 'アップロード可能な画像の拡張子'],
  uploadStorage: ['新上传文件的默认存储（MINIO 需先在环境中启用）', 'Default storage for new uploads (enable MINIO in the environment first)', '新規アップロードの既定のストレージ（先に環境で MINIO を有効化）'],
  fullText: ['启用 MySQL 全文搜索（需已有全文索引）', 'Enable MySQL full-text search (requires a full-text index)', 'MySQL の全文検索を有効化（全文インデックスが必要）'],
  threshold: ['{scene}触发阈值', '{scene} trigger threshold', '{scene}の認証発動しきい値'],
  window: ['{scene}计数窗口（秒，新窗口生效）', '{scene} counting window (seconds, applies to new windows)', '{scene}の計測間隔（秒、新しい間隔から反映）'],
  invalid: ['请填写有效参数，图片类型至少选择一项', 'Enter valid settings. Select at least one image extension.', '有効な値を入力し、画像の拡張子を 1 つ以上選択してください。'],
  saved: ['系统参数已保存，请留意待重启提示', 'System settings saved. Check for pending restarts.', 'システム設定を保存しました。再起動待ちの項目を確認してください。'],
  savedRefreshFailed: ['参数已保存，但重新读取失败，请刷新后核对', 'Settings were saved, but could not be reloaded. Refresh to check them.', '設定は保存されましたが、再読み込みできませんでした。更新して確認してください。'],
  confirmReset: ['重置此参数将恢复部署配置或默认值，确认继续？', 'Restore this setting to the deployment value or default?', 'デプロイ設定または既定値に戻しますか？'],
  resetComplete: ['参数已重置', 'Setting reset', '設定をリセットしました'],
  resetRefreshFailed: ['参数已重置，但重新读取失败，请刷新后核对', 'The setting was reset, but could not be reloaded. Refresh to check it.', '設定はリセットされましたが、再読み込みできませんでした。更新して確認してください。'],
  confirmLeave: ['系统参数尚未保存，仍要离开？', 'Leave without saving the system settings?', 'システム設定を保存せずに移動しますか？'],
  unsaved: ['未保存的修改', 'Unsaved changes', '未保存の変更']
} satisfies Record<string, readonly [string, string, string]>

const settingScenes = {
  login: ['登录', 'Sign-in', 'ログイン'],
  register: ['注册', 'Registration', '登録'],
  'email-code': ['邮箱验证码', 'Email code', 'メール確認コード'],
  'password-reset': ['密码重置', 'Password reset', 'パスワード再設定'],
  comment: ['评论', 'Comment', 'コメント'],
  'article-password': ['文章口令', 'Article password', '記事のパスワード']
} satisfies Record<string, readonly [string, string, string]>

const settingGroups = {
  captcha: ['验证码', 'Verification', '認証コード'],
  auth: ['认证', 'Authentication', '認証'],
  upload: ['上传', 'Uploads', 'アップロード'],
  search: ['搜索', 'Search', '検索']
} satisfies Record<string, readonly [string, string, string]>

const settingSources = {
  DATABASE: ['数据库', 'Database', 'データベース'],
  ENVIRONMENT: ['环境变量', 'Environment variable', '環境変数'],
  YAML: ['部署配置', 'Deployment configuration', 'デプロイ設定'],
  DEFAULT: ['内置默认值', 'Built-in default', '既定値']
} satisfies Record<string, readonly [string, string, string]>

function workspace(index: 0 | 1 | 2) {
  return {
    adminArticles: values(articles, index), auth: values(auth, index), settings: values(settings, index),
    cleanup: values(cleanup, index), pages: values(pages, index), subscriptionStats: values(subscriptionStats, index),
    siteSettings: values(siteSettings, index),
    sysConfig: {
      ...values(systemSettings, index),
      scene: values(settingScenes, index),
      group: values(settingGroups, index),
      source: values(settingSources, index)
    }
  }
}

const workspaceMessages = {
  'zh-CN': workspace(0),
  'en-US': workspace(1),
  'ja-JP': workspace(2)
} satisfies Record<Locale, object>

export default workspaceMessages
