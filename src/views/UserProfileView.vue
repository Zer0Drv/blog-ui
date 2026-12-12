<template>
  <div class="user-profile">
    <el-card v-if="profile" class="profile-card">
      <div class="profile-body">
        <el-avatar :size="72" :src="resolveUploadUrl(profile.avatar) || undefined">
          {{ (profile.nickname || profile.username || '?')[0] }}
        </el-avatar>
        <div class="profile-info">
          <h1 class="nickname">{{ profile.nickname || profile.username }}</h1>
          <p class="bio">{{ profile.bio || '这个人很懒，什么都没留下' }}</p>
          <div class="stats">
            <button type="button" class="clickable" aria-haspopup="dialog" @click="openFollowList('followers')">粉丝 {{ profile.followerCount || 0 }}</button>
            <button type="button" class="clickable" aria-haspopup="dialog" @click="openFollowList('following')">关注 {{ profile.followingCount || 0 }}</button>
            <span>文章 {{ profile.articleCount || 0 }}</span>
          </div>
        </div>
        <div v-if="!isSelf" class="actions">
          <el-button
            :type="profile.followed ? 'default' : 'primary'"
            :plain="!!profile.followed"
            :loading="following"
            @click="toggleFollow"
          >{{ profile.followed ? '已关注' : '+ 关注' }}</el-button>
          <el-button @click="onSendMessage">发私信</el-button>
        </div>
      </div>
    </el-card>
    <el-skeleton v-else-if="profileLoading" :rows="3" animated />

    <!-- 粉丝/关注列表弹窗 -->
    <el-dialog v-model="followDialog.visible" :title="followDialog.type === 'followers' ? '粉丝' : '关注'" width="min(420px, calc(100vw - 32px))">
      <el-skeleton v-if="followDialog.loading" :rows="4" animated />
      <template v-else>
        <el-empty v-if="!followDialog.list.length" description="暂无数据" />
        <router-link
          v-for="u in followDialog.list"
          :key="u.id"
          class="follow-item"
          :to="`/users/${u.id}`"
          @click="followDialog.visible = false"
        >
          <el-avatar :size="36" :src="resolveUploadUrl(u.avatar) || undefined">{{ (u.nickname || u.username || '?')[0] }}</el-avatar>
          <div class="follow-info">
            <div class="follow-name">{{ u.nickname || u.username }}</div>
            <div class="follow-bio">{{ u.bio || '这个人很懒，什么都没留下' }}</div>
          </div>
        </router-link>
        <el-pagination
          v-if="followDialog.total > followDialog.size"
          layout="prev, pager, next"
          :total="followDialog.total"
          :page-size="followDialog.size"
          :current-page="followDialog.page"
          @current-change="p => { followDialog.page = p; loadFollowList() }"
        />
      </template>
    </el-dialog>

    <h2 class="section-title">TA 的文章</h2>
    <el-skeleton v-if="articlesLoading" :rows="6" animated />
    <template v-else>
      <el-empty v-if="!articles.length" description="暂无文章" />
      <el-card
        v-for="a in articles"
        :key="a.id"
        class="article-card"
        shadow="hover"
      >
        <div class="card-body">
          <img v-if="a.cover" :src="resolveUploadUrl(a.cover)" class="cover" :alt="`《${a.title}》封面`" />
          <div class="info">
            <h3 class="title"><router-link :to="articlePath(a)" class="article-link">{{ a.title }}</router-link></h3>
            <p class="summary">{{ a.summary }}</p>
            <div class="meta">
              <span>{{ formatTime(a.publishTime || a.createTime) }}</span>
              <el-tag v-if="a.categoryName" size="small" type="info">{{ a.categoryName }}</el-tag>
            </div>
          </div>
        </div>
      </el-card>
      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="size"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="loadArticles"
          @size-change="onSizeChange"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getUserProfile, follow, unfollow, pageUserArticles, listFollowers, listFollowing } from '../api/social'
import { resolveUploadUrl } from '../api/upload'
import { useAuthStore } from '../stores/auth'
import { onProfileUpdated } from '../utils/profileSync'
import { articlePath } from '../utils/articleLink'
import { useDocumentTitle } from '../composables/useDocumentTitle'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// 页签标题：主页加载完成后覆盖为用户昵称，离开页面自动恢复路由标题
const { setTitle } = useDocumentTitle()

const userId = computed(() => route.params.id)
const profile = ref(null)
const profileLoading = ref(true)
const following = ref(false)

