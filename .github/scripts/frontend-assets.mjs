import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buffer } from 'node:stream/consumers'
import { promisify } from 'node:util'
import { lockPath } from './deployment-lock.mjs'

const execute = promisify(execFile)
const retention = 7 * 24 * 60 * 60 * 1000
const asset = /^assets\/[\w.-]+-[\w-]{8}\.[a-zA-Z0-9]+$/
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

// The deployment lock serializes updates. Track only hashed Vite files seen in verified releases.
// null = possibly in use. Start the grace period only after a successful smoke check.
export async function updateAssets(mode, target, {
  ledger = lockPath + '.frontend-assets.json', run = execute, now = Date.now()
} = {}) {
  let state
  try {
    state = JSON.parse(await readFile(ledger, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT' || mode !== 'prepare') throw error
    state = { retired: {} }
  }

  if (mode === 'prepare') {
    const bytes = target
    state.manifestDigest = digest(bytes)
    for (const { path } of JSON.parse(bytes).files) {
      if (asset.test(path)) state.retired[path] = null
    }
  } else if (mode === 'clean') {
    const options = { timeout: 30000, maxBuffer: 8 * 1024 * 1024 }
    const { stdout } = await run('mc', ['cat', 'deploy/blog-frontend/release.json'], options)
    const manifest = JSON.parse(stdout)
    if (manifest.sha !== target || digest(stdout) !== state.manifestDigest) {
      throw new Error('Active manifest changed before cleanup')
    }
    const current = new Set(manifest.files.map(file => file.path))
    for (const [path, since] of Object.entries(state.retired)) {
      if (!asset.test(path)) throw new Error('Unexpected asset path')
      if (current.has(path)) state.retired[path] = null
      else if (since === null) state.retired[path] = now
      else if (Number.isSafeInteger(since) && since > 0 && now - since >= retention) {
        await run('mc', ['rm', `deploy/blog-frontend/${path}`], options)
        delete state.retired[path]
      }
    }
  } else throw new Error('Use prepare with manifest on stdin or clean <sha>')

  const temp = ledger + '.tmp'
  await writeFile(temp, JSON.stringify(state))
  await rename(temp, ledger)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const mode = process.argv[2]
  await updateAssets(mode, mode === 'prepare' ? await buffer(process.stdin) : process.argv[3])
}
