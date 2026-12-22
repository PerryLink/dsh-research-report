/**
 * Version single-source test: the source constant, package manifest, and
 * README current-version lines must agree (the repository gate checks README
 * and source as well; this test keeps the invariant visible in vitest).
 * @module dsh-research-report/test/version.spec
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VERSION } from '../src/version.ts'

const root = path.resolve(import.meta.dirname, '..')

describe('version stamps', () => {
  it('keeps src/version.ts equal to package.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string }
    expect(VERSION).toBe(pkg.version)
  })

  it('keeps the published README current-version lines equal to package.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string }
    const CURRENT_VERSION_LINE = /(?:当前版本|Current version|Versión actual|Versão atual|वर्तमान संस्करण)[^\d`]{0,24}`?\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/iu
    for (const file of ['README.md', 'README-en.md', 'README-es.md', 'README-pt.md', 'README-hi.md']) {
      const text = readFileSync(path.join(root, file), 'utf8')
      const match = text.match(CURRENT_VERSION_LINE)
      if (match) expect(match[1], file).toBe(pkg.version)
    }
  })
})