const articles = ref([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const articlesLoading = ref(false)

const isSelf = computed(() => auth.user && profile.value && String(auth.user.id) === String(profile.value.id))

function formatTime(t) {
  return t ? String(t).replace('T', ' ').slice(0, 16) : ''
}

async function loadProfile() {
  profileLoading.value = true
  try {
    profile.value = await getUserProfile(userId.value)
    setTitle(profile.value?.nickname || profile.value?.username)
  } catch { /* 拦截器已提示 */ } finally {
    profileLoading.value = false
  }
}

async function loadArticles() {
  articlesLoading.value = true
  try {
    const data = await pageUserArticles(userId.value, page.value, size.value)
    articles.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally {
    articlesLoading.value = false
  }
}

function onSizeChange() {
  page.value = 1
  loadArticles()
}

async function toggleFollow() {
  if (!auth.isLoggedIn) {
    ElMessage.info('请先登录')
    router.push('/login')
    return
  }
  following.value = true
  try {
    if (profile.value.followed) {
      await unfollow(userId.value)
      profile.value.followed = false
      profile.value.followerCount = Math.max(0, (profile.value.followerCount || 0) - 1)
      ElMessage.success('已取消关注')
    } else {
      await follow(userId.value)
      profile.value.followed = true
      profile.value.followerCount = (profile.value.followerCount || 0) + 1
      ElMessage.success('关注成功')
    }
  } catch { /* 拦截器已提示 */ } finally {
    following.value = false
  }
}

// 粉丝/关注列表弹窗
const followDialog = reactive({ visible: false, type: 'followers', list: [], page: 1, size: 10, total: 0, loading: false })

function openFollowList(type) {
  followDialog.type = type
  followDialog.page = 1
  followDialog.visible = true
  loadFollowList()
}

async function loadFollowList() {
  followDialog.loading = true
  try {
    const fetch = followDialog.type === 'followers' ? listFollowers : listFollowing
    const data = await fetch(userId.value, followDialog.page, followDialog.size)
    followDialog.list = data.records || []
    followDialog.total = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally {
    followDialog.loading = false
  }
}

// 发私信：跳到私信页并带上 peerId，由 MessagesView 打开/新建会话
function onSendMessage() {
  if (!auth.isLoggedIn) {
    ElMessage.info('请先登录')
    router.push('/login')
    return
  }
  router.push(`/messages?peerId=${userId.value}`)
}

async function init() {
  page.value = 1
  await Promise.all([
    loadProfile(),
    loadArticles()
  ])
}

// 同一组件复用时（/users/:id 间切换）重新加载
watch(userId, init)
onMounted(init)

// 资料变更（头像/昵称等）时重新拉取当前页 profile，保证头像即时刷新
const offProfileUpdated = onProfileUpdated(loadProfile)
onUnmounted(offProfileUpdated)
</script>

<style scoped>
.actions {
  display: flex;
  gap: 8px;
}
.clickable {
  background: none;
  border: 0;
  padding: 0;
  color: #2865a4;
  font: inherit;
  cursor: pointer;
}
.clickable:hover {
  color: #409eff;
}
.follow-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  cursor: pointer;
  border-radius: 6px;
}
.follow-item:hover {
  background: #f5f7fa;
}
.follow-info {
  min-width: 0;
}
.follow-name {
  font-weight: 500;
  color: #303133;
}
.follow-bio {
  font-size: 12px;
  color: #606266;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-profile {
  max-width: 860px;
  margin: 0 auto;
}
.profile-card {
  margin-bottom: 20px;
}
.profile-body {
  display: flex;
  gap: 20px;
  align-items: center;
}
.profile-info {
  flex: 1;
  min-width: 0;
}
.nickname {
  font-size: 24px;
  margin: 0 0 6px;
  color: #303133;
}
.bio {
  margin: 0 0 10px;
  color: #606266;
  font-size: 13px;
}
.stats {
  display: flex;
  gap: 20px;
  color: #606266;
  font-size: 13px;
}
.section-title {
  color: #303133;
}
.article-card {
  position: relative;
  margin-bottom: 14px;
  cursor: pointer;
}
.card-body {
  display: flex;
  gap: 16px;
}
.cover {
  width: 160px;
  height: 110px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
}
.info {
  min-width: 0;
}
.title {
  margin: 0 0 8px;
  font-size: 18px;
  color: #303133;
}
.summary {
  margin: 0 0 10px;
  color: #606266;
  font-size: 13px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.meta {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #606266;
  font-size: 12px;
  flex-wrap: wrap;
}
.pager {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}
</style>
