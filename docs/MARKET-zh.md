# 研究报告（dsh-research-report）

> **交出一份报告，每条结论都能被任何人在自己机器上离线复核——密封文件改过任何一个字节，封印哈希就会对不上。**

![dsh-research-report 真实工具结果卡片](assets/dsh-research-report-tool-card-2026-12-13.png)

## 解决什么问题

AI 生成的研究报告往往难以追溯数字与引文出处。`dsh-research-report` 将每条结论（claim）绑定到内容寻址的不可变证据快照，按字节核对数字与引文，并输出带 `manifest.json` SHA-256 封印的自包含版本化报告目录，任何审稿人都可用独立 CLI `dsh-research-verify` 离线复核。

## 核心能力

- **内容寻址证据账本**：快照按 `<ledgerRoot>/objects/<sha256>` 存储并配 JSONL 日志，每次读取重算哈希，篡改或缺失即判 `contradicted`。
- **字节级五态核查**：输出 `verified` / `unverified` / `insufficient` / `disproven` / `contradicted`，正文显式标出 `[未核实]` / `[证据不足]` / `[与证据矛盾]` / `[已证伪]`。
- **诚实来源溯源**：经 `ctx.web` 或 workspace 文件读取记 `originVerified`；内联文本记 `originUnverified`。
- **交付前重审计与可选签名**：封存前重跑核查拦截漂移；支持 Ed25519 detached `signature.json`、会话锚定（`ctx.sessionQuery`）、零网络 DOI 校验与可选非权威 `advisory-review.json`。

## 架构与工作流

![dsh-research-report 架构图](assets/dsh-research-report-flow-v5-light.svg)

- **工具与命令**：`evidence_add`、`research_report`、`research_trail`、`ledger_query`、`/research-report`、`ctx.researchReport` 服务及独立 `dsh-research-verify` CLI。
- **快速安装**：`dsh plugin --profile web add dsh-research-report`
- **装完先试一句**：用 `evidence_add` 登记本地证据文件并调用 `research_report` 生成带 `manifest.json` SHA-256 封印的可核查报告，再用 `dsh-research-verify` 离线复核。

## 安全边界与权限

- 确定性字节核查与封存前重审计均为纯本地计算，默认零额外模型调用、零遥测。
- 声明权限：`fs:workspace-write`、`network:ctx-web-only`、`network:ctx-llm`、`session:read`、`session:write`、`native-code:none`；协议：`Apache-2.0`。
