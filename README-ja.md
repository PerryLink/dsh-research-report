# dsh-research-report

**あらゆる主張を任意のマシンでオフライン再検証できるレポートを生成します — シール済みファイルの 1 バイトでも改変されれば、`manifest.json` の SHA-256 シールは一致しなくなります。**

DeepSeek Harness 向けの検証可能な研究レポートエンジン：各主張をコンテンツアドレス指定の不変証拠スナップショットへ紐付け、数値や引用をバイト単位で照合し、`manifest.json` の SHA-256 で封印された自己完結型バージョン付きレポートディレクトリを出力します。

> 互換性：DSH `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC デフォルトモード対応）· Node `^24.22.3 || >=26.13.1` · ライセンス `Apache-2.0`

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![dsh-research-report ツール結果カード](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

### 最初に試すこと

> `evidence_add` でローカル証拠ファイルを登録し、`research_report` で `manifest.json` SHA-256 シール付きレポートを生成した後、`dsh-research-verify` でオフライン検証してください。

## 概要

トピックとソースを与えると、`dsh-research-report` は各主張を不変の証拠スナップショットへ結び付け、数値と引用をバイト単位で検証してバージョン管理されたレポートディレクトリを封印します。既定では `report.md`、`manifest.json`、監査ログ、紐付け済み証拠 `evidence/<sha256>` を同梱し、単体 CLI `dsh-research-verify` でオフライン監査できます。取得とバックグラウンド実行はホストの `ctx.web` と `ctx.jobs` を再利用します。

![dsh-research-report アーキテクチャ図](docs/assets/dsh-research-report-flow-v5-light.svg)

## クイックスタート

1. **インストール**（npm 推奨、プロファイル再起動で有効化）：

   ```sh
   dsh plugin --profile web add dsh-research-report
   ```

2. **最小設定**（デフォルトで動作；相対パスはアクティブなセッションワークスペース基準）：

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **検証とアンインストール**：

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # アンインストール: dsh plugin --profile web remove dsh-research-report
   ```

## 主な機能

- **コンテンツアドレス指定証拠台帳**：スナップショットを `<ledgerRoot>/objects/<sha256>` と JSONL ログに保存し、読込毎に再ハッシュして改ざんや欠損を `contradicted` と判定します。
- **誠実な由来ラベル**：`ctx.web` またはワークスペースファイル由来は `originVerified`、インライン `content` は `originUnverified` として明示します。
- **バイト単位 5 状態検証**：数値と引用を字面照合し、`verified` / `unverified` / `insufficient` / `disproven` / `contradicted` を出力します。
- **封印前再監査と否定知識**：封印前に全主張を再検証し、ドリフトや改ざんを遮断します。反証済み主張は `disconfirmation.jsonl` と `disproofs.jsonl` に記録されます。
- **自己完結型シールバンドルと任意署名**：Ed25519 分離署名 `signature.json`、構造化主張注釈、`sourceFile` blob CAS、セッションアンカー（`ctx.sessionQuery`）、ゼロ通信 DOI 構文検証、任意の非権威的 `advisory-review.json` に対応します。

### ツールと CLI

| サーフェス | 種別 | 説明 |
|---|---|---|
| `evidence_add` | ツール | URL、ワークスペースファイル、インライン本文、`sessionRef`、`sourceFile` 証拠を登録 |
| `research_report` | ツール | バージョン付きレポートを検証・封印（`gather: true` / `background: true` 対応） |
| `research_trail` | ツール | 主張 → 証拠 → 判定の監査トレイルと未参照チェックを読み取り専用出力 |
| `ledger_query` | ツール | ライブ再ハッシュ付きで台帳と判定を読み取り専用照会 |
| `/research-report` | コマンド | `list\|latest\|verify\|trail`（`ctx.commands` が必要） |
| `ctx.researchReport` | サービス | 兄弟プラグイン向け凍結 `assemble` 契約および `apiVersion: 2` API |
| `dsh-research-verify` | 単体 CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

## 設定

全設定項目は Schemastery `Config` で検証され、不正値はロード時に即エラーとなります。主な設定キー：

