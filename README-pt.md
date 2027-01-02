# dsh-research-report

[![npm version](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI status](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)

**Entregue um relatório em que cada afirmação pode ser reverificada offline em qualquer máquina — altere um único byte em qualquer arquivo selado e o selo SHA-256 do `manifest.json` se rompe.**

Um motor de relatórios de pesquisa verificáveis para DeepSeek Harness: vincula cada afirmação a instantâneos imutáveis de evidência endereçados por conteúdo, verifica números e citações byte a byte e sela o resultado em um diretório de relatório versionado e autocontido, selado pelo SHA-256 de `manifest.json`.

<!-- automd:compat -->
> Compatibilidade: DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · Licença `Apache-2.0` · Última verificação `dsh-v0.4.0-rc.1` (2026-12-24)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **28,227** (2026-08-19 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-research-report); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![Captura real do cartão da ferramenta dsh-research-report na Web UI do DeepSeek Harness mostrando entrada de research_report e saída de relatório selado](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

*Captura real (2026-12-13, DSH `dsh-v0.3.0-rc.1` Web UI): cartão real da ferramenta `research_report` em `fixtures/market-size.md` retornando `report sealed`, selo SHA-256 de `manifest.json`, 1 afirmação verificada e 1 instantâneo imutável de evidência.*

*Plugin comunitário, sem afiliação com a DeepSeek. Repositório canônico: <https://github.com/PerryLink/dsh-research-report> ([espelho no Gitee](https://gitee.com/perrylink/dsh-research-report)).*

## O que é

Dado um tópico e fontes, `dsh-research-report` vincula cada afirmação a instantâneos imutáveis de evidência, verifica números e citações byte a byte e sela um diretório de relatório versionado. Por padrão, cada relatório empacota `report.md`, `manifest.json`, logs de auditoria e bytes de evidência vinculados em `evidence/<sha256>` para que qualquer pessoa possa auditá-lo offline com `dsh-research-verify` sem montar o plugin. A coleta e a execução em segundo plano reutilizam `ctx.web` e `ctx.jobs` do host.

![Diagrama de arquitetura do dsh-research-report mostrando livro-razão de evidências endereçado por conteúdo, verificador de cinco estados, manifesto selado e CLI offline dsh-research-verify](docs/assets/dsh-research-report-flow-v5-light.svg)

*Arquitetura: livro-razão de evidências endereçado por conteúdo (instantâneos SHA-256 + quatro logs JSONL) → verificador de cinco estados por afirmação → diretório de relatório selado versionado, auditado offline pelo `dsh-research-verify`.*

## Início rápido

1. **Instalação** (npm recomendado; reinicie o perfil para ativar):

   ```sh
   # Canal npm (recomendado)
   dsh plugin --profile web add dsh-research-report
   # Canal git (branch main mais recente)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   ```

2. **Configuração mínima** (funciona imediatamente; caminhos relativos resolvem em relação ao workspace ativo da sessão):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verificação e desinstalação**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   # Windows PowerShell
   dsh --profile web --dump-config | Select-String dsh-research-report
   # Verificação de selo offline:
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # Desinstalação: dsh plugin --profile web remove dsh-research-report
   ```

### Sobrecarga de execução e resumo de permissões

| Dimensão | Detalhes |
|---|---|
| Superfícies montadas | 4 ferramentas (`evidence_add`, `research_report`, `ledger_query`, `research_trail`), serviço `ctx.researchReport`, CLI independente `dsh-research-verify` e cartão Web |
| Permissões declaradas | `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`; zero binários nativos |
| Rede e telemetria | Coletas públicas via `ctx.web`; revisão consultiva opcional (desativada por padrão) via `ctx.llm`; verificação de DOI e selo sem rede; zero telemetria — veja [PRIVACY.md](PRIVACY.md) |
| Desempenho e custo | Verificações byte a byte, livro-razão de refutação e reauditoria pré-selagem são puramente locais e determinísticas, sem chamadas extras ao modelo por padrão |

### Instalar pelo DSH Desktop Market

Explore todos os plugins da PerryLink no DSH Desktop Market: **Market → Sources → Add Source → cole** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ Select**. A instalação continua passando pela verificação de identidade do npm e sua confirmação.

## Capacidades principais

- **Livro-razão de evidências endereçado por conteúdo**: armazena instantâneos imutáveis em `<ledgerRoot>/objects/<sha256>` com logs JSONL; toda leitura recalcula hashes para que adulterações ou objetos ausentes apareçam como `contradicted`.
- **Proveniência honesta de origem**: bytes obtidos via `ctx.web` ou arquivos do workspace recebem `originVerified`; `content` inline recebe `originUnverified` em vereditos, apêndices e verificações automáticas.
- **Verificação byte a byte em cinco estados**: compara números e trechos citados literalmente com os instantâneos vinculados para emitir `verified`, `unverified`, `insufficient`, `disproven` ou `contradicted`, preservando marcadores inline explícitos em `report.md`.
- **Reauditoria pré-selagem e conhecimento negativo**: reverifica cada afirmação vinculada antes de selar e aborta em caso de deriva ou adulteração; afirmações refutadas entram em `disconfirmation.jsonl` e `disproofs.jsonl`, mantendo afirmações idênticas como `disproven` até que a evidência mude.
- **Pacotes selados autocontidos e assinatura opcional**: grava `report.md`, `manifest.json`, logs de auditoria e `evidence/<sha256>` por padrão, com assinatura destacada opcional Ed25519 `signature.json`, anotações estruturadas, CAS de blobs `sourceFile`, evidência ancorada na sessão (`ctx.sessionQuery`), checagem de sintaxe DOI sem rede e `advisory-review.json` não autoritativo.

### Ferramentas e CLI

| Superfície | Tipo | Descrição |
|---|---|---|
| `evidence_add` | Ferramenta | Registra evidência de URL, arquivo do workspace, texto inline, `sessionRef` ou `sourceFile` |
| `research_report` | Ferramenta | Valida, verifica e sela relatórios versionados (`gather: true`, `background: true`) |
| `research_trail` | Ferramenta | Trilha somente leitura afirmação → evidência → veredito e relatório de referências soltas |
| `ledger_query` | Ferramenta | Consulta somente leitura ao livro-razão com recálculo de hash em tempo real |
| `/research-report` | Comando | `list\|latest\|verify\|trail` (requer `ctx.commands`) |
| `ctx.researchReport` | Serviço | Contrato congelado `assemble` para plugins irmãos mais API incremental `apiVersion: 2` |
| `dsh-research-verify` | CLI independente | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

### Exemplos

Relatório selado observado (`research_report`):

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

Caso limite (`evidenceIds: []` sela com marcador explícito de não verificado):

```text
kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; report.md marker=Growth was 42%. [未核实]
```

## Configuração

Todas as opções são campos `Config` do Schemastery que falham explicitamente no carregamento quando inválidos. Caminhos relativos `ledgerRoot` e `reportRoot` são resolvidos por chamada em relação ao workspace ativo da sessão.

Chaves mais usadas:

| Chave | Padrão | Significado |
|---|---|---|
| `enabled` | `true` | Chave geral; `false` não monta nenhuma capacidade |
| `ledgerRoot` | `.research-ledger` | Diretório do livro-razão de evidências (objetos + logs JSONL) |
| `reportRoot` | `research-reports` | Diretório raiz para relatórios versionados selados |
| `workspaceRoot` | *(workspace da sessão)* | Raiz do workspace para evidências baseadas em caminho |
| `maxEvidenceBytes` | `2097152` | Limite rígido em bytes UTF-8 por instantâneo de evidência |
| `maxEvidencePerReport` | `200` | Limite rígido de itens de evidência vinculados por relatório |
| `includeEvidence` | `bound` | Copia bytes de evidência vinculados para `evidence/<sha256>`; `none` grava apenas hashes |

Veja [docs/configuration.md](docs/configuration.md) para todas as **16 chaves de configuração** (incluindo `signingKeyPath` e `advisory*`) e exemplos de patches de perfil.

## Perguntas frequentes

### Onde o livro-razão e os relatórios são armazenados, e o que acontece se os arquivos forem editados?

Eles ficam em `ledgerRoot` (padrão `.research-ledger`) e `reportRoot` (padrão `research-reports`), isolados por workspace da sessão quando relativos. Excluir ou editar um instantâneo falha na verificação de hash na leitura seguinte, marca as afirmações vinculadas como `contradicted` e reporta `integrity: missing`/`tampered` em `ledger_query`.

### E se nenhum provedor de fetch estiver configurado?

A busca de URLs falha explicitamente (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`) em vez de degradar silenciosamente; o `gather` baseado em busca registra fontes não capturadas como lacunas explícitas. Para isolamento de rede privada, aplique isolamento de rede ou políticas `tools/pre-execute` cobrindo `evidence_add` e `research_report`.

### Há conflito com `dsh-data-quality`?

Não. `ctx.dataQuality` é opcional e resolvido via `ctx.get` no momento da chamada para checar citações de datasets CSV/JSON pelo contrato congelado `verifyCitations`; quando ausente, esse ramo é ignorado de forma limpa.

### Qual é a sobrecarga de desempenho?

A verificação determinística e as reauditorias pré-selagem são operações locais de bytes sem chamadas de rede ou modelo. As coletas respeitam `fetchTimeoutMs`, relatórios longos podem usar `background: true` e a revisão consultiva opcional vem desativada por padrão.

### Por que afirmações parafraseadas são marcadas como `unverified`?

A checagem byte a byte verifica intencionalmente números literais e trechos citados em vez de similaridade semântica, priorizando auditabilidade sobre suposição.

## Limites de segurança

- **Detecção de adulteração por construção**: toda leitura de instantâneo recalcula SHA-256 contra o índice; divergências marcam as afirmações vinculadas como `contradicted`.
- **Fronteira de proveniência de origem**: o endereçamento por conteúdo comprova imutabilidade, enquanto `originVerified` vs. `originUnverified` distingue bytes capturados de bytes fornecidos pelo chamador.
- **Contenção ao workspace**: leituras de arquivos locais resolvem ambos os lados via `path.resolve` e rejeitam escapes.
- **Validação explícita**: limites inválidos falham no carregamento; referências ausentes, IDs desconhecidos ou conflitos falham na montagem.
- **Sem credenciais nem rede ocultas**: URLs usam `ctx.web`, a revisão consultiva usa `ctx.llm` apenas quando habilitada e chaves privadas de assinatura nunca entram nos pacotes de relatórios.
- **Registro reversível**: todas as superfícies são registradas via `ctx.effect()` / `register()` para descarregamento limpo.

## Permissões e dados

- **Permissões declaradas**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **Armazenamento autoritativo**: eventos de sessão de plugins externos não são persistidos no DSH `0.4.0-rc.1`; os logs JSONL do livro-razão continuam sendo a única fonte durável autoritativa.
- **Telemetria**: nenhuma. Sem analytics, contas ou envio de dados à PerryLink — veja [PRIVACY.md](PRIVACY.md).

## Limitações conhecidas

- **Byte a byte, não semântico**: paráfrases sem literais verificáveis recebem `unverified`; números rotulados divergentes recebem `disproven`.
- **Proveniência de origem não pode ser promovida offline**: registrar novamente bytes idênticos reutiliza o registro existente sem alterar `originUnverified`.
- **Selo autoassinado sem âncora externa de confiança**: `sealHash` é o SHA-256 de `manifest.json`; forneça `--seal` ou uma chave pública Ed25519 `--public-key` fora de banda para confiança externa.
- **Artefatos pós-selagem e relatórios com zero afirmações**: `verifier-note.md`, `signature.json` e `advisory-review.json` ficam fora do manifesto; relatórios com 0 afirmações retornam `claimsChecked: 0` e não constituem verificação positiva.
- **Apenas host de execução local e provedor HTTP padrão**: hosts remotos são rejeitados (`REMOTE_HOST_UNSUPPORTED`); o `web-fetch-http` padrão não bloqueia endereços privados sem controles de implantação.
- **Blobs brutos `sourceFile` permanecem no livro-razão**: passe `--ledger` para verificar blobs brutos; não inclui extrator embutido de texto PDF/Office/imagem.

## Interoperabilidade

- **Chave única de serviço**: fornece apenas `ctx.researchReport`.
- **Zero listeners em cascata**: não registra listeners `ctx.on()`.
- **Sem rotas HTTP**: o `client.js` opcional registra apenas um cartão `tool.call.toolview` para `research_report`.
- **Consultas opcionais a plugins irmãos e contratos congelados**: `ctx.web`, `ctx.jobs`, `ctx.dataQuality`, `ctx.commands`, `ctx.sessionQuery` e `ctx.llm` são resolvidos sob demanda; `assemble` e `CitationCheck*` são protegidos por `scripts/verify-frozen-contract.mjs`.

## Compatibilidade

| Dimensão | Status |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (última verificação `dsh-v0.4.0-rc.1`, 2026-12-24) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| Plataforma | Multiplataforma (ferramentas do host + cartão Web opcional + CLI independente `dsh-research-verify`) |
| Modelo | A verificação determinística não requer modelo; a revisão consultiva opcional usa a rota da sessão capturada |

Nota de versão: o npm pulou anteriormente `0.4.8`–`0.4.12`; `0.5.9` é a versão atual.

## Desenvolvimento e ecossistema

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile && pnpm pack
```

- Espelhos e distribuição: [Espelho no Gitee](https://gitee.com/perrylink/dsh-research-report) · [página no dshfind](https://dshfind.com/plugins/PerryLink/dsh-research-report) · [DSH Market](https://dsh.market/) · `dsh1024` ([deepseek1024.com](https://deepseek1024.com))
- Qualidade e guia: [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) · [dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) · [Ecosystem Field Guide](https://perrylink.github.io/dsh-plugin-guide/)

## Família e créditos

Parte da família de plugins [PerryLink](https://github.com/PerryLink) para DeepSeek Harness — veja [docs/family.md](docs/family.md) para o catálogo completo. Criado e mantido por [@PerryLink](https://github.com/PerryLink). Estrelas, issues e pull requests são bem-vindos.

Licenciado sob [Apache License 2.0](LICENSE).
