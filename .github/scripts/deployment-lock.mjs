import { execFile } from 'node:child_process'
import { constants } from 'node:fs'
import { lstat, open, rename, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const repository = 'Zer0Drv/blog-ui'
const frontendOwner = /^blog-ui-([1-9]\d*)-([1-9]\d*)$/
const staleAfter = 6 * 60 * 60 * 1000
export const lockPath = process.env.DEPLOYMENT_LOCK || 'E:/dev/zer0drv/.deployment.lock'

function sameLock(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.mtimeMs === b.mtimeMs
}

// Read the owner and timestamps from a single open file, including on Windows.
async function readLock(path) {
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
  const file = await open(path, flags)
  try {
    const stat = await file.stat()
    if (!stat.isFile()) throw new Error('Cannot identify deployment lock')
    const owner = await file.readFile('utf8')
    const entry = await lstat(path)
    if (!entry.isFile() || !sameLock(stat, entry)) throw new Error('Deployment lock changed while reading')
    return { stat, owner }
  } finally {
    await file.close()
  }
}

// The installer exits before the deploy steps run. Its PID cannot establish liveness.
async function recover(path, owner, run) {
  const { stat: before, owner: previous } = await readLock(path)
  if (Date.now() - before.mtimeMs < staleAfter) {
    throw new Error('Deployment lock is active or cannot be identified')
  }
  const match = frontendOwner.exec(previous)
  if (!match || previous === owner) throw new Error('Deployment lock belongs to another operation')
  const [, id, attempt] = match
  const response = await run('gh', ['api', `repos/${repository}/actions/runs/${id}/attempts/${attempt}`],
    { timeout: 30000, maxBuffer: 1048576 })
  const job = JSON.parse(response.stdout)
  if (job.repository?.full_name !== repository || String(job.id) !== id || String(job.run_attempt) !== attempt ||
      job.path !== '.github/workflows/cd.yml' || job.head_branch !== 'main' || job.status !== 'completed' || !job.conclusion) {
    throw new Error('Cannot confirm completion of the previous frontend deployment attempt')
  }

  // Serialize recoveries and atomically replace the old lock without leaving an unlocked window.
  const replacement = path + '.recover'
  await writeFile(replacement, owner, { flag: 'wx' })
  try {
    const after = await readLock(path)
    if (!sameLock(before, after.stat) || after.owner !== previous) {
      throw new Error('Deployment lock changed during recovery')
    }
    await rename(replacement, path)
  } catch (error) {
    await unlink(replacement)
    throw error
  }
  console.log(`Recovered completed deployment lock ${previous}`)
}

export async function deploymentLock(mode, owner, { path = lockPath, run = execute } = {}) {
  if (!frontendOwner.test(owner)) throw new Error('A frontend deployment owner token is required')
  if (mode === 'acquire') {
    try {
      await writeFile(path, owner, { flag: 'wx' })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      await recover(path, owner, run)
    }
  } else if (mode === 'release') {
    if ((await readLock(path)).owner !== owner) throw new Error('Deployment lock belongs to another operation')
    await unlink(path)
  } else throw new Error('Use acquire|release with an owner token')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await deploymentLock(process.argv[2], process.argv[3])
}
