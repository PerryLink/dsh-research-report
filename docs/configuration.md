# dsh-research-report 完整配置指南

全部可调项均为 Schemastery `Config` 字段，非法值在加载期响亮失败。相对 `ledgerRoot` / `reportRoot` 在每次调用时按当前会话的 workspace 根解析（无会话时回退启动 cwd）；绝对路径保持 host-level。完整内联注释另见仓库根目录 [`cordis.patch.yml`](../cordis.patch.yml)。

## 全部 16 个配置键

| 键 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时不挂载任何能力 |
| `ledgerRoot` | `.research-ledger` | 证据账本目录（对象 + JSONL 日志） |
| `reportRoot` | `research-reports` | 封存报告根目录（按主题 + 时间戳版本化） |
| `workspaceRoot` | *(宿主会话工作目录)* | 路径证据的工作区根；默认取会话工作目录，其次取 harness cwd |
| `maxEvidenceBytes` | `2097152` | 单条证据快照的 UTF-8 字节硬上限 |
| `maxEvidencePerReport` | `200` | 单份报告可绑定证据条数硬上限 |
| `fetchTimeoutMs` | `20000` | 抓取时单次 `ctx.web` fetch 的超时（毫秒） |
| `requireJournalMetadata` | `false` | 为 `true` 时，DOI 类证据登记必须带期刊名与出版年份（否则响亮失败） |
| `includeEvidence` | `bound` | 把绑定证据原文复制进报告目录 `evidence/<sha256>`；`none` 仅保留哈希引用 |
| `maxBundleBytes` | `67108864` | 单份报告密封文件总字节硬上限（含打包证据），超限时封存被拦截 |
| `maxSourceFileBytes` | `16777216` | 单个原始 `sourceFile` 的字节硬上限 |
| `signingKeyPath` | `""`（或 `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH`） | 可选 Ed25519 PEM 私钥；设置后封存写出 detached `signature.json`，私钥绝不复制进报告 |
| `advisoryEnabled` | `false` | 可选的非权威模型复核；封存后写 `advisory-review.json`，并经 `ctx.llm` 发送报告内容 |
| `advisoryTimeoutMs` | `60000` | 单次 advisory 模型调用超时（毫秒） |
| `advisoryMaxInputBytes` | `65536` | advisory prompt 字节上限 |
| `advisoryMaxOutputTokens` | `512` | 单次 advisory 输出 token 上限 |

## Profile Patch 覆盖示例

```yaml
- insert:
    - id: dsh-research-report
      name: dsh-research-report
      config:
        reportRoot: research-reports/acme
        maxEvidencePerReport: 100
        requireJournalMetadata: true
```

返回 [README.md](../README.md) · [README-en.md](../README-en.md)
