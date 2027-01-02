# dsh-research-report

**누구나 자신의 머신에서 모든 주장을 오프라인으로 재검증할 수 있는 보고서를 전달하세요 — 봉인된 파일에서 단 1바이트만 바뀌어도 `manifest.json`의 SHA-256 봉인이 깨집니다.**

DeepSeek Harness용 검증 가능 연구 보고서 엔진: 각 주장을 콘텐츠 주소 지정 불변 증거 스냅샷에 결합하고 숫자와 인용을 바이트 단위로 대조한 뒤, `manifest.json`의 SHA-256으로 봉인된 자체 포함 버전 보고서 디렉터리를 생성합니다.

> 호환성: DSH `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 지원) · Node `^24.22.3 || >=26.13.1` · 라이선스 `Apache-2.0`

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![dsh-research-report 도구 결과 카드](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

### 설치 후 먼저 해보기

> `evidence_add`로 로컬 증거 파일을 등록하고 `research_report`로 `manifest.json` SHA-256 봉인이 포함된 보고서를 생성한 다음 `dsh-research-verify`로 오프라인 재검증하세요.

## 소개

주제와 출처를 제공하면 `dsh-research-report`는 모든 주장(claim)을 불변 증거 스냅샷에 바인딩하고 숫자와 인용을 바이트 단위로 검증해 버전 관리된 보고서 디렉터리를 봉인합니다. 기본적으로 `report.md`, `manifest.json`, 감사 로그, 바인딩된 증거 원문 `evidence/<sha256>`을 포함하며 독립형 CLI `dsh-research-verify`로 오프라인 감사가 가능합니다. 수집과 백그라운드 작업은 호스트의 `ctx.web` 및 `ctx.jobs`를 재사용합니다.

![dsh-research-report 아키텍처 다이어그램](docs/assets/dsh-research-report-flow-v5-light.svg)

## 빠른 시작

1. **설치**(npm 권장, 프로필 재시작 후 활성화):

   ```sh
   dsh plugin --profile web add dsh-research-report
   ```

2. **최소 설정**(기본값으로 즉시 동작; 상대 경로는 활성 세션 워크스페이스 기준):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **검증 및 제거**:

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # 제거: dsh plugin --profile web remove dsh-research-report
   ```

## 핵심 기능

- **콘텐츠 주소 지정 증거 원장**: 스냅샷을 `<ledgerRoot>/objects/<sha256>`과 JSONL 로그에 저장하고 읽기마다 해시를 재계산해 변조나 누락 시 `contradicted`로 판정합니다.
- **정직한 출처 표기**: `ctx.web` 또는 워크스페이스 파일에서 읽은 증거는 `originVerified`, 인라인 `content`는 `originUnverified`로 기록합니다.
- **바이트 단위 5상태 검증**: 숫자와 인용 문자열을 원문 대조해 `verified` / `unverified` / `insufficient` / `disproven` / `contradicted`를 출력합니다.
- **봉인 전 재감사 및 부정 지식**: 봉인 전 모든 주장을 오프라인 재검증해 드리프트나 변조를 차단하며, 반증된 주장은 `disconfirmation.jsonl`과 `disproofs.jsonl`에 기록됩니다.
- **자체 포함 봉인 번들 및 선택적 서명**: Ed25519 분리 서명 `signature.json`, 구조화 주장 주석, `sourceFile` blob CAS, 세션 앵커링(`ctx.sessionQuery`), 무통신 DOI 구문 검증, 선택적 비권위 `advisory-review.json`을 지원합니다.

### 도구 및 CLI

| 인터페이스 | 유형 | 설명 |
|---|---|---|
| `evidence_add` | 도구 | URL, 워크스페이스 파일, 인라인 텍스트, `sessionRef`, `sourceFile` 증거 등록 |
| `research_report` | 도구 | 버전 보고서 검증·봉인(`gather: true`, `background: true` 지원) |
| `research_trail` | 도구 | 주장 → 증거 → 판정 감사 추적 및 끊어진 참조 읽기 전용 출력 |
| `ledger_query` | 도구 | 실시간 해시 재계산 기반 원장·판정 읽기 전용 조회 |
| `/research-report` | 명령어 | `list\|latest\|verify\|trail`(`ctx.commands` 필요) |
| `ctx.researchReport` | 서비스 | 형제 플러그인용 동결 `assemble` 계약 및 `apiVersion: 2` 증분 API |
| `dsh-research-verify` | 독립형 CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

## 설정

모든 항목은 Schemastery `Config` 필드로 검증되며 잘못된 값은 로드 시 즉시 실패합니다. 주요 키:

