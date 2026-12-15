// dsh-research-report browser half.
// Plain browser script: no import/export. Loaded by DSH client-modules through
// package.json#dsh.client and exports["./client"].
window.__ModuleLoader__.load({
  id: 'dsh-research-report',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dshResearchReport'

    const en = {
      title: 'Research report',
      preparing: 'preparing',
      running: 'running',
      failed: 'failed',
      unsealed: 'not sealed',
      output: 'Tool output',
      seal: 'seal',
      verified: 'verified',
      unverified: 'unverified',
      contradicted: 'contradicted',
      insufficient: 'insufficient',
      disproven: 'disproven',
      openReport: 'Open report',
      openManifest: 'Open manifest',
    }
    const zh = {
      title: '研究报告',
      preparing: '准备中',
      running: '运行中',
      failed: '失败',
      unsealed: '未封存',
      output: '工具输出',
      seal: '封印',
      verified: '已验证',
      unverified: '未验证',
      contradicted: '与证据矛盾',
      insufficient: '证据不足',
      disproven: '已证伪',
      openReport: '打开报告',
      openManifest: '打开清单',
    }

    const COUNT_KEYS = ['verified', 'unverified', 'contradicted', 'insufficient', 'disproven']

    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    }

    function readCounts(value) {
      if (!isRecord(value)) return null
      const counts = {}
      for (const key of COUNT_KEYS) {
        const n = value[key]
        if (!Number.isInteger(n) || n < 0) return null
        counts[key] = n
      }
      return counts
    }

    function readSealedMeta(block) {
      if (!isRecord(block) || block.isError === true) return null
      const meta = block.meta
      if (!isRecord(meta)) return null
      if (typeof meta.reportFile !== 'string' || typeof meta.manifestFile !== 'string') return null
      return {
        reportFile: meta.reportFile,
        manifestFile: meta.manifestFile,
        sealHash: typeof meta.sealHash === 'string' && meta.sealHash !== '' ? meta.sealHash : null,
        counts: readCounts(meta.counts),
      }
    }

    function outputText(block) {
      if (!Array.isArray(block.content)) return ''
      return block.content
        .map(part => part.type === 'text' ? part.text : JSON.stringify(part))
        .join('\n')
    }

    function InFlight(props) {
      const { phase, t } = props
      return h('div', { 'data-tool': 'research_report', 'data-state': phase },
        h('span', null, t('title')),
        h('span', { 'aria-hidden': true }, ' · '),
        h('span', null, t(phase === 'preparing' ? 'preparing' : 'running')))
    }

    function PathButton(props) {
      const { path, label, openFile } = props
      return h('button', {
        type: 'button',
        title: path,
        onClick: () => { if (typeof openFile === 'function') openFile(path) },
        style: {
          border: 0, padding: 0, background: 'transparent', color: 'inherit',
          font: 'inherit', textAlign: 'left', textDecoration: 'underline',
          cursor: 'pointer', overflowWrap: 'anywhere',
        },
      }, `${label}: ${path}`)
    }

    function ResearchReportRow(props) {
      const { phase, block, openFile, t: rawTranslate } = props
      const t = typeof rawTranslate === 'function' ? rawTranslate : key => key

      // The keyed slot is dispatched in every phase; returning null here would
      // blank the row instead of falling back to the generic card.
      if (phase !== 'result') return h(InFlight, { phase, t })

      const meta = readSealedMeta(block)
      if (meta === null) {
        const text = outputText(block)
        return h('div', { 'data-tool': 'research_report', 'data-state': block.isError ? 'error' : 'ok' },
          h('div', null, `${t('title')} · ${block.isError ? t('failed') : t('unsealed')}`),
          text === '' ? null : h('details', null,
            h('summary', null, t('output')),
            h('pre', { style: { whiteSpace: 'pre-wrap', margin: 0 } }, text)))
      }

      const counts = meta.counts
      const countText = counts === null
        ? ''
        : COUNT_KEYS.map(key => `${counts[key]} ${t(key)}`).join(' · ')

      return h('div', {
        'data-tool': 'research_report',
        'data-state': 'ok',
        style: { display: 'flex', flexDirection: 'column', gap: 4 },
      },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'baseline' } },
          h('span', null, t('title')),
          countText !== '' && h('span', { 'aria-hidden': true }, '·'),
          countText !== '' && h('span', null, countText),
          meta.sealHash !== null
            && h('span', { title: meta.sealHash }, `${t('seal')} ${meta.sealHash.slice(0, 12)}`)),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          h(PathButton, { path: meta.reportFile, label: t('openReport'), openFile }),
          h(PathButton, { path: meta.manifestFile, label: t('openManifest'), openFile })))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { en, zh }),
          'dsh-research-report: dictionaries',
        )
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview',
          key: 'research_report',
          locale: NS,
        }, ResearchReportRow))
      },
    }
  },
})
