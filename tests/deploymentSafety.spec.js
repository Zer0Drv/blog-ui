// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rename, rm, stat, symlink, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deploymentLock } from '../.github/scripts/deployment-lock.mjs'
import { updateAssets } from '../.github/scripts/frontend-assets.mjs'

let directory
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'blog-ops-test-'))
})
afterEach(async () => {
  await rm(directory, { force: true, recursive: true })
})

describe('共享部署锁', () => {
  const owner = 'blog-ui-230-1'
  const original = 'blog-ui-120-2'
  const completed = {
    repository: { full_name: 'Zer0Drv/blog-ui' },
    id: 120, run_attempt: 2, path: '.github/workflows/cd.yml',
    head_branch: 'main', status: 'completed', conclusion: 'cancelled'
  }

  async function staleLock(value = original) {
    const path = join(directory, '.deployment.lock')
    await writeFile(path, value)
    const then = new Date(Date.now() - 7 * 60 * 60 * 1000)
    await utimes(path, then, then)
    return path
  }

  it('普通抢锁不查询 GitHub，不可释放另一运行的锁', async () => {
    const path = join(directory, '.deployment.lock')
    const run = vi.fn()
    await deploymentLock('acquire', owner, { path, run })
    await expect(deploymentLock('acquire', original, { path, run })).rejects.toThrow('active')
    await expect(deploymentLock('release', original, { path, run })).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
    await deploymentLock('release', owner, { path })
    await expect(readFile(path)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('仅回收已超时且同仓准确 attempt 结束的前端部署锁', async () => {
    const path = await staleLock()
    const run = vi.fn().mockResolvedValue({ stdout: JSON.stringify(completed) })
    await deploymentLock('acquire', owner, { path, run })
    expect(run).toHaveBeenCalledWith('gh', ['api', 'repos/Zer0Drv/blog-ui/actions/runs/120/attempts/2'], expect.any(Object))
    expect(await readFile(path, 'utf8')).toBe(owner)
  })

  it.each(['backup-123', 'blog-130-2', '1234', ''])('保留跨仓、备份与未知锁 %s', async value => {
    const path = await staleLock(value)
    const run = vi.fn()
    await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
    expect(await readFile(path, 'utf8')).toBe(value)
  })

  it.each([{ status: 'in_progress' }, { run_attempt: 3 }, { id: 123 }, { path: 'backup.yml' },
    { repository: { full_name: 'Zer0Drv/blog' } }, { conclusion: null }, { head_branch: 'test' }])(
    '拒绝不匹配或活跃的运行 %j', async update => {
      const path = await staleLock()
      const run = vi.fn().mockResolvedValue({ stdout: JSON.stringify({ ...completed, ...update }) })
      await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow('completion')
      expect(await readFile(path, 'utf8')).toBe(original)
    })

  it('等待期间同名同内容的锁被重新创建时保留新锁', async () => {
    const path = await staleLock()
    const timestamp = new Date(Math.floor(Date.now() / 1000) * 1000 - 86400000)
    await utimes(path, timestamp, timestamp)
    const run = async () => {
      await rename(path, path + '.old')
      await writeFile(path, original)
      await utimes(path, timestamp, timestamp)
      return { stdout: JSON.stringify(completed) }
    }
    await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow('changed')
    expect(await readFile(path, 'utf8')).toBe(original)
    await expect(stat(path + '.recover')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it.skipIf(process.platform === 'win32')('不回收指向普通文件的符号链接', async () => {
    const target = await staleLock()
    const path = join(directory, 'link')
    await symlink(target, path)
    const run = vi.fn()
    await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
    expect(await readFile(target, 'utf8')).toBe(original)
  })

  it('查询失败或等待期间持有者变化，不替换共享锁', async () => {
    const path = await staleLock()
    const run = vi.fn().mockRejectedValueOnce(new Error('unavailable')).mockImplementationOnce(async () => {
      await writeFile(path, 'backup-123')
      return { stdout: JSON.stringify(completed) }
    })
    await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow('unavailable')
    await expect(deploymentLock('acquire', owner, { path, run })).rejects.toThrow('changed')
    expect(await readFile(path, 'utf8')).toBe('backup-123')
  })
})

describe('延迟清理', () => {
  const day = 86400000
  const first = 'assets/first-12345678.js'
  const second = 'assets/second-abcd_123.css'
  const shared = 'assets/common-abcdefab.js'
  const sha = 'a'.repeat(40)
  function prepareRun() {
    const file = join(directory, 'release.json')
    const ledger = join(directory, '.ledger')
    const run = vi.fn(async (_cmd, args) => {
      if (args[0] === 'cat') return { stdout: await readFile(file, 'utf8') }
    })
    async function prepare(resource) {
      const files = [resource, shared, 'index.html', 'assets/static.html'].map(path => ({ path }))
      await writeFile(file, JSON.stringify({ sha, files }))
      await updateAssets('prepare', await readFile(file), { ledger, run })
    }
    const clean = now => updateAssets('clean', sha, { ledger, run, now })
    const removed = () => run.mock.calls.map(([, args]) => args).filter(args => args[0] === 'rm')
    return { prepare, file, clean, removed }
  }

  it('仅删除已退役至少七天的哈希资源，保留当前及共用资源', async () => {
    const { prepare, clean, removed } = prepareRun()
    await prepare(first)
    await clean(day)
    await prepare(second)
    await clean(20 * day)
    await clean(27 * day - 1)
    expect(removed()).toEqual([])
    await clean(27 * day)
    expect(removed()).toEqual([['rm', 'deploy/blog-frontend/' + first]])
  })

  it('回滚重新使用旧资源，即使目标冒烟失败也重新计算保留期', async () => {
    const { prepare, clean, removed } = prepareRun()
    await prepare(first)
    await clean(day)
    await prepare(second)
    await clean(3 * day)
    await prepare(first)
    await prepare(second)
    await clean(20 * day)
    expect(removed()).toEqual([])
  })

  it('冒烟后线上清单有变时不执行删除', async () => {
    const { prepare, file, clean, removed } = prepareRun()
    await prepare(first)
    await prepare(second)
    await clean(day)
    await writeFile(file, JSON.stringify({ sha, files: [] }))
    await expect(clean(20 * day)).rejects.toThrow('changed')
    expect(removed()).toEqual([])
  })
})