| 키 | 기본값 | 의미 |
|---|---|---|
| `enabled` | `true` | 마스터 토글; `false` 시 기능 미마운트 |
| `ledgerRoot` | `.research-ledger` | 증거 원장 디렉터리(객체 + JSONL 로그) |
| `reportRoot` | `research-reports` | 봉인 보고서 루트 디렉터리 |
| `workspaceRoot` | *(세션 워크스페이스)* | 경로 증거의 워크스페이스 루트 |
| `maxEvidenceBytes` | `2097152` | 증거 스냅샷 1건당 UTF-8 바이트 상한 |
| `maxEvidencePerReport` | `200` | 보고서 1건당 바인딩 증거 수 상한 |
| `includeEvidence` | `bound` | 바인딩 증거를 `evidence/<sha256>`로 복사; `none`은 해시 참조만 보관 |

전체 16개 설정 키는 [docs/configuration.md](docs/configuration.md)를 참고하세요.

## 자주 묻는 질문

### 원장과 보고서는 어디에 저장되며 파일이 수정되면 어떻게 되나요?
`ledgerRoot`와 `reportRoot`에 저장됩니다. 스냅샷이 삭제되거나 수정되면 다음 읽기에서 해시 검증이 실패하고 연결된 주장은 `contradicted`가 됩니다.

### fetch provider가 없으면 조용히 무시되나요?
아니요. `WEB_UNAVAILABLE` / `WEB_PROVIDER_UNAVAILABLE` 오류로 명확히 실패합니다.

### `dsh-data-quality`와 충돌하나요?
충돌하지 않습니다. `ctx.dataQuality`는 호출 시점에 선택적으로 확인되며 없으면 깔끔히 건너뜁니다.

### 의역된 주장이 `unverified`로 판정되는 이유는 무엇인가요?
모호한 의미 추론 대신 감사 가능한 바이트 단위 숫자·인용 원문 대조를 우선하기 때문입니다.

## 보안 경계

- **구조적 변조 탐지**: 읽기마다 SHA-256을 재계산해 불일치 시 `contradicted`로 표시합니다.
- **출처 신뢰 경계**: `originVerified`와 `originUnverified`를 명확히 구분합니다.
- **워크스페이스 격리**: 로컬 파일 읽기는 양쪽 `path.resolve` 검증으로 이탈을 차단합니다.
- **숨겨진 통신 없음 및 가역 등록**: URL은 `ctx.web`, advisory는 명시 활성화 시에만 `ctx.llm`을 사용하며 서명 개인키는 보고서에 복사되지 않습니다.

## 권한 및 데이터

- **선언 권한**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **권위 저장소**: 원장 JSONL 로그가 유일한 영구 기준 원본입니다.
- **텔레메트리**: 없음(자세한 내용은 [PRIVACY.md](PRIVACY.md)).

## 알려진 제한 사항

- 의미 기반이 아닌 바이트 단위 검증이므로 검증 가능한 리터럴이 없는 의역은 `unverified`로 표시됩니다.
- 동일 내용 재등록으로 `originUnverified`가 `originVerified`로 자동 승격되지 않습니다.
- 제3자 신뢰를 위해서는 별도 채널로 `--seal` 또는 Ed25519 `--public-key`를 전달해야 합니다.
- 봉인 후 산출물(`verifier-note.md`, `signature.json`, `advisory-review.json`)은 매니페스트 밖에 위치하며 원본 `sourceFile` blob 검증에는 `--ledger`가 필요합니다.

## 상호운용성

- 단일 서비스 키 `ctx.researchReport`만 제공하며 `ctx.on()` 리스너와 HTTP 라우트가 없습니다.
- 선택적 `client.js`는 `research_report`용 `tool.call.toolview` 카드만 등록합니다.
- `assemble` 및 `CitationCheck*` 동결 계약은 `scripts/verify-frozen-contract.mjs`가 보호합니다.

## 호환성

| 항목 | 상태 |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 지원) |
| Node | `^24.22.3 \|\| >=26.13.1`(ESM) |
| 플랫폼 | 크로스 플랫폼(호스트 도구 + 선택적 Web 카드 + 독립형 `dsh-research-verify` CLI) |
| 모델 | 결정론적 검증은 모델 불필요; 선택적 advisory 검토는 세션 모델 사용 |

## 개발 및 생태계

```sh
pnpm install
pnpm run check
```

## 제품군 및 크레딧

PerryLink DeepSeek Harness 플러그인 제품군의 일부입니다. 전체 카탈로그는 [docs/family.md](docs/family.md)를 참고하세요. [Apache License 2.0](LICENSE)으로 배포되는 커뮤니티 플러그인이며 DeepSeek과 무관합니다.
