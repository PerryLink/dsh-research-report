# dsh-research-report

**交出一份報告，每條結論都能被任何人在自己機器上離線覆核——報告清單列出的密封檔案裡，任何一個位元組被改，密封雜湊就會對不上。**

面向 DeepSeek Harness 的可核查研究報告引擎：每條 claim 綁定內容尋址的不可變證據快照，數字與引文按位元組核對，最終封存為自包含的版本化報告目錄，封印即 `manifest.json` 的 SHA-256。

> 相容性：DSH `>=0.4.0-rc.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式）· Node `^24.22.3 || >=26.13.1` · 授權 `Apache-2.0`

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![dsh-research-report 工具結果卡片](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

### 裝完後第一句試試

> 用 `evidence_add` 登記本機證據檔案並呼叫 `research_report` 產生帶 `manifest.json` SHA-256 封印的可核查報告，再用 `dsh-research-verify` 離線覆核。

## 它是什麼

給模型一個主題與一組來源，`dsh-research-report` 將每條結論（claim）綁定到不可變的證據快照、逐位元組核對數字與引文，再把結果封存成可獨立覆核的版本化報告目錄。預設包含 `report.md`、`manifest.json`、稽核日誌及綁定證據原文 `evidence/<sha256>`，任何人可用獨立 CLI `dsh-research-verify` 離線重算與覆核。檢索與長任務複用宿主 `ctx.web` 與 `ctx.jobs`。

![dsh-research-report 架構圖](docs/assets/dsh-research-report-flow-v5-light.svg)

## 三步上手

1. **安裝**（建議 npm 管道，重啟設定檔生效）：

   ```sh
   dsh plugin --profile web add dsh-research-report
   ```

2. **最小設定**（開箱即用；相對路徑依目前工作階段 workspace 根解析）：

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **驗證與移除**：

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # 移除：dsh plugin --profile web remove dsh-research-report
   ```

## 核心能力

- **內容尋址證據帳本**：快照存入 `<ledgerRoot>/objects/<sha256>` 並配 JSONL 日誌，每次讀取重算雜湊，篡改或缺失即判 `contradicted`。
- **誠實的來源溯源標記**：經 `ctx.web` 或 workspace 檔案讀取記 `originVerified`；內聯 `content` 記 `originUnverified`。
- **位元組級五態核查**：逐條字面定位數字與引文，輸出 `verified` / `unverified` / `insufficient` / `disproven` / `contradicted`。
- **交付前重稽核與負知識**：封存前離線重跑核查，漂移或篡改即攔截；已證偽 claim 寫入 `disconfirmation.jsonl` 與 `disproofs.jsonl`。
- **自包含封存包與可選簽章**：支援 Ed25519 detached `signature.json`、結構化 claim 標註、`sourceFile` blob CAS、工作階段錨定（`ctx.sessionQuery`）、零網路 DOI 語法校驗與可選非權威 `advisory-review.json`。

### 工具與 CLI

| 介面 | 類型 | 說明 |
|---|---|---|
| `evidence_add` | 工具 | 登記 URL、workspace 檔案、內聯文字、`sessionRef` 或 `sourceFile` 證據 |
| `research_report` | 工具 | 校驗、核查並封存版本化報告，支援 `gather: true` 與 `background: true` |
| `research_trail` | 工具 | 唯讀輸出 claim → 證據 → 結論審稿軌跡與懸空參照 |
| `ledger_query` | 工具 | 唯讀查詢綁定關係與核查結論，讀取時重算證據雜湊 |
| `/research-report` | 命令 | `list\|latest\|verify\|trail`（需 `ctx.commands`） |
| `ctx.researchReport` | 服務 | 面向兄弟外掛的凍結 `assemble` 契約與 `apiVersion: 2` 增量表面 |
| `dsh-research-verify` | 獨立 CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

## 設定

全部可調項為 Schemastery `Config` 欄位，非法值在載入期立即報錯。常用鍵：

