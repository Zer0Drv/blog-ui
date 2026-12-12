// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, readFile, rm, writeFile, symlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createManifest, verifyManifest } from '../.github/scripts/release-manifest.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const sha = '0123456789abcdef0123456789abcdef01234567'
const runUrl = 'https://github.com/Zer0Drv/blog-ui/actions/runs/123'
const temporary = []
const bash = process.env.WORKFLOW_TEST_BASH || (process.platform === 'win32' ? 'D:/Git/bin/bash.exe' : 'bash')

afterEach(async () => {
  await Promise.all(temporary.splice(0).map(path => rm(path, { recursive: true, force: true })))
})

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'blog-release-'))
  temporary.push(directory)
  const dist = join(directory, 'dist')
  await mkdir(join(dist, 'assets'), { recursive: true })
  await writeFile(join(dist, 'index.html'), '<html><script src="/assets/app.js"></script></html>')
  await writeFile(join(dist, 'assets/app.js'), 'console.log("fixture")')
  return { directory, dist }
}

async function manifestUpdate(dist, update) {
  const path = join(dist, 'release.json')
  const value = JSON.parse(await readFile(path, 'utf8'))
  update(value)
  await writeFile(path, JSON.stringify(value))
}

async function shell(script, directory, environment = {}) {
  const scriptFile = join(directory, 'fixture.sh')
  await writeFile(scriptFile, script)
  const result = spawnSync(bash, ['--noprofile', '--norc', '-eo', 'pipefail', scriptFile.replaceAll('\\', '/')], {
    cwd: directory, env: { ...process.env, ...environment }, encoding: 'utf8', timeout: 15000
  })
  if (result.error) throw result.error
  return result
}

function jobSection(workflow, name) {
  const section = workflow.split(new RegExp(`^  ${name}:\\r?$`, 'm'))[1]
  expect(section, `missing job ${name}`).toBeDefined()
  return section.split(/^  [\w-]+:\r?$/m)[0]
}

function stepContaining(section, text) {
  const step = section.split(/^      - name:/m).find(value => value.includes(text))
  expect(step, `missing step containing ${text}`).toBeDefined()
  return step
}

function stepScript(step) {
  return step.replaceAll('\r\n', '\n').split('        run: |\n')[1].split('\n')
    .filter(line => line.startsWith('          ') || !line.trim()).map(line => line.slice(10)).join('\n')
}

async function gateScript() {
  const workflow = await readFile(join(root, '.github/workflows/cd.yml'), 'utf8')
  return stepScript(jobSection(workflow, 'gate'))
}

describe('release inventory and exact commit', () => {
  it('records a complete inventory and verifies the exact bytes', async () => {
    const { dist } = await fixture()
    const manifest = await createManifest(dist, sha, runUrl)
    expect(manifest.files.map(file => file.path)).toEqual(['assets/app.js', 'index.html'])
    expect(await verifyManifest(dist, sha)).toEqual(manifest)
  })

  it.each(['changed', 'missing', 'extra', 'wrong commit', 'bad schema', 'duplicate', 'traversal', 'bad checksum'])(
    'rejects %s before release', async reason => {
      const { dist } = await fixture()
      await createManifest(dist, sha, runUrl)
      if (reason === 'changed') await writeFile(join(dist, 'assets/app.js'), 'altered')
      if (reason === 'missing') await rm(join(dist, 'assets/app.js'))
      if (reason === 'extra') await writeFile(join(dist, 'unexpected.js'), 'extra')
      if (reason === 'wrong commit') await manifestUpdate(dist, value => { value.sha = 'f'.repeat(40) })
      if (reason === 'bad schema') await manifestUpdate(dist, value => { value.schemaVersion = 2 })
      if (reason === 'duplicate') await manifestUpdate(dist, value => { value.files.push(value.files[0]) })
      if (reason === 'traversal') await manifestUpdate(dist, value => { value.files[0].path = '../outside.js' })
      if (reason === 'bad checksum') await manifestUpdate(dist, value => { value.files[0].sha256 = 'f'.repeat(64) })
      await expect(verifyManifest(dist, sha)).rejects.toThrow()
    }
  )

  it('rejects missing or invalid manifests and an invalid target SHA', async () => {
    const { dist } = await fixture()
    await expect(verifyManifest(dist, sha)).rejects.toThrow()
    await writeFile(join(dist, 'release.json'), '{broken')
    await expect(verifyManifest(dist, sha)).rejects.toThrow()
    await expect(createManifest(dist, 'main', runUrl)).rejects.toThrow('40-character')
  })

  it('requires an entry page', async () => {
    const { dist } = await fixture()
    await rm(join(dist, 'index.html'))
    await expect(createManifest(dist, sha, runUrl)).rejects.toThrow('index.html')
  })

  it('rejects directory links in downloaded output', async () => {
    const { dist, directory } = await fixture()
    await createManifest(dist, sha, runUrl)
    const outside = join(directory, 'outside')
    await mkdir(outside)
    await writeFile(join(outside, 'outside.js'), 'outside')
    await symlink(outside, join(dist, 'assets/link'), process.platform === 'win32' ? 'junction' : 'dir')
    await expect(verifyManifest(dist, sha)).rejects.toThrow('Symbolic links')
  })
})

