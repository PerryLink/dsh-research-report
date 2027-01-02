# dsh-research-report

[![npm version](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI status](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)

**交出一份报告，每条结论都能被任何人在自己机器上离线复核——报告清单列出的密封文件里，任何一个字节被改，密封哈希就会对不上。**

面向 DeepSeek Harness 的可核查研究报告引擎：每条 claim 绑定内容寻址的不可变证据快照，数字与引文按字节核对，最终封存为自包含的版本化报告目录，封印即 `manifest.json` 的 SHA-256。

<!-- automd:compat -->
> 兼容性：DSH `>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · 协议 `Apache-2.0` · 最近核验 `dsh-v0.4.0-rc.1`（2026-12-24）
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**28,227**（2026-08-19 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-research-report)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![dsh-research-report 真实工具结果卡片：DeepSeek Harness Web UI 中 research_report 工具调用展开后的输入参数与真实密封报告结果](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

*真实截图（2026-12-13，DSH `dsh-v0.3.0-rc.1` Web UI）：基于仓内 `fixtures/market-size.md` 运行 `research_report` 的真实渲染——返回 `report sealed` 与 `manifest.json` SHA-256 封印、1 条 claim `verified` 并绑定 1 份不可变证据快照。*

*社区插件，与 DeepSeek 官方无关。唯一仓库：<https://github.com/PerryLink/dsh-research-report>（[Gitee 镜像](https://gitee.com/perrylink/dsh-research-report)）。*


### 装完后第一句试试

> 用 `evidence_add` 登记本地证据文件并调用 `research_report` 生成带 `manifest.json` SHA-256 封印的可核查报告，再用 `dsh-research-verify` 离线复核。

## 它是什么

给模型一个主题和一组来源，`dsh-research-report` 把每条结论（claim）绑定到不可变的证据快照、逐字节核对数字与引文，再把结果封存成一份可独立复核的版本化报告。默认情况下，报告目录包含 `report.md`、`manifest.json`、审计日志以及绑定证据原文 `evidence/<sha256>`；拿到目录的人可用独立 CLI `dsh-research-verify` 离线重算并逐 claim 复核。检索与长任务复用官方 `ctx.web` 与 `ctx.jobs` 底座。

![dsh-research-report 结构图：内容寻址证据账本、逐 claim 五态判定梳、封存报告目录 manifest.json SHA-256 封印与离线 dsh-research-verify 复核](docs/assets/dsh-research-report-flow-v5-light.svg)

*结构：左栏内容寻址证据账本（SHA-256 快照 + 四本 JSONL 日志）→ 中栏逐 claim 五态判定梳 → 右栏版本化封存报告目录，底部 `dsh-research-verify` 独立离线复核。*

## 三步上手

1. **安装**（推荐 npm 渠道，重启生效）：

   ```sh
   # npm 渠道（推荐）
   dsh plugin --profile web add dsh-research-report
   # git 渠道（最新 main）
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   ```

2. **最小配置**（默认即可用；相对路径按当前会话 workspace 根解析）：

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **验证与卸载**：

   ```sh
   # macOS / Linux
   dsh --profile web --dump-config | grep dsh-research-report
   # Windows PowerShell
   dsh --profile web --dump-config | Select-String dsh-research-report
   # 离线复核已封存报告：
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # 卸载：dsh plugin --profile web remove dsh-research-report
   ```

### 运行时开销与权限速览

| 维度 | 说明 |
|---|---|
| 挂载组件 | 4 个工具（`evidence_add`、`research_report`、`ledger_query`、`research_trail`）、`ctx.researchReport` 服务、`dsh-research-verify` 离线 CLI 与 Web 工具卡片 |
| 声明权限 | `fs:workspace-write`、`network:ctx-web-only`、`network:ctx-llm`、`session:read`、`session:write`、`native-code:none`；零原生二进制 |
| 外联与遥测 | 仅经宿主 `ctx.web` 抓取公开来源；可选 advisory 复核（默认关）经 `ctx.llm`；DOI 与封存复核零网络；零遥测，详见 [PRIVACY.md](PRIVACY.md) |
| 性能与成本 | 字节级核查、证伪账本与封存前重审计均为纯本地确定性计算，默认零额外模型调用 |

### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **内容寻址证据账本**：快照按 `<ledgerRoot>/objects/<sha256>` 存储并配 JSONL 日志，每次读取重算哈希，篡改或缺失即判 `contradicted`。
- **诚实的来源溯源标记**：经 `ctx.web` 或 workspace 文件读取的证据记 `originVerified`；内联提供的 `content` 记 `originUnverified` 并写进 verdict、附录与 machine check。
- **字节级五态核查**：逐条在绑定快照中字面定位数字与引文，输出 `verified` / `unverified` / `insufficient` / `disproven` / `contradicted`，并在正文显式标出 `[未核实]` / `[证据不足]` / `[与证据矛盾]` / `[已证伪]`。
- **交付前重审计与负知识**：封存前离线重跑每条 claim 核查，漂移或篡改直接拦截封存；被证伪 claim 记入 `disconfirmation.jsonl` 与 `disproofs.jsonl`，证据未变时复报强制置回 `disproven`。
- **自包含封存包与可选签名**：`<reportRoot>/<slug>/<YYYYMMDD-HHmmss>/` 含 `report.md`、`manifest.json`、审计日志及默认 `evidence/<sha256>`；支持 Ed25519 detached `signature.json`、结构化 claim 标注、`sourceFile` blob CAS、会话锚定（`ctx.sessionQuery`）、零网络 DOI 语法校验与可选非权威 `advisory-review.json`。

### 工具与 CLI

| 界面 | 类型 | 说明 |
|---|---|---|
| `evidence_add` | 工具 | 登记 URL、workspace 文件、内联文本、`sessionRef` 或 `sourceFile` 证据 |
| `research_report` | 工具 | 校验、核查并封存版本化报告，支持 `gather: true` 与 `background: true` |
| `research_trail` | 工具 | 只读输出 claim → 证据 → 结论审稿轨迹与悬空引用 |
| `ledger_query` | 工具 | 只读查询绑定关系与核查结论，读取时重算证据哈希 |
| `/research-report` | 命令 | `list\|latest\|verify\|trail`（需 `ctx.commands`） |
| `ctx.researchReport` | 服务 | 面向兄弟插件的冻结 `assemble` 契约与 `apiVersion: 2` 增量表面 |
| `dsh-research-verify` | 独立 CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

### 示例

成功封存（`research_report` 真实输出）：

```sh
research_report({
  topic: "示例行业概览",
  sections: [{ heading: "市场规模", paragraphs: [{ text: "2025 年全球示例行业市场规模为 1,280 亿元。", claimIds: ["c1"] }] }],
  claims: [{ id: "c1", text: "市场规模为 1,280 亿元", evidenceIds: ["ev-5dc0a84d0e48"] }],
  evidenceRefs: ["ev-5dc0a84d0e48", "ev-c6cf024e0916", "ev-61f8f4533cb7"]
})
```

```text
report sealed: /tmp/rr-test-4U2mlF/reports/示例行业概览/20261019-124904
seal (sha256 of manifest.json): 5c85c97597096ced281ca191d7abaaf7434f18b397d35ac81c31aa364a3b12f9
claims: 1 verified / 0 unverified / 0 contradicted / 0 insufficient / 0 disproven (of 1); evidence bound: 3
```

边界分支（`evidenceIds: []` 时如实标记未核实，绝不静默通过）：

```text
kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; report.md marker=Growth was 42%. [未核实]
```

## 配置

全部可调项为 Schemastery `Config` 字段，非法值在加载期响亮失败；相对 `ledgerRoot` / `reportRoot` 在每次调用时按当前会话 workspace 根解析。

最常用键：

| 键 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时不挂载任何能力 |
| `ledgerRoot` | `.research-ledger` | 证据账本目录（对象 + JSONL 日志） |
| `reportRoot` | `research-reports` | 封存报告根目录（按主题 + 时间戳版本化） |
| `workspaceRoot` | *(宿主会话工作目录)* | 路径证据的工作区根 |
| `maxEvidenceBytes` | `2097152` | 单条证据快照的 UTF-8 字节硬上限 |
| `maxEvidencePerReport` | `200` | 单份报告可绑定证据条数硬上限 |
| `includeEvidence` | `bound` | 将绑定证据原文复制进 `evidence/<sha256>`；`none` 仅保留哈希引用 |

完整的 **16 个配置键**（含 `signingKeyPath` 与 `advisory*`）及 profile patch 覆盖示例见 [docs/configuration.md](docs/configuration.md)。

## FAQ

### 账本和报告写在哪？删改对象会怎样？

落在 `ledgerRoot`（默认 `.research-ledger`）与 `reportRoot`（默认 `research-reports`），相对路径按会话 workspace 隔离。删除或改写快照后，下次读取重算哈希即失败，绑定 claim 判 `contradicted`，`ledger_query` 明确报告 `integrity: missing`/`tampered`。

### 没有配置 fetch provider 时会静默降级吗？

不会。缺少可用 fetch provider 时 URL 抓取响亮失败（`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`）；基于搜索的 `gather` 会把未捕获来源写入缺口清单。需要内网隔离时请使用网络隔离或 `tools/pre-execute` 策略覆盖 `evidence_add` / `research_report`。

### 和 `dsh-data-quality` 会冲突吗？

不冲突。`ctx.dataQuality` 在调用时经 `ctx.get` 判空使用，存在时通过冻结的 `verifyCitations` 契约交叉核对 CSV/JSON 数据集引文，不存在时如实跳过。

### 性能开销多大？

确定性核查与封存前重审计均为纯本地字节操作，零网络、零模型调用；抓取受 `fetchTimeoutMs` 约束，长任务可走 `background: true`。可选 advisory 复核默认关闭。

### 为什么转述结论被判 `unverified`？

内置核查专注可审计的字节级数字与引文字面定位，不做模糊语义等价推断；无核查字面量的转述结论会诚实判为 `unverified`。

## 安全边界

- **构造级防篡改**：每次快照读取均对照索引重算 SHA-256，不匹配即判 `contradicted`。
- **来源真实性边界**：内容寻址证明字节未变，来源真实性由 `originVerified` / `originUnverified` 明确区分。
- **workspace 限制**：本地文件读取双侧 `path.resolve` 校验，拒绝越界。
- **配置响亮失败**：非法边界在挂载期报错，未知证据 id 或冲突在组装期拒绝。
- **无隐藏凭据与网络**：URL 抓取走 `ctx.web`，advisory 仅在显式开启时走 `ctx.llm`，签名私钥绝不复制进报告目录。
- **注册可逆**：所有贡献经 `ctx.effect()` / `register()` 注册，支持干净卸载。

## 权限与数据

- **声明权限**：`fs:workspace-write`、`network:ctx-web-only`、`network:ctx-llm`、`session:read`、`session:write`、`native-code:none`。
- **权威存储**：在 DSH `0.4.0-rc.1` 中外部插件会话事件不落盘，账本 JSONL 日志始终是唯一权威的持久事实源。
- **遥测**：无。不收集统计信息，也不向 PerryLink 发送任何数据，详见 [PRIVACY.md](PRIVACY.md)。

## 已知限制

- **字节级而非语义级**：无核查字面量的转述 claim 判 `unverified`；标签对应不同数值时判 `disproven`。
- **来源真实性不可离线升级**：相同内容二次登记复用旧记录，不会把 `originUnverified` 自动升级为 `originVerified`。
- **自签封印与外部信任锚**：`sealHash` 是 `manifest.json` 的 SHA-256；需要第三方可验证时请通过独立通道提供 `--seal` 或 Ed25519 `--public-key`。
- **封存后产物与零 claim 报告**：`verifier-note.md`、`signature.json`、`advisory-review.json` 位于 manifest 之外；0-claim 报告返回 `claimsChecked: 0`，请勿视为正向核查保证。
- **本地执行宿主与默认 HTTP provider**：不支持远端 exec-host；默认 `web-fetch-http` 不限制私有地址，内网隔离需部署侧策略控制。
- **原始 `sourceFile` blob 留在账本**：默认不复制进报告目录，核验原始 blob 需提供 `--ledger`；不内置 PDF/Office/图片抽取器。

## 与其他 DSH 插件的互操作性

- **唯一服务键**：仅提供 `ctx.researchReport`，无第二服务键。
- **零 waterfall 监听器**：不注册 `ctx.on()` 监听器，不干扰任何事件链。
- **无 HTTP 路由**：可选 `client.js` 仅注册 `research_report` 的 keyed `tool.call.toolview` 结果卡。
- **按需协同与冻结契约**：`ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` 均在调用点判空；`assemble` 与 `CitationCheck*` 由 `scripts/verify-frozen-contract.mjs` 守住兼容。

## 兼容性

| 维度 | 状态 |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（最近核验 `dsh-v0.4.0-rc.1`，2026-12-24；已适配 `0.4.1-alpha.1` PTC 默认模式） |
| Node | `^24.22.3 \|\| >=26.13.1`（ESM） |
| 平台 | 全平台（宿主工具 + 可选浏览器结果卡 + 独立 `dsh-research-verify` CLI） |
| 模型 | 确定性核查无需模型；可选 advisory 复核使用捕获的会话模型路由 |

版本注记：npm 历史上跳过 `0.4.8`–`0.4.12`，当前发布线为 `0.5.9`。

## 开发与生态

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile && pnpm pack
```

- 镜像与分发：[Gitee 镜像](https://gitee.com/perrylink/dsh-research-report) · [dshfind 插件页](https://dshfind.com/plugins/PerryLink/dsh-research-report) · [DSH Market](https://dsh.market/) · `dsh1024`（[deepseek1024.com](https://deepseek1024.com)）
- 质量与文档：[OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) · [dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) · [生态实测知识库](https://perrylink.github.io/dsh-plugin-guide/)

## 家族与致谢

本项目是 [PerryLink](https://github.com/PerryLink) 维护的 DeepSeek Harness 插件家族成员，完整列表见 [docs/family.md](docs/family.md)。由 [@PerryLink](https://github.com/PerryLink) 设计与维护，欢迎 star、issue 与 pull request。

基于 [Apache License 2.0](LICENSE) 开源。
