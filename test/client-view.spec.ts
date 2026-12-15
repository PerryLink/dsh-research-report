/**
 * Browser-half contract test: the plain client script registers the keyed
 * research_report tool view and its locale dictionaries, and the rendered card
 * reads the durable sealed meta projection (paths, seal, counts).
 * @module dsh-research-report/test/client-view.spec
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import * as vm from 'node:vm'

describe('client.js', () => {
  it('loads the browser module, registers the keyed slot, and renders sealed meta', async () => {
    const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')
    let definition: { id: string; factory(require: (name: string) => unknown): unknown } | undefined
    const fakeReact = {
      createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
        return { type, props: props ?? {}, children }
      },
    }
    vm.runInNewContext(code, {
      window: {
        __ModuleLoader__: {
          load(value: { id: string; factory(require: (name: string) => unknown): unknown }) {
            definition = value
          },
        },
      },
    })
    expect(definition?.id).toBe('dsh-research-report')
    const plugin = definition!.factory(name => {
      if (name === 'react') return fakeReact
      throw new Error(`unexpected require: ${name}`)
    }) as {
      inject: string[]
      apply(ctx: unknown): void
    }
    expect(plugin.inject).toEqual(['slots', 'locale'])

    const registered: Array<{ name: string; key?: string; locale?: string; component: (props: unknown) => unknown }> = []
    const dictionaries: Array<{ ns: string; values: Record<string, unknown> }> = []
    plugin.apply({
      locale: {
        register(ns: string, values: Record<string, unknown>) {
          dictionaries.push({ ns, values })
          return () => undefined
        },
      },
      slots: {
        inject(_name: string, callback: () => unknown) { callback() },
        register(descriptor: { name: string; key?: string; locale?: string }, component: (props: unknown) => unknown) {
          registered.push({ ...descriptor, component })
          return () => undefined
        },
      },
      effect(callback: () => unknown) { callback() },
    })

    expect(dictionaries[0]?.values.en).toBeTruthy()
    expect(dictionaries[0]?.values.zh).toBeTruthy()
    expect(registered).toHaveLength(1)
    expect(registered[0]?.name).toBe('tool.call.toolview')
    expect(registered[0]?.key).toBe('research_report')
    expect(registered[0]?.locale).toBe('dshResearchReport')

    const opened: string[] = []
    const tree = registered[0]!.component({
      phase: 'result',
      block: {
        isError: false,
        content: [{ type: 'text', text: 'report sealed' }],
        meta: {
          kind: 'sealed',
          reportFile: path.resolve('/w/report/report.md'),
          manifestFile: path.resolve('/w/report/manifest.json'),
          sealHash: 'a'.repeat(64),
          counts: { verified: 1, unverified: 0, contradicted: 2, insufficient: 0, disproven: 0 },
        },
      },
      openFile: (file: string) => opened.push(file),
      t: (key: string) => key,
    })
    const text = JSON.stringify(tree)
    const reportPath = path.resolve('/w/report/report.md')
    expect(text).toContain('research_report')
    expect(text).toContain('a'.repeat(12))
    // JSON.stringify escapes Windows backslashes; compare the encoded value so
    // the assertion is platform-independent.
    expect(text).toContain(JSON.stringify(reportPath).slice(1, -1))
    expect(text).toContain('2 contradicted')
  })
})