| 鍵 | 預設值 | 含義 |
|---|---|---|
| `enabled` | `true` | 總開關；`false` 時不掛載任何能力 |
| `ledgerRoot` | `.research-ledger` | 證據帳本目錄（物件 + JSONL 日誌） |
| `reportRoot` | `research-reports` | 封存報告根目錄（按主題 + 時間戳版本化） |
| `workspaceRoot` | *(宿主工作階段目錄)* | 路徑證據的工作區根 |
| `maxEvidenceBytes` | `2097152` | 單筆證據快照的 UTF-8 位元組硬上限 |
| `maxEvidencePerReport` | `200` | 單份報告可綁定證據筆數硬上限 |
| `includeEvidence` | `bound` | 將綁定證據原文複製進 `evidence/<sha256>`；`none` 僅保留雜湊參照 |

完整 16 個設定鍵請見 [docs/configuration.md](docs/configuration.md)。

## 常見問題

### 帳本與報告寫在哪？刪改物件會怎樣？
落於 `ledgerRoot` 與 `reportRoot`，相對路徑依工作階段 workspace 隔離。刪改快照後下次讀取重算雜湊即失敗，綁定 claim 判 `contradicted`。

### 沒有設定 fetch provider 時會靜默降級嗎？
不會。URL 抓取會明確回報 `WEB_UNAVAILABLE` / `WEB_PROVIDER_UNAVAILABLE`，絕不靜默通過。

### 和 `dsh-data-quality` 會衝突嗎？
不衝突。`ctx.dataQuality` 在呼叫點經 `ctx.get` 判空使用，不存在時平滑略過。

### 為什麼轉述結論被判 `unverified`？
內建核查專注可稽核的位元組級數字與引文字面定位，不做模糊語意猜測。

## 安全邊界

- **構造級防篡改**：每次快照讀取對照索引重算 SHA-256，不符即判 `contradicted`。
- **來源真實性邊界**：以 `originVerified` / `originUnverified` 明確區分擷取與內聯位元組。
- **workspace 隔離**：本機檔案讀取雙側 `path.resolve` 校驗，拒絕越界。
- **無隱藏憑證與可逆註冊**：URL 經 `ctx.web`，advisory 僅顯式開啟時走 `ctx.llm`，簽章私鑰絕不複製進報告目錄；所有註冊透過 `ctx.effect()` 乾淨卸載。

## 權限與資料

- **聲明權限**：`fs:workspace-write`、`network:ctx-web-only`、`network:ctx-llm`、`session:read`、`session:write`、`native-code:none`。
- **權威儲存**：帳本 JSONL 日誌始終是唯一權威持久事實源。
- **遙測**：無，詳見 [PRIVACY.md](PRIVACY.md)。

## 已知限制

- 位元組級而非語意級核查；無核查字面量的轉述判 `unverified`。
- 相同內容二次登記不自動把 `originUnverified` 升級為 `originVerified`。
- 第三方信任需透過獨立管道傳遞 `--seal` 或 Ed25519 `--public-key`。
- 封存後產物（`verifier-note.md`、`signature.json`、`advisory-review.json`）位於 manifest 之外；原始 `sourceFile` blob 留於帳本，核驗需帶 `--ledger`。

## 與其他 DSH 外掛的互通性

- 僅提供單一服務鍵 `ctx.researchReport`，零 `ctx.on()` 監聽器，無 HTTP 路由。
- 可選 `client.js` 僅註冊 `research_report` 的 `tool.call.toolview` 卡片。
- `assemble` 與 `CitationCheck*` 凍結契約由 `scripts/verify-frozen-contract.mjs` 守護。

## 相容性

| 維度 | 狀態 |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式） |
| Node | `^24.22.3 \|\| >=26.13.1`（ESM） |
| 平台 | 全平台（宿主工具 + 可選 Web 卡片 + 獨立 `dsh-research-verify` CLI） |
| 模型 | 確定性核查無需模型；可選 advisory 複核使用工作階段模型路由 |

## 開發與生態

```sh
pnpm install
pnpm run check
```

## 家族與致謝

屬於 PerryLink DeepSeek Harness 外掛家族，完整目錄見 [docs/family.md](docs/family.md)。採用 [Apache License 2.0](LICENSE) 開源，社群外掛，與 DeepSeek 官方無關。
