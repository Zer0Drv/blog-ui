import { execFile } from 'node:child_process'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { verifyManifest } from './release-manifest.mjs'

const execute = promisify(execFile)
const repository = 'Zer0Drv/blog-ui'

export async function verifyAttestation(dist, sha, bundle, run = execute) {
  await run('gh', [
    'attestation', 'verify', join(dist, 'release.json'), '--bundle', bundle,
    '--repo', repository, '--signer-workflow', `${repository}/.github/workflows/cd.yml`,
    '--source-ref', 'refs/heads/main', '--source-digest', sha, '--deny-self-hosted-runners'
  ], { timeout: 120000, maxBuffer: 1048576 })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [dist, sha, runId, bundle] = process.argv.slice(2)
  const manifest = await verifyManifest(dist, sha)
  if (!/^\d+$/.test(runId) || manifest.runUrl !== `https://github.com/${repository}/actions/runs/${runId}`) {
    throw new Error('Release does not belong to this CD run')
  }
  // Hosted signing job checks the subject before signing. Production also verifies the downloaded bundle.
  if (bundle) await verifyAttestation(dist, sha, bundle)
}