| キー | 既定値 | 意味 |
|---|---|---|
| `enabled` | `true` | マスタートグル；`false` で全機能を無効化 |
| `ledgerRoot` | `.research-ledger` | 証拠台帳ディレクトリ（オブジェクト + JSONL ログ） |
| `reportRoot` | `research-reports` | 封印済みレポートのルートディレクトリ |
| `workspaceRoot` | *(セッションワークスペース)* | パス証拠のワークスペースルート |
| `maxEvidenceBytes` | `2097152` | 1 証拠スナップショットあたりの UTF-8 バイト上限 |
| `maxEvidencePerReport` | `200` | 1 レポートあたりの紐付け証拠件数上限 |
| `includeEvidence` | `bound` | 紐付け証拠を `evidence/<sha256>` へ同梱；`none` はハッシュ参照のみ |

全 16 個の設定キーは [docs/configuration.md](docs/configuration.md) を参照してください。

## よくある質問

### 台帳とレポートの保存先は？ファイル改変時はどうなりますか？
`ledgerRoot` と `reportRoot` 配下に保存されます。スナップショットが改変・削除されると次回読込でハッシュ検証が失敗し、紐づく主張は `contradicted` となります。

### fetch provider が未設定の場合は静かに失敗しますか？
いいえ。`WEB_UNAVAILABLE` / `WEB_PROVIDER_UNAVAILABLE` を明示的に返して失敗します。

### `dsh-data-quality` と競合しますか？
競合しません。`ctx.dataQuality` は呼び出し時に任意解決され、未導入時は安全にスキップされます。

### 言い換えた主張が `unverified` になるのはなぜですか？
監査可能性を優先し、曖昧な意味的類似ではなく数値と引用のバイト単位字面照合を行うためです。

## セキュリティ境界

- **構造的な改ざん検知**：読込毎に SHA-256 を再計算し不一致を `contradicted` として検出します。
- **由来境界の明示**：`originVerified` と `originUnverified` を明確に区別します。
- **ワークスペース隔離**：ローカル読込は双方 `path.resolve` で境界検証します。
- **隠し通信なし・可逆登録**：外部取得は `ctx.web` のみ、advisory は明示有効化時のみ `ctx.llm` を使用し、署名秘密鍵はレポートへコピーされません。

## 権限とデータ

- **宣言権限**：`fs:workspace-write`、`network:ctx-web-only`、`network:ctx-llm`、`session:read`、`session:write`、`native-code:none`。
- **権威ストア**：台帳の JSONL ログが唯一の永続的正本です。
- **テレメトリ**：なし（詳細は [PRIVACY.md](PRIVACY.md)）。

## 既知の制限

- 意味的等価ではなくバイト単位照合のため、数値・引用を含まない言い換えは `unverified` になります。
- 同一内容の再登録で `originUnverified` が `originVerified` へ自動昇格することはありません。
- 第三者信頼には別経路で `--seal` または Ed25519 `--public-key` を渡す必要があります。
- 封印後成果物（`verifier-note.md`、`signature.json`、`advisory-review.json`）はマニフェスト外に置かれます。生の `sourceFile` blob の検証には `--ledger` が必要です。

## 相互運用性

- 提供サービスキーは `ctx.researchReport` のみ、`ctx.on()` リスナーなし、HTTP ルートなし。
- 任意の `client.js` は `research_report` 用の `tool.call.toolview` カードのみ登録します。
- `assemble` と `CitationCheck*` の凍結契約は `scripts/verify-frozen-contract.mjs` で保護されています。

## 互換性

| 項目 | 状態 |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC デフォルトモード対応） |
| Node | `^24.22.3 \|\| >=26.13.1`（ESM） |
| プラットフォーム | クロスプラットフォーム（ホストツール + 任意 Web カード + 単体 `dsh-research-verify` CLI） |
| モデル | 決定論的検証はモデル不要；任意の advisory レビューはセッションモデルを使用 |

## 開発とエコシステム

```sh
pnpm install
pnpm run check
```

## ファミリーとクレジット

PerryLink DeepSeek Harness プラグインファミリーの一部です。一覧は [docs/family.md](docs/family.md) を参照してください。[Apache License 2.0](LICENSE) の下で公開されているコミュニティプラグインであり、DeepSeek 公式とは無関係です。
