import { execFile } from 'node:child_process'
import { lstat, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const repository = 'Zer0Drv/blog-ui'
const frontendOwner = /^blog-ui-([1-9]\d*)-([1-9]\d*)$/
const staleAfter = 6 * 60 * 60 * 1000
export const lockPath = process.env.DEPLOYMENT_LOCK || 'E:/dev/zer0drv/.deployment.lock'

// The installer exits before the deploy steps run. Its PID cannot establish liveness.
async function recover(path, owner, run) {
  const before = await lstat(path)
  if (!before.isFile() || Date.now() - before.mtimeMs < staleAfter) {
    throw new Error('Deployment lock is active or cannot be identified')
  }
  const previous = await readFile(path, 'utf8')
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
    const after = await lstat(path)
    if (!after.isFile() || before.ino !== after.ino || before.mtimeMs !== after.mtimeMs ||
        await readFile(path, 'utf8') !== previous) throw new Error('Deployment lock changed during recovery')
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
    if (await readFile(path, 'utf8') !== owner) throw new Error('Deployment lock belongs to another operation')
    await unlink(path)
  } else throw new Error('Use acquire|release with an owner token')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await deploymentLock(process.argv[2], process.argv[3])
}
