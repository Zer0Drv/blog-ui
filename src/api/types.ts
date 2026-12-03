import type { Role } from '../constants/roles'

export type Id = number | string
export type EditorType = 'MARKDOWN' | 'RICHTEXT'
export type ArticleVisibility = 'PUBLIC' | 'PASSWORD' | 'PRIVATE'
export type ArticleStatus = 'DRAFT' | 'PUBLISHED' | 'OFFLINE'

export interface Result<T> {
  code: string
  data: T
  message: string
}

export interface Page<T> {
  records: T[]
  total: number
  page: number
  size: number
}

export interface PageParams {
  page?: number
  size?: number
  pageSize?: number
  keyword?: string
  query?: string
  status?: string | number | boolean | null
  deleted?: number | boolean
}

export interface UserSummary {
  id: Id
  username: string
  nickname?: string | null
  avatar?: string | null
  role?: Role
}

export interface User extends UserSummary {
  role: Role
  email?: string | null
  bio?: string | null
  status?: number
  createTime?: string | null
  updatedAt?: string
  oauth?: boolean
}

export interface UserProfile extends UserSummary {
  bio?: string
  followerCount: number
  followingCount: number
  articleCount: number
  followed: boolean
}

export interface UserCredentials {
  username: string
  password: string
  captchaId?: string
  captchaCode?: string
}

export interface RegisterPayload extends UserCredentials {
  confirmPassword?: string
  email: string
  emailCode?: string
  code?: string
  nickname?: string
}

export interface ResetPasswordPayload {
  email: string
  code: string
  newPassword: string
}

export interface Tag {
  id: Id
  name: string
}

export interface Category extends Tag {
  sort?: number
  parentId?: Id | null
  children?: Category[]
}

export interface ArticleSummary {
  id: Id
  title: string
  slug?: string | null
  summary?: string | null
  snippet?: string | null
  highlightTerms?: string[] | null
  cover?: string | null
  categoryId?: Id | null
  categoryName?: string | null
  tags?: Tag[] | null
  author?: UserSummary | null
  status?: ArticleStatus | 'TRASH' | null
  visibility?: ArticleVisibility | null
  visible?: boolean
  hasWorkingCopy?: boolean
  editorType?: EditorType | null
  isTop?: number
  isRecommended?: number
  viewCount?: number
  likeCount?: number
  commentCount?: number
  favoriteCount?: number
  publishTime?: string | null
  createTime?: string | null
  updateTime?: string | null
}

export interface Article extends ArticleSummary {
  status?: ArticleStatus | null
  content?: string | null
  passwordRequired?: boolean
  liked?: boolean
  favorited?: boolean
  hasAccessPassword?: boolean
  passwordConfigured?: boolean
  editRevision?: number | null
  workingCopyUpdatedAt?: string | null
  activeStatus?: ArticleStatus | null
  activeTitle?: string | null
  activeVisibility?: ArticleVisibility | null
  activePublishTime?: string | null
}

export interface ArticleSave {
  title: string
  summary?: string | null
  slug?: string | null
  cover?: string | null
  categoryId?: Id | null
  tagIds?: Id[]
  editorType?: EditorType
  status?: ArticleStatus
  content: string
  publishTime?: string | null
  visibility?: ArticleVisibility
  accessPassword?: string
  editRevision?: number | null
}

export interface ArticleDraft extends Partial<ArticleSave> {
  savedAt?: number | string
  exists?: boolean
}

export interface ArticleVersion extends ArticleDraft {
  id?: Id
  version: number
  createTime?: string | null
}

export interface ArticleQuery extends PageParams {
  categoryId?: Id | null
  tagId?: Id | null
  publishedFrom?: string
  publishedTo?: string
  sort?: string
  userId?: Id
  authorId?: Id
  isTop?: number | boolean
  isRecommended?: number | boolean
  onlyDeleted?: boolean
  recycle?: number | boolean
}

export interface ArticleSearch extends Page<ArticleSummary> {
  searchMode?: string
  effectiveSort?: string
}

export interface ArchiveMonth {
  month: string
  count: number
  articles: Pick<ArticleSummary, 'id' | 'title' | 'slug' | 'publishTime'>[]
}

export interface ImportedArticle {
  id: Id
  title: string
  warnings?: string[]
  externalImages?: string[]
}

export interface ArticleImportResult {
  imported: ImportedArticle[]
  failed: { name: string; message: string }[]
}

export interface Comment {
  id: Id
  content: string
  author?: UserSummary | null
  user?: UserSummary | null
  userId?: Id
  username?: string | null
  replyTo?: UserSummary | null
  replyToUser?: UserSummary | null
  articleId?: Id
  articleTitle?: string
  parentId?: Id | null
  createTime?: string | null
  likeCount?: number
  replyCount?: number
  liked?: boolean
  replies?: Comment[] | null
  folded?: number | boolean
  deleted?: number | boolean
  status?: string
  mentionedUsers?: UserSummary[]
}