describe.skipIf(process.platform === 'win32' && !existsSync(bash))('actual workflow shell guards', () => {
  it.each([
    ['refs/heads/main', 'push', '', '', 0, 'true', 'false'],
    ['refs/heads/main', 'push', '[SKIP CD]', '', 0, 'false', 'false'],
    ['refs/heads/main', 'workflow_dispatch', '[skip cd]', '', 0, 'true', 'false'],
    ['refs/heads/main', 'workflow_dispatch', '', 'sha-1a2b3c4d', 0, 'true', 'true'],
    ['refs/heads/feature', 'push', '', '', 1],
    ['refs/heads/feature', 'workflow_dispatch', '', 'sha-1a2b3c4d', 1],
    ['refs/heads/main', 'workflow_dispatch', '', 'latest', 1],
    ['refs/heads/main', 'workflow_dispatch', '', 'sha-DEADBEEF', 1],
    ['refs/heads/main', 'workflow_dispatch', '', 'sha-12345678;echo bad', 1]
  ])('gates %s %s %s %s', async (ref, event, message, tag, status, deploy, rollback) => {
    const { directory } = await fixture()
    const output = join(directory, 'outputs')
    const result = await shell(await gateScript(), directory, {
      RELEASE_REF: ref, EVENT_NAME: event, MSG: message, ROLLBACK_TAG: tag, GITHUB_OUTPUT: output.replaceAll('\\', '/')
    })
    expect(result.status, result.stderr || result.stdout).toBe(status)
    if (status === 0) {
      const flags = await readFile(output, 'utf8')
      expect(flags).toContain(`deploy=${deploy}\n`)
      expect(flags).toContain(`rollback=${rollback}\n`)
    } else expect(existsSync(output)).toBe(false)
  })

  it('transfers the exact smoke report to the hosted runner and rejects a missing payload', async () => {
    const workflow = await readFile(join(root, '.github/workflows/cd.yml'), 'utf8')
    const collect = stepScript(stepContaining(jobSection(workflow, 'deploy'), 'id: collect_evidence'))
    const restore = stepScript(stepContaining(jobSection(workflow, 'evidence'), 'REPORT:'))
    const { directory } = await fixture()
    const hosted = join(directory, 'hosted runner')
    const output = join(directory, 'outputs')
    const name = 'gateway-smoke-123-2.json'
    const report = Buffer.from('{"ok":true,"check":"网关"}\n')
    const run = { GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2' }
    await mkdir(hosted)
    await writeFile(join(directory, name), report)
    const captured = await shell(collect, directory, {
      ...run, RUNNER_TEMP: directory.replaceAll('\\', '/'), GITHUB_OUTPUT: output.replaceAll('\\', '/')
    })
    expect(captured.status, captured.stderr).toBe(0)
    const [, payload] = /^report=(.+)\n$/.exec(await readFile(output, 'utf8'))
    const restored = await shell(restore, hosted, { ...run, REPORT: payload })
    expect(restored.status, restored.stderr).toBe(0)
    expect(await readFile(join(hosted, name))).toEqual(report)
    expect((await shell(restore, hosted, { ...run, REPORT: '' })).status).toBe(1)
  })

  it.each(['valid', 'replay', 'wrong commit', 'changed', 'missing manifest', 'wrong tag', 'wrong run', 'missing proof', 'bad proof', 'archive failure', 'proof failure', 'occupied tag', 'asset failure'])(
    'does not write storage before verification: %s', async scenario => {
      const { directory, dist } = await fixture()
      await createManifest(dist, sha, runUrl)
      if (scenario === 'wrong commit') await manifestUpdate(dist, value => { value.sha = 'f'.repeat(40) })
      if (scenario === 'changed') await writeFile(join(dist, 'assets/app.js'), 'altered')
      if (scenario === 'missing manifest') await rm(join(dist, 'release.json'))
      const calls = join(directory, 'calls')
      const bundle = join(directory, 'release.sigstore.json')
      if (scenario !== 'missing proof') await writeFile(bundle, 'fixture')
      const script = `
# Run the real manifest and run checks. Only the external signature and MinIO services are simulated.
fixture_node() {
  if [[ "$1" == */release-attestation.mjs ]]; then
    test -s "$5"
    "$REAL_NODE" "$1" "$2" "$3" "$4"
    [[ "$SCENARIO" != 'bad proof' ]]
  else
    "$REAL_NODE" "$@"
  fi
}
mc() {
  printf '%s\\n' "$*" >> "$MC_CALLS"
  if [[ "$SCENARIO" == 'archive failure' && "$1" == cp ]]; then return 1; fi
  if [[ "$SCENARIO" == 'proof failure' && "$1" == cp && "$3" == */release.sigstore.json ]]; then return 1; fi
  if [[ "$SCENARIO" == 'asset failure' && "$1" == mirror ]]; then return 1; fi
  if [[ "$SCENARIO" == 'occupied tag' && "$1" == ls ]]; then echo 'previous'; fi
  if [[ "$SCENARIO" == 'replay' ]]; then
    if [[ "$1" == ls ]]; then echo 'previous'; fi
    if [[ "$1" == cp && "$2" == --recursive ]]; then
      cp -r dist archived/
      cp "$BUNDLE" archived/release.sigstore.json
    fi
  fi
}
source "$PUBLISH_SCRIPT"
`
      const result = await shell(script, directory, {
        RELEASE_SHA: sha, FRONTEND_TAG: scenario === 'wrong tag' ? 'sha-ffffffff' : `sha-${sha.slice(0, 8)}`,
        NODE_BIN: 'fixture_node', REAL_NODE: process.execPath.replaceAll('\\', '/'),
        PUBLISH_SCRIPT: resolve(root, '.github/scripts/publish-frontend.sh').replaceAll('\\', '/'),
        MINIO_ACCESS_KEY: 'fixture', MINIO_SECRET_KEY: 'fixture', MC_CALLS: calls.replaceAll('\\', '/'),
        GITHUB_RUN_ID: scenario === 'wrong run' ? '321' : '123', SCENARIO: scenario,
        DEPLOYMENT_LOCK: join(directory, 'lock').replaceAll('\\', '/'), BUNDLE: bundle.replaceAll('\\', '/')
      })
      expect(result.status === 0, result.stderr || result.stdout).toBe(['valid', 'replay'].includes(scenario))
      if (!['valid', 'replay', 'archive failure', 'proof failure', 'occupied tag', 'asset failure'].includes(scenario)) {
        expect(existsSync(calls)).toBe(false)
        return
      }
      const operations = await readFile(calls, 'utf8')
      const archive = 'cp --recursive dist/ deploy/blog-frontend-releases/sha-01234567/'
      if (scenario === 'replay') {
        expect(operations).toContain('cp --recursive deploy/blog-frontend-releases/sha-01234567/ archived/')
        expect(operations).not.toContain(archive)
        expect(operations).toContain('cp dist/index.html deploy/blog-frontend/index.html')
        return
      }
      if (scenario === 'occupied tag') expect(operations).not.toContain(archive)
      else expect(operations).toContain(archive)
      expect(operations).not.toContain('--remove')
      if (scenario === 'valid') {
        const steps = [archive, 'deploy/blog-frontend-releases/sha-01234567/release.sigstore.json',
          'mirror --overwrite --exclude index.html --exclude release.json dist/ deploy/blog-frontend/',
          'cp dist/index.html deploy/blog-frontend/index.html', 'cp dist/release.json deploy/blog-frontend/release.json']
        let previous = -1
        for (const step of steps) {
          expect(operations.indexOf(step)).toBeGreaterThan(previous)
          previous = operations.indexOf(step)
        }
      } else if (scenario === 'asset failure') {
        expect(operations).toContain('mirror --overwrite')
        expect(operations).not.toContain('cp dist/index.html')
      } else expect(operations).not.toContain('deploy/blog-frontend/')
    }
  )
})

it('requires the whole same-commit CI and production approval before consuming its artifact', async () => {
  const cd = await readFile(join(root, '.github/workflows/cd.yml'), 'utf8')
  const ci = await readFile(join(root, '.github/workflows/ci.yml'), 'utf8')
  expect(ci).toContain('  workflow_call:')
  expect(jobSection(cd, 'ci')).toContain('uses: ./.github/workflows/ci.yml')
  expect(ci).toContain('value: ${{ jobs.build.outputs.artifact }}')
  const deploy = jobSection(cd, 'deploy')
  const attest = jobSection(cd, 'attest')
  expect(attest).toContain('runs-on: ubuntu-latest')
  expect(attest).toContain("github.ref == 'refs/heads/main'")
  expect(attest).toContain("needs.ci.result == 'success'")
  expect(attest).toContain('needs.ci.outputs.sha == github.sha')
  expect(attest).toContain('id-token: write')
  expect(attest).toContain('attestations: write')
  expect(attest).toMatch(/actions\/attest@[0-9a-f]{40}/)
  expect(attest).toContain('subject-path: dist/release.json')
  expect(attest).toContain('steps.sign.outputs.bundle-path')
  expect(deploy).toContain('needs: [gate, ci, attest]')
  expect(deploy).toContain("needs.attest.result == 'success'")
  expect(deploy).toContain('name: ${{ needs.attest.outputs.artifact }}')
  expect(deploy).not.toContain('id-token: write')
  expect(deploy).toContain('!cancelled()')
  expect(deploy).toContain("needs.ci.result == 'success' && needs.ci.outputs.sha == github.sha")
  expect(deploy).toContain("needs.gate.outputs.rollback == 'true' && needs.ci.result == 'skipped'")
  expect(deploy).toContain('environment: production')
  expect(deploy).toContain('name: ${{ needs.ci.outputs.artifact }}')
  expect(deploy).toContain('ref: ${{ github.sha }}')
  expect(ci).toContain('ref: ${{ github.sha }}')
  expect(ci).not.toContain('continue-on-error:')
  expect(jobSection(ci, 'build')).not.toMatch(/^    if:/m)
  for (const command of ['pnpm install --frozen-lockfile', 'pnpm test', 'pnpm run build', 'test "$(git rev-parse HEAD)" = "$RELEASE_SHA"']) {
    const step = ci.split(/\r?\n\s+- name:/).find(value => value.includes(command))
    expect(step).toBeDefined()
    expect(step).not.toMatch(/^\s+if:/m)
  }
})

it('retries only the same run artifact with its digest and isolates the retry directory', async () => {
  const cd = await readFile(join(root, '.github/workflows/cd.yml'), 'utf8')
  const deploy = jobSection(cd, 'deploy')
  const download = stepContaining(deploy, 'id: download_artifact')
  const retry = stepContaining(deploy, 'github-token: ${{ github.token }}')
  const publish = stepContaining(deploy, 'publish-frontend.sh')
  expect(download).toContain('continue-on-error: true')
  expect(cd.replace(download, '')).not.toContain('continue-on-error:')
  for (const step of [download, retry]) {
    expect(step).toContain("needs.gate.outputs.rollback == 'false'")
    expect(step).toContain('name: ${{ needs.ci.outputs.artifact }}')
    expect(step).toContain('digest-mismatch: error')
  }
  expect(retry).toContain("steps.download_artifact.outcome == 'failure'")
  expect(retry).toContain('repository: ${{ github.repository }}')
  expect(retry).toContain('run-id: ${{ github.run_id }}')
  expect(retry).toContain('${{ github.run_attempt }}-retry/dist')
  expect(publish).toContain("steps.download_artifact.outcome == 'failure' && '-retry'")
})

it('uploads smoke evidence independently from production and requires it after a successful deploy', async () => {
  const cd = await readFile(join(root, '.github/workflows/cd.yml'), 'utf8')
  const deploy = jobSection(cd, 'deploy')
  const evidence = jobSection(cd, 'evidence')
  expect(deploy).not.toContain('actions/upload-artifact')
  expect(deploy).toContain('smoke_evidence: ${{ steps.collect_evidence.outputs.report }}')
  expect(evidence).toContain('needs: deploy')
  expect(evidence).toContain("needs.deploy.result == 'success' || needs.deploy.outputs.smoke_evidence != ''")
  expect(evidence).toContain('runs-on: ubuntu-latest')
  expect(evidence).toContain('REPORT: ${{ needs.deploy.outputs.smoke_evidence }}')
  expect(evidence).toContain('name: gateway-smoke-${{ github.sha }}-${{ github.run_attempt }}')
  expect(evidence).toContain('if-no-files-found: error')
})

it('includes real browser E2E in complete reusable CI without optional execution', async () => {
  const ci = await readFile(join(root, '.github/workflows/ci.yml'), 'utf8')
  const e2e = jobSection(ci, 'browser-e2e')
  expect(e2e).not.toMatch(/^    if:/m)
  expect(e2e).not.toContain('continue-on-error:')
  expect(e2e).toContain('repository: Zer0Drv/blog')
  expect(e2e).toMatch(/ref: [a-f0-9]{40}/)
  const browserStep = e2e.split(/\r?\n\s+- name:/).find(step => step.includes('run: pnpm test:e2e'))
  expect(browserStep).toBeDefined()
  expect(browserStep).not.toMatch(/^\s+if:/m)
  expect(e2e).toContain('if: always()')
  expect(e2e).toContain('path: e2e-artifacts/')
})
