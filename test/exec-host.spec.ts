/**
 * Execution-host policy: this plugin's four file-backed tools stay local-only
 * (no `host` declaration, so the core rejects a remote target before dispatch),
 * and a service/command path that observes a remote session selection refuses
 * loudly instead of silently writing the local ledger.
 * @module dsh-research-report/test/exec-host.spec
 */

import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

describe('execution host policy', () => {
  it('declares no remote host on any of the four file-backed tools', async () => {
    const base = await mountBase('exec-host-local-only')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    for (const name of ['evidence_add', 'research_report', 'ledger_query', 'research_trail'] as const) {
      const tool = base.ctx.tools.get(name)
      expect(tool, `${name} should be registered`).toBeDefined()
      expect((tool as { host?: string }).host, `${name} must stay local-only`).toBeUndefined()
    }
  })

  it('refuses a service call when the session selected a remote execution host', async () => {
    const base = await mountBase('exec-host-remote')
    bases.push(base)
    base.ctx.provide('workingDirectory', {
      get: () => '/local/workspace',
      host: () => ({ id: 'ssh-devbox', cwd: '/remote/workspace' }),
    } as never)
    fibers.push(await mountPlugin(base))
    const result = await executeTool(base, 'evidence_add', {
      origin: 'inline:remote',
      content: 'this must not be written to the local ledger',
    })
    const value = result.value as unknown as EvidenceAddValue
    expect(value.ok).toBe(false)
    if (!value.ok) {
      expect(value.error.code).toBe('REMOTE_HOST_UNSUPPORTED')
      expect(value.error.message).toContain('ssh-devbox')
      expect(value.error.message).toContain('local-only')
    }
  })
})