export interface CommentCreate {
  articleId: Id
  content: string
  parentId?: Id | null
  replyToUserId?: Id | null
  captchaId?: string
  captchaCode?: string
}

export interface Attachment {
  id: Id
  name?: string
  originalName?: string
  filename?: string
  objectKey?: string
  storage?: string
  mediaType?: string
  url: string
  type?: string
  contentType?: string
  size?: number
  sizeBytes?: number
  groupId?: Id | null
  groupName?: string | null
  createTime?: string | null
}

export interface AttachmentGroup extends Tag {
  count?: number
  attachmentCount?: number
}

export interface FriendLinkSave {
  name: string
  url: string
  logo?: string | null
  description?: string | null
  sort?: number
}

export interface FriendLink extends FriendLinkSave {
  id: Id
  status?: number
  createTime?: string | null
}

export interface Message {
  id: Id
  senderId: Id
  receiverId: Id
  content: string
  createTime?: string | null
  readFlag?: number | boolean
}

export interface Conversation {
  peer: UserSummary
  lastMessage?: Message | null
  unreadCount: number
}

export interface Notification {
  id: Id
  type: string
  actor?: UserSummary | null
  articleId?: Id | null
  commentId?: Id | null
  targetId?: Id | null
  summary?: string | null
  createTime?: string | null
  readFlag?: number | boolean
  contentState?: string
}

export interface SitePageSave {
  title: string
  slug: string
  content: string
  editorType: EditorType
  status?: string
}

export interface SitePage extends SitePageSave {
  id: Id
  updateTime?: string | null
  createTime?: string | null
  publishTime?: string | null
}

export interface SiteNavigationItem {
  slug: string
  title: string
}

export type SiteConfig = Record<string, string>

export interface SeriesChapter {
  id: Id
  title: string
  slug?: string | null
  articleId?: Id
  position?: number
  available?: boolean
  chapterNo?: number
  article?: ArticleSummary | null
  publishTime?: string | null
  visible?: boolean
  visibility?: ArticleVisibility
  status?: ArticleStatus
}

export interface SeriesSave {
  title: string
  slug: string
  description?: string | null
  cover?: string | null
  status?: string
  articleIds?: Id[]
  revision?: number | null
}

export interface Series extends SeriesSave {
  id: Id
  author?: UserSummary | null
  ownerId: Id
  ownerName: string
  articles?: SeriesChapter[]
  chapters?: SeriesChapter[]
  articleCount?: number
  chapterCount?: number
  visibleChapterCount?: number
  updateTime?: string | null
  createTime?: string | null
}

export interface ArticleSeriesNavigation {
  id: Id
  title: string
  slug: string
  articleCount: number
  previous?: SeriesChapter | null
  next?: SeriesChapter | null
  current?: SeriesChapter | null
}

export interface SessionDevice {
  id: string
  label: string
  current: boolean
  signedInAt: number
  lastActiveAt: number | null
}

export interface SessionProof {
  password: string
  code?: string | null
}

export interface Subscription {
  enabled: boolean
  emailEnabled: boolean
}

export interface SubscriptionStats {
  subscribers: number
  pendingArticles: number
  notifications: number
  emailsSent: number
  emailsDev: number
  failed: number
}

export interface SystemSetting {
  key: string
  group: string
  description: string
  type: 'BOOL' | 'INT' | 'JSON' | string
  value: unknown
  defaultValue: unknown
  activeValue: unknown
  validation: { min?: number; max?: number; options?: string[] }
  hotReload: boolean
  restartRequired: boolean
  source: string
}

export interface SystemSettingAudit {
  createdAt?: string | null
  operatorId?: Id
  key: string
  action: string
  oldValue: unknown
  newValue: unknown
}

export type AttachmentCleanupState = 'OBSERVING' | 'RETAINED' | 'RESTORED' | 'PURGING' | 'DELETED' | 'MISSING'

export interface AttachmentCleanupItem {
  id: Id
  storage: string
  objectKey: string
  sizeBytes: number
  state: AttachmentCleanupState
  markedAt: string
  eligibleAt: string
  reclaimedBytes: number
  lastError: string | null
  operatorId: Id
  canPurge: boolean
}

export interface AttachmentCleanupReport {
  states: { state: AttachmentCleanupState; objectCount: number; sizeBytes: number }[]
  reclaimedBytes: number
  observationDays: number
  minAgeDays: number
}

export interface AttachmentCleanupScan {
  scanned: number
  marked: number
  protected: number
  observationDays: number
  minAgeDays: number
}

export interface ContentAnalyticsReport {
  from: string
  to: string
  timezone: string
  totals: { views: number; uniqueArticleViews: number }
  trend: { date: string; views: number; uniqueArticleViews: number }[]
  articles: { id: Id; title: string; views: number; uniqueArticleViews: number; slug?: string | null }[]
  sources: { domain: string | null; views: number }[]
  emptySearches: { term: string; count: number }[]
}
