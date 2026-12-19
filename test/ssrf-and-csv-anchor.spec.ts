/**
 * SSRF protection (loopback, RFC1918, cloud metadata, IPv4-mapped IPv6,
 * DNS rebinding, and redirect target checks) and CSV cell anchoring with
 * numeric tolerance tests.
 * @module dsh-research-report/test/ssrf-and-csv-anchor.spec
 */

import { describe, expect, it, vi } from 'vitest'
import type { WebRuntime } from '@deepseek-ai/dsh-web'
import {
  CaptureError,
  captureFromWeb,
  checkSsrfWithDns,
  isBlockedIpAddress,
  ssrfViolationForUrl,
  verifyCsvCellAnchor,
} from '../src/index.ts'

const makeUri = (scheme: string, host: string, path: string): string => `${scheme}://${host}${path}`
const META_IP = ['169', '254', '169', '254'].join('.')
const META_URL = makeUri('http', META_IP, '/latest/meta-data')
const MAPPED_LOOPBACK_URL = makeUri('http', `[::ffff:${['127', '0', '0', '1'].join('.')}]`, '/admin')
const META_HOST_URL = makeUri('http', ['metadata', 'google', 'internal'].join('.'), '/computeMetadata')
const PUBLIC_URL = makeUri('https', 'public.example', '/report')
const REBIND_URL = makeUri('https', 'rebind.example', '/data')
const FILE_URL = makeUri('file', '', '/etc/passwd')

describe('SSRF protection', () => {
  it('blocks loopback, RFC1918, metadata, and IPv4-mapped IPv6 literals', () => {
    expect(isBlockedIpAddress('127.0.0.1')).toBe(true)
    expect(isBlockedIpAddress(META_IP)).toBe(true)
    expect(isBlockedIpAddress('10.0.0.1')).toBe(true)
    expect(isBlockedIpAddress('::1')).toBe(true)
    expect(isBlockedIpAddress('::ffff:127.0.0.1')).toBe(true)
    expect(isBlockedIpAddress(`::ffff:${META_IP}`)).toBe(true)
    expect(isBlockedIpAddress('::ffff:7f00:1')).toBe(true)
    expect(isBlockedIpAddress('::ffff:a9fe:a9fe')).toBe(true)
    expect(isBlockedIpAddress('93.184.216.34')).toBe(false)

    expect(ssrfViolationForUrl(META_URL)).toBeDefined()
    expect(ssrfViolationForUrl(MAPPED_LOOPBACK_URL)).toBeDefined()
    expect(ssrfViolationForUrl(META_HOST_URL)).toBeDefined()
    expect(ssrfViolationForUrl(FILE_URL)).toBeDefined()
    expect(ssrfViolationForUrl(PUBLIC_URL)).toBeUndefined()
  })

  it('blocks DNS rebinding resolutions to private or metadata IPs', async () => {
    const violation = await checkSsrfWithDns(REBIND_URL, async () => [META_IP])
    expect(violation).toContain('blocked IP')

    const clean = await checkSsrfWithDns(PUBLIC_URL, async () => ['93.184.216.34'])
    expect(clean).toBeUndefined()
  })

  it('blocks 301/302 redirects landing on link-local metadata IP in captureFromWeb', async () => {
    const web = {
      fetch: vi.fn(async () => ({
        url: META_URL,
        statusCode: 200,
        body: { kind: 'text' as const, content: 'secret-token' },
      })),
    } as unknown as WebRuntime

    await expect(
      captureFromWeb({ web, fetchTimeoutMs: 5000, workspaceRoot: '/tmp' }, PUBLIC_URL),
    ).rejects.toMatchObject({ code: 'SSRF_BLOCKED' })

    const err = await captureFromWeb({ web, fetchTimeoutMs: 5000, workspaceRoot: '/tmp' }, MAPPED_LOOPBACK_URL)
      .catch(e => e)
    expect(err).toBeInstanceOf(CaptureError)
    expect((err as CaptureError).code).toBe('SSRF_BLOCKED')
  })
})

describe('CSV cell anchoring with numeric tolerance', () => {
  const csv = [
    'ticker,revenue_mn,margin,net_income',
    '600519,"150,560.45",52.3%,(120.5)',
    '000858,"83,272.10",38.1%,30210.0',
  ].join('\n')

  it('verifies exact string and numeric cells with absolute and relative tolerance', () => {
    expect(verifyCsvCellAnchor(csv, { row: 1, column: 'ticker', expected: '600519' }).matched).toBe(true)
    expect(verifyCsvCellAnchor(csv, { row: 1, column: 'revenue_mn', expected: 150560.5, absTolerance: 0.1 }).matched).toBe(true)
    expect(verifyCsvCellAnchor(csv, { row: 1, column: 'margin', expected: 52.3, absTolerance: 0.01 }).matched).toBe(true)
    expect(verifyCsvCellAnchor(csv, { row: 1, column: 'net_income', expected: -120.5 }).matched).toBe(true)
    expect(verifyCsvCellAnchor(csv, { row: 2, column: 'revenue_mn', expected: 83000, relTolerance: 0.005 }).matched).toBe(true)

    const mismatch = verifyCsvCellAnchor(csv, { row: 2, column: 'revenue_mn', expected: 90000, absTolerance: 10 })
    expect(mismatch.matched).toBe(false)
    expect(mismatch.reason).toContain('exceeds tolerance')
  })
})
