/**
 * Config unit tests: explicit defaults and fail-loud bounds.
 * @module dsh-research-report/test/config.spec
 */

import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../src/config.ts'

describe('resolveConfig', () => {
  it('fills the documented defaults', () => {
    const resolved = resolveConfig({})
    expect(resolved.enabled).toBe(true)
    expect(resolved.ledgerRoot).toBe(path.resolve('.research-ledger'))
    expect(resolved.reportRoot).toBe(path.resolve('research-reports'))
    expect(resolved.ledgerRootSpec).toBe('.research-ledger')
    expect(resolved.reportRootSpec).toBe('research-reports')
    expect(resolved.workspaceRoot).toBeUndefined()
    expect(resolved.maxEvidenceBytes).toBe(2 * 1024 * 1024)
    expect(resolved.maxEvidencePerReport).toBe(200)
    expect(resolved.fetchTimeoutMs).toBe(20_000)
    expect(resolved.requireJournalMetadata).toBe(false)
    expect(resolved.includeEvidence).toBe('bound')
    expect(resolved.maxBundleBytes).toBe(64 * 1024 * 1024)
    expect(resolved.maxSourceFileBytes).toBe(16 * 1024 * 1024)
    expect(resolved.signingKeyPath).toBeUndefined()
    expect(resolved.advisoryEnabled).toBe(false)
    expect(resolved.advisoryTimeoutMs).toBe(60_000)
    expect(resolved.advisoryMaxInputBytes).toBe(65_536)
    expect(resolved.advisoryMaxOutputTokens).toBe(512)
  })

  it('resolves relative roots against the working directory and keeps absolute ones', () => {
    const resolved = resolveConfig({ ledgerRoot: 'x/y', reportRoot: '/tmp/rr', workspaceRoot: 'ws' })
    expect(resolved.ledgerRoot).toBe(path.resolve('x/y'))
    expect(resolved.reportRoot).toBe(path.resolve('/tmp/rr'))
    expect(resolved.workspaceRoot).toBe(path.resolve('ws'))
  })

  it('fails loud on invalid bounds', () => {
    expect(() => resolveConfig({ maxEvidenceBytes: 0 })).toThrow(/maxEvidenceBytes/u)
    expect(() => resolveConfig({ maxEvidencePerReport: -1 })).toThrow(/maxEvidencePerReport/u)
    expect(() => resolveConfig({ fetchTimeoutMs: 1.5 })).toThrow(/fetchTimeoutMs/u)
    expect(() => resolveConfig({ ledgerRoot: '  ' })).toThrow(/ledgerRoot/u)
    expect(() => resolveConfig({ reportRoot: '' })).toThrow(/reportRoot/u)
    expect(() => resolveConfig({ workspaceRoot: '  ' })).toThrow(/workspaceRoot/u)
    expect(() => resolveConfig({ includeEvidence: 'all' as never })).toThrow(/includeEvidence/u)
    expect(() => resolveConfig({ maxBundleBytes: 0 })).toThrow(/maxBundleBytes/u)
    expect(() => resolveConfig({ maxSourceFileBytes: -1 })).toThrow(/maxSourceFileBytes/u)
    expect(() => resolveConfig({ advisoryTimeoutMs: 0 })).toThrow(/advisoryTimeoutMs/u)
    expect(() => resolveConfig({ advisoryMaxInputBytes: 0 })).toThrow(/advisoryMaxInputBytes/u)
    expect(() => resolveConfig({ advisoryMaxOutputTokens: 0 })).toThrow(/advisoryMaxOutputTokens/u)
  })
})
