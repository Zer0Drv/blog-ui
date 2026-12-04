// Populate the local BrowserE2EServer for a gallery preview. Safe to rerun.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { request } from '@playwright/test'

const stories = [
  {
    slug: 'cut-the-deck', title: '切牌的时候，看我的左手',
    summary: '右手越忙，左手越闲。至少我希望你这么想。',
    paragraphs: ['我让第一排那位先生亲手切牌。他切得很重，像是终于逮住了我。', '我把右手摊给他看。等他想起我的左手，他签过名的那张红桃已经夹在节目单第七页。散场前他跑来问为什么偏偏是第七页。我说，你刚好把那里折了个角。']
  },
  {
    slug: 'mirror-inventory', title: '碎镜清点',
    summary: '收场时地上有十三片。装箱单上只有十二片。',
    paragraphs: ['老钟敲过十二下，我还蹲在幕布后头数玻璃。前十二片各照出一只眼睛，最后一片照见了明晚的空座位。', '我拿铅笔把座号抄在袖口，碎片用丝绒单独包好。明天开场前，我得去那个位置坐一会儿。']
  },
  {
    slug: 'rain-deal', title: '雨声盖过洗牌声的那一晚',
    summary: '露天场没有屋檐。恰好，那一手也用不着掌声。',
    paragraphs: ['第三排撑起第一把伞时，整副牌已经受潮黏在一起。我把它收了，找前排的小孩借了一枚硬币。', '硬币敲在伞骨上，叮的一声。过了一会儿，场子另一头有人从雨靴里倒出个两块钱。那是我今年听过最响的一次掌声。']
  },
  {
    slug: 'missing-star', title: '北边的星少了一颗',
    summary: '占星师来讨账。我请他先把望远镜转向观众席。',
    paragraphs: ['我在金箔上刻最后一道线时，屋顶正好漏了个洞。光落在桌角，大小刚好盖住方块 A 的那个点。', '占星师说他昨晚少记了一颗星。给他看完谢幕时拍的照片，他就走了。那一点光在外婆的胸针上，她戴着回家了。']
  },
  {
    slug: 'borrowed-sleeve', title: '借我一截袖口',
    summary: '裁缝替我收窄了半寸。整套手法只好从头练。',
    paragraphs: ['新礼服的袖子窄得藏不下一枚银币。我去找裁缝理论，他递给我一面全身镜，说嘉豪，你的手好看，干吗总往袖子里塞。', '那天我卷起袖子练到关门。第二晚，银币从观众自己的袖口滚出来。我给裁缝留了前排。']
  },
  {
    slug: 'green-quartz', title: '那块绿水晶偏了三度',
    summary: '灯光师以为我会让他扶正。我让他再偏半度。',
    paragraphs: ['灯一开，主晶旁边就多出一根极细的绿线。它越过牌桌，照亮了最后一排空座上的灰。', '我沿着那条光走过去，把今晚的底牌压在椅垫下面。回到台上时第一排还在盯着水晶。很好，开场。']
  },
  {
    slug: 'red-joker', title: '红鬼牌留给谁',
    summary: '整晚只有一名观众没有鼓掌。我把最后一张牌留给了她。',
    paragraphs: ['她始终坐得笔直。别人忙着看我举起的手，她看的是桌沿下那一小块阴影。', '谢幕后她说，第三次换牌的时候你慢了一拍。我把红鬼牌递过去，签名那栏留着空白。下次带着你的牌来，换我坐下面。']
  },
  {
    slug: 'after-curtain', title: '落幕后，灯再亮十秒',
    summary: '最后一排还坐着一个人。他买的是当年的票。',
    paragraphs: ['剧院换过两次门牌，后台那盏灯一直没换。我吩咐灯光师晚十秒关，让最后一排看清我空着的双手。', '老人从口袋里摸出半张旧票。二十年前我第一次把牌掉在地上，是他在那儿第一个鼓掌。这回我把整副牌摆到他面前，请他先抽。']
  },
  {
    slug: 'pocket-watch', title: '停在九点零七分',
    summary: '那只表比我出道还早，只在返场时走一个字。',
    paragraphs: ['怀表的分针卡在七分的位置。表匠说齿轮都好，你听，它还在走。我把耳朵凑过去，只听到戏院门口的报幕声。', '第二天我让他坐第一排。返场时，请他把怀表扣在掌心。从那以后，它一直比街口的钟快一场掌声。']
  },
  {
    slug: 'chalk-circle', title: '粉笔画的法阵，也算数',
    summary: '最贵的道具摔坏了。场务从口袋里掏出半根粉笔。',
    paragraphs: ['我蹲在台口画了个圆，还剩一指宽的时候故意停住。观众席里一个孩子急得站起来，用手在空中把它补好。', '追光熄了，那一指宽的缺口亮了起来。第二天我找木匠把这块地板留下。那个孩子来时，他可以在上面再画一次。']
  },
  {
    slug: 'two-sided-ticket', title: '票根的反面',
    summary: '请把票留到散场。演出的最后一行字印在那里。',
    paragraphs: ['检票员撕走右边，观众拿走左边。大堂里攒了一筐半张的月亮，我从里面随手挑出一枚。', '临谢幕，有人伸手摸到口袋里的票根，发现两边恰好能合上。上面是我昨晚写的几个字：你来得正好。']
  }
]

const baseURL = 'http://127.0.0.1:28082'
const fixture = JSON.parse(await readFile(new URL('../e2e-artifacts/fixture.json', import.meta.url), 'utf8'))
assert.equal(fixture.backend, baseURL)
assert.match(fixture.runId, /^[a-f0-9]{32}$/)
assert.equal(fixture.accounts.author, 'be2e_' + fixture.runId.slice(0, 12) + '_author')
const client = await request.newContext({ baseURL, extraHTTPHeaders: { 'X-Requested-With': 'XMLHttpRequest' } })
async function data(response) {
  assert.ok(response.ok(), 'Local preview API returned HTTP ' + response.status())
  const body = await response.json()
  assert.equal(String(body.code), '200', body.message)
  return body.data
}
try {
  const seed = await data(await client.get('/articles/' + fixture.articles.public))
  assert.equal(seed.slug, 'e2e-' + fixture.runId + '-public')
  await data(await client.post('/auth/login', { data: { username: fixture.accounts.author, password: 'Browser-e2e-passw0rd!' } }))
  const list = await data(await client.get('/articles', { params: { page: 1, size: 100 } }))
  const existing = new Set(list.records.map(row => row.slug))
  let added = 0
  for (const story of stories) {
    const slug = 'gallery-preview-' + story.slug
    const content = story.paragraphs.join('\n\n')
    if (!existing.has(slug)) {
      await data(await client.post('/articles', { data: {
        slug, title: story.title, summary: story.summary, content, status: 'PUBLISHED', editorType: 'MARKDOWN'
      } }))
      added++
    }
    const saved = await data(await client.get('/articles/slug/' + slug))
    assert.equal(saved.content, content)
    assert.equal(saved.title, story.title)
  }
  console.log('Gallery preview stories ready:', stories.length, 'new:', added)
} finally {
  await client.dispose()
}
