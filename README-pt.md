<div align="center">

<img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-tool-card-2026-12-13.png" width="100%" alt="Cartão real do resultado de dsh-research-report: a chamada research_report expandida na interface web do DeepSeek Harness, com os argumentos de entrada e o resultado do relatório de investigação selado (`report sealed` mais o selo SHA-256 do `manifest.json`; 1 claim verificada e ligada a 1 snapshot de evidência imutável; o diretório do relatório é versionado por tema e timestamp)">

<sub>Captura real (2026-12-13, DSH <code>dsh-v0.3.0-rc.1</code>): renderização da interface web do resultado de <code>research_report</code> — a entrada é o fixture `fixtures/market-size.md` do repositório (o snapshot de teste fictício) e a saída é resultado do relatório de investigação selado (`report sealed` mais o selo SHA-256 do `manifest.json`; 1 claim verificada e ligada a 1 snapshot de evidência imutável; o diretório do relatório é versionado por tema e timestamp). A sessão é um fixture construído a partir da saída real da ferramenta e carregado pelo host, não um mockup.</sub>

# dsh-research-report

Versão atual `0.5.5`.

**Entregue um relatório cujas conclusões qualquer pessoa pode reverificar offline na própria máquina: mude um byte de qualquer arquivo selado listado no manifesto e o hash do selo deixa de bater.**

Motor de relatórios de pesquisa verificáveis para o DeepSeek Harness: cada claim é vinculado a snapshots de evidência imutáveis, números e citações são conferidos byte a byte, e o resultado é selado num diretório de relatório versionado cujo selo é o SHA-256 do, `manifest.json`.

Última verificação: DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[Instalar](#instalação-em-três-passos) · [Configuração](#configuração) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2--0%20%3C0.4.0--0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibilidade)
[![npm](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square&labelColor=2B3245)](#compatibilidade)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-research-report?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-research-report/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-research-report)

```sh
dsh plugin --profile <name> add dsh-research-report
```

</div>

<sub>Plugin da comunidade, sem afiliação com a DeepSeek. Repositório canônico: <https://github.com/PerryLink/dsh-research-report> (o Gitee é um espelho).</sub>

## O que é

Dê ao modelo um tema e um conjunto de fontes, e o `dsh-research-report` vincula cada claim a snapshots de evidência imutáveis, confere números e citações byte a byte e sela o resultado num diretório de relatório versionado que qualquer pessoa pode reverificar de forma independente. Por padrão o diretório contém `report.md`, `manifest.json`, os diários de auditoria e o texto da evidência vinculada em `evidence/<sha256>`; `manifest.files` lista todos os arquivos selados, e o `dsh-research-verify` recalcula e recheca os claims sem montar o plugin nem o ledger do workspace. Ele deliberadamente não embute um loop de deep-research: a recuperação roda sobre `ctx.web`, as execuções longas sobre `ctx.jobs`, e o planejamento e a síntese ficam com o modelo ou com um plugin upstream.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-light.svg" width="100%" alt="dsh-research-report: painel 1, o livro de evidências endereçado por conteúdo (captura, sha256, snapshot de objetos, quatro diários JSONL); painel 2, o pente de veredictos por claim (integridade, vínculo, localização literal; cinco veredictos, a primeira correspondência vence e é gravada de volta no livro); painel 3, o diretório de relatório selado (report.md e os dois diários de auditoria convergem em manifest.json, cujo SHA-256 é o selo); a faixa inferior é o binário autônomo dsh-research-verify">
</picture>

![dsh-research-report: mockup ilustrativo (saída real renderizada) de terminal](https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-demo.gif)

*Mockup ilustrativo: quadros animados renderizados a partir da saída real do comando neste repositório (não é uma captura de tela).*

## Instalação em três passos

1. **Instalar** (escolha um canal):

   ```sh
   # canal npm (versões publicadas)
   dsh plugin --profile web add dsh-research-report
   # canal git (main mais recente; equivale a git+https://github.com/PerryLink/dsh-research-report.git)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   # canal tarball: pnpm pack neste repositório e depois
   dsh plugin --profile web add ./dsh-research-report-<version>.tgz
   ```

   Os dois canais online instalam a linha do bundle (ver [`cordis.patch.yml`](cordis.patch.yml)) na pilha `dsh.profile.bundles` do perfil; **reinicie para entrar em vigor**.

2. **Configuração mínima** (os padrões já funcionam; raízes relativas resolvem contra o workspace da sessão):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verificar se montou**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   ```

   Depois execute o circuito mínimo numa sessão e confira o selo com a CLI:

   ```text
   evidence_add({ origin: "docs/market.md", title: "Market snapshot" })   # → ev-1a2b3c4d5e6f
   research_report({ topic: "...", sections: [...], claims: [...], evidenceRefs: ["ev-1a2b…"] })
   ledger_query({ claimId: "c1" })                                        # vínculos + veredicto
   ```

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   ```

**Desinstalar**: `dsh plugin --profile web remove dsh-research-report` (ou remova a linha do patch do perfil).

<details>
<summary>Instalar a partir do mercado do DSH Desktop</summary>

Todos os plugins PerryLink estão no mercado embutido do DSH Desktop: **Mercado → Fontes → Adicionar fonte → colar** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ selecionar**. A instalação continua exigindo a verificação de identidade npm do mercado e a sua confirmação.

</details>

## Capacidades principais

Quatro coisas sustentam a confiança: a evidência é imutável, as verificações são recalculáveis, a procedência é rotulada com honestidade e as lacunas nunca são escondidas.

- **Ledger de evidência** — armazém de snapshots endereçado por conteúdo (`<ledgerRoot>/objects/<sha256>` + diários JSONL). O mesmo conteúdo é guardado uma única vez; os snapshots são imutáveis; toda leitura recalcula o hash, de modo que adulteração ou remoção são detectadas em vez de confiadas.
- **Procedência honesta** — o `content` fornecido pelo chamador é registrado como `originUnverified`: o ledger prova que esses bytes não mudaram, **não** que vieram do `origin` declarado. Os bytes capturados por este pacote (fetch via `ctx.web` ou leitura de um arquivo do workspace) são registrados como `originVerified`. A diferença aparece na nota do veredicto, no Apêndice B e na checagem de máquina; nunca é rotulada como fonte verificada.
- **Vínculo claim ↔ evidência** — os claims são registrados com os ids de evidência dos quais dependem; o ledger guarda o vínculo e cada veredicto de verificação (o mais recente vence).
- **Verificação em nível de byte** — cada número e trecho entre aspas de um claim precisa ser localizável literalmente nos snapshots vinculados. Sem evidência vinculada, ou sem literal verificável, o claim é marcado `unverified`; evidência vinculada que não confirma nem refuta os literais citados o marca `insufficient`; um rótulo cujo valor difere no snapshot o marca `disproven`, mesmo que o valor citado também apareça sob outro rótulo; snapshots adulterados ou ausentes o marcam `contradicted`. Sem semântica, sem embeddings: apenas checagens de bytes auditáveis.
- **Ponte numérica opcional** — quando um claim cita um dataset estruturado do workspace (CSV/JSON) e o `dsh-data-quality` está montado, as citações são conferidas com tolerâncias pelo seu contrato congelado `verifyCitations`; uma divergência do dataset refuta o claim.
- **Evidência DOI (sem rede)** — origens DOI são validadas deterministicamente (estrutura `10.xxxx/xxxx`, lista de prefixos permitidos e conjunto de caracteres DOI); DOIs inválidos falham ruidosamente. Metadado opcional de revista/ano é aceito, e `requireJournalMetadata` só restringe evidência DOI acadêmica quando habilitado.
- **Relatórios selados versionados e autossuficientes** — `<reportRoot>/<slug(topic)>/<YYYYMMDD-HHmmss>/` contém `report.md`, `manifest.json`, `verification.jsonl`, `disconfirmation.jsonl` e, por padrão, o texto da evidência vinculada em `evidence/<sha256>`. O selo é o SHA-256 do manifesto; o manifesto carrega o hash do relatório, os hashes da evidência, os hashes dos diários e uma lista `files` com hash e bytes de cada arquivo selado. O verificador rejeita arquivos não registrados, exceto os artefatos conhecidos posteriores ao selo.
- **Reauditoria antes da entrega e interceptação do selo** — antes de selar, cada claim vinculado é reverificado offline e registrado em `verification.jsonl`; deriva de veredicto, evidência vinculada adulterada/ausente ou falha de serialização do diário bloqueiam o selo (falha ruidosa, sem tunable).
- **Ledger de falsificação** — cada claim contradito ou refutado é registrado em `disconfirmation.jsonl` (claim + referências de evidência + motivo) e listado no apêndice de registro de falsificação do relatório.
- **Conhecimento negativo** — um claim refutado é lembrado pelo hash de conteúdo (`disproofs.jsonl`); o mesmo texto re-reportado contra evidência inalterada é forçado de volta a `disproven` e só é reverificado quando a evidência muda.
- **Loop de verificação somente leitura** — após selar, o fallback determinístico `verifySealedReport` (sem rede, sem modelo) recalcula o selo e os hashes de auditoria e recheca cada claim, gravando a checagem de máquina em `verifier-note.md`; com `ctx.jobs` montado, um job de verificação somente leitura também é disparado e repete a mesma checagem determinística (não é uma revisão do modelo).
- **Evidência ancorada na sessão** — com `sessionRef` (`sessionId` + `eventRange`), omitir `content` faz o opcional `ctx.sessionQuery` resolver o intervalo numa projeção de texto determinística e versionada; o conteúdo inline precisa aparecer literalmente nessa projeção. Sem `sessionQuery`, exige-se conteúdo inline e a âncora permanece honestamente `unverified` para revisão manual.
- **Raízes por sessão** — `ledgerRoot`/`reportRoot` relativos resolvem contra o workspace da sessão chamadora em cada chamada; Desktop e múltiplos workspaces não compartilham um ledger de perfil.
- **Claims estruturados, sourceFile, assinatura externa e advisory** — anotações opcionais `quantity`/`range`/`relation`/`derived`; preservação dos bytes originais de `sourceFile` no ledger com projeção de texto obrigatória; atestação Ed25519 detached opcional (`signature.json`) verificável com `--public-key`; revisão advisory não autoritativa opcional em `advisory-review.json` que nunca altera o selo nem o `ok`.
- **Superfícies humanas e de navegador** — `/research-report list|latest|verify|trail` via `ctx.commands` opcional, e um cartão opcional em `client.js` para `research_report`.
- **Lacunas honestas** — claims não verificados, insuficientes, contraditos ou refutados mantêm uma marca visível no corpo do relatório e são listados no Apêndice A. Nada é aprovado em silêncio.
- **Sem loop de deep-research** — a orquestração de recuperação é deliberadamente reaproveitada: `ctx.web` para busca/coleta, `ctx.jobs` para execuções longas. Planejamento e síntese ficam com o modelo (ou com um plugin upstream).

### Superfície de ferramentas

- **`evidence_add({ origin, content?, title?, sessionRef?, sourceFile? })`** — registra um snapshot de evidência. Com `content` o texto é guardado tal e qual e marcado `originUnverified`; sem ele, uma origem URL é coletada via `ctx.web`, um caminho relativo do workspace é lido do disco (as leituras nunca escapam do workspace) ou um `sessionRef` é projetado via `ctx.sessionQuery`. `sourceFile` preserva ainda os bytes originais no CAS de blobs do ledger e exige uma projeção de texto. Retorna id, hash SHA-256, procedência, metadados de source-file e estado da âncora.
- **`research_report({ topic, title?, sections, claims, evidenceRefs, gather?, depth?, background? })`** — monta e sela um relatório: valida, verifica cada claim, renderiza `report.md` com marcas visíveis e referências inline de claim/evidência, grava o manifesto + lista de arquivos e retorna o hash do selo. Claims aceitam anotações estruturadas opcionais. `gather: true` roda UMA rodada de busca sobre `ctx.web` e retorna evidência candidata mais uma lista explícita de lacunas; nunca monta automaticamente. `background: true` retorna `{ kind: 'background', jobId }` via `ctx.jobs`.
- **`ledger_query({ claimId? | evidenceId? })`** — consultas somente leitura de vínculos e veredictos; a evidência é re-hasheada na leitura, então um snapshot adulterado ou ausente é reportado explicitamente. Sem id, retorna um resumo do ledger.
- **`ctx.researchReport.assemble(request)`** — a superfície de serviço congelada para plugins irmãos (ver `src/service.ts`; protegida byte a byte por [`scripts/verify-frozen-contract.mjs`](scripts/verify-frozen-contract.mjs)).
- **`/research-report list|latest|verify|trail`** — entrada humana opcional (sem turno de modelo) sobre o report root e o ledger da sessão. Os métodos aditivos do provider (`addEvidence`, `verifyClaim`, `getEvidence`, `readEvidenceContent`, `getClaim`, `listEvidence`, `listClaims`, `summarize`) aceitam um `Session` opcional e reportam `apiVersion: 2` para essa superfície aditiva.

### Exemplos

Estes são os pontos de entrada reais do plugin; instale uma vez e chame um.

**Exemplo detalhado**

**Comando**

~~~sh
research_report({
  topic: "示例行业概览",
  sections: [{ heading: "市场规模", paragraphs: [{ text: "2025 年全球示例行业市场规模为 1,280 亿元。", claimIds: ["c1"] }] }],
  claims: [{ id: "c1", text: "市场规模为 1,280 亿元", evidenceIds: ["ev-5dc0a84d0e48"] }],
  evidenceRefs: ["ev-5dc0a84d0e48", "ev-c6cf024e0916", "ev-61f8f4533cb7"]
})
~~~

**Saída**

~~~text
report sealed: /tmp/rr-test-4U2mlF/reports/示例行业概览/20261019-124904
seal (sha256 of manifest.json): 5c85c97597096ced281ca191d7abaaf7434f18b397d35ac81c31aa364a3b12f9
claims: 1 verified / 0 unverified / 0 contradicted / 0 insufficient / 0 disproven (of 1); evidence bound: 3
~~~

*Observed from `README.md:112-118,150; test/index.spec.ts:166-177; src/tools/research-report.ts:170-175`*

**Ramo de falha**

**Entrada**

~~~text
{"topic":"probe","sections":[{"heading":"Growth","paragraphs":[{"text":"Growth was 42%.","claimIds":["c1"]}]}],"claims":[{"id":"c1","text":"Growth was 42%.","evidenceIds":[]}]}
~~~

**Saída**

~~~text
edge-case (no throw): isError=false; kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; counts={"verified":0,"unverified":1,"contradicted":0,"insufficient":0,"disproven":0}; evidenceCount=0; report.md marker=Growth was 42%. [未核实]
~~~

*Observed from `plugins/dsh-research-report/src/verify.ts:173-175 (unverified verdict); plugins/dsh-research-report/src/assemble.ts:209-220 (visible mark); plugins/dsh-research-report/README.md:87 (honest gaps); exercised through plugins/dsh-research-report/test/harness.ts`*

**Exemplos breves**: `research_report` · `ledger_query`

### CLI dsh-research-verify

O binário independente (empacotado como `lib/cli.js`, zero importações de `@deepseek-ai`) audita qualquer diretório de relatório selado sem montar o plugin:

```sh
dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json|sarif]
```

- `--report <dir>` — o diretório do relatório selado (`manifest.json` + `report.md` + os diários + o pacote `evidence/` padrão; opcionalmente `verifier-note.md`, `signature.json`, `advisory-review.json`).
- `--seal <sha256>` — o hash de selo esperado para comparar com o hash recalculado do manifesto. Omitido = o hash recalculado é informado sem comparação.
- `--ledger <dir>` — a raiz do ledger de evidência (`objects/<sha256>` + `index.jsonl` + `blobs/<sha256>`). Relatórios autossuficientes rechecam claims sem ele; é necessário para relatórios legados/só-hash e para checar source blobs. Omitido e não autossuficiente = as rechecagens são honestamente puladas.
- `--public-key <pem>` — verifica a atestação Ed25519 `signature.json` sobre os bytes exatos do manifesto. Resultados de assinatura/advisory são reportados separadamente e nunca alteram o `ok` determinístico.
- `--format` — `json` (padrão) ou `sarif` (SARIF 2.1.0).

Ele recalcula o hash do selo (SHA-256 do `manifest.json`), os hashes de `report.md` e dos diários, a lista de arquivos do manifesto e a checagem byte a byte + integridade de cada claim; sai com código não zero quando qualquer checagem determinística executada falha. As saídas JSON e SARIF também listam evidência `originUnverified`, arquivos não registrados, problemas de source blobs e resumos separados de assinatura/advisory. As mesmas funções `verifySealedReport` / `buildVerificationReport` / `renderSarif` / `renderVerificationJson` são exportadas para uso como biblioteca.

## Configuração

Todos os ajustes são campos `Config` do Schemastery; valores inválidos falham ruidosamente no carregamento do perfil. Raízes relativas `ledgerRoot`/`reportRoot` resolvem contra o workspace da sessão chamadora em cada chamada (com o cwd de lançamento como fallback); raízes absolutas continuam no host. O `cordis.patch.yml` documenta cada chave inline.

Chaves mais usadas:

| Chave | Padrão | Significado |
| --- | --- | --- |
| `enabled` | `true` | Interruptor mestre; `false` não monta nada. |
| `ledgerRoot` | `.research-ledger` | Diretório do ledger de evidência (objetos + diários JSONL). |
| `reportRoot` | `research-reports` | Raiz dos relatórios selados (versionados por tema e timestamp). |
| `workspaceRoot` | *(diretório de trabalho da sessão do host)* | Raiz para evidência por caminho; padrão é o diretório da sessão, depois o cwd do harness. |
| `maxEvidenceBytes` | `2097152` | Limite rígido de bytes UTF-8 por snapshot de evidência. |
| `maxEvidencePerReport` | `200` | Limite rígido de evidências vinculadas a um relatório. |

<details>
<summary>Tabela completa de configuração (16 chaves)</summary>

| Chave | Padrão | Significado |
| --- | --- | --- |
| `enabled` | `true` | Interruptor mestre; `false` não monta nada. |
| `ledgerRoot` | `.research-ledger` | Diretório do ledger de evidência (objetos + diários JSONL). |
| `reportRoot` | `research-reports` | Raiz dos relatórios selados (versionados por tema e timestamp). |
| `workspaceRoot` | *(diretório de trabalho da sessão do host)* | Raiz para evidência por caminho; padrão é o diretório da sessão, depois o cwd do harness. |
| `maxEvidenceBytes` | `2097152` | Limite rígido de bytes UTF-8 por snapshot de evidência. |
| `maxEvidencePerReport` | `200` | Limite rígido de evidências vinculadas a um relatório. |
| `fetchTimeoutMs` | `20000` | Prazo (ms) de um `ctx.web` fetch durante a captura. |
| `requireJournalMetadata` | `false` | Quando true, evidência do tipo DOI precisa trazer nome de revista e ano de publicação no registro (caso contrário falha ruidosamente). |
| `includeEvidence` | `bound` | Copia o texto da evidência vinculada para `evidence/<sha256>` no relatório selado; `none` mantém apenas hashes. |
| `maxBundleBytes` | `67108864` | Limite rígido de bytes selados por relatório (incluindo evidência empacotada). |
| `maxSourceFileBytes` | `16777216` | Limite rígido de bytes de um sourceFile original preservado. |
| `signingKeyPath` | `""` (ou `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH`) | Chave privada Ed25519 PEM opcional; ao selar grava `signature.json` detached. A chave nunca é copiada para o relatório. |
| `advisoryEnabled` | `false` | Revisão opcional de modelo não autoritativa; grava `advisory-review.json` e envia o relatório via `ctx.llm`. |
| `advisoryTimeoutMs` | `60000` | Prazo (ms) de uma chamada advisory ao modelo. |
| `advisoryMaxInputBytes` | `65536` | Limite de bytes do prompt advisory. |
| `advisoryMaxOutputTokens` | `512` | Limite de tokens de saída por chamada advisory. |

</details>

Exemplo de override no patch do perfil:

```yaml
- insert:
    - id: dsh-research-report
      name: dsh-research-report
      config:
        reportRoot: research-reports/acme
        maxEvidencePerReport: 100
        requireJournalMetadata: true
```

## FAQ

<details>
<summary>Onde o ledger e os relatórios realmente ficam? O que acontece se eu apagar?</summary>

Ambos ficam sob as raízes configuradas: `ledgerRoot` (padrão `.research-ledger`) e `reportRoot` (padrão `research-reports`), resolvidas contra o workspace da sessão chamadora em cada chamada quando relativas. Os snapshots são endereçados por conteúdo e imutáveis, e o mesmo conteúdo é guardado uma única vez; apague ou reescreva um objeto e a checagem de hash da leitura seguinte falha, os claims vinculados verificam como `contradicted` e o `ledger_query` informa `integrity: missing`/`tampered` — nada é tratado como ok em silêncio.

</details>

<details>
<summary>O que acontece sem um provedor de fetch? Degrada em silêncio?</summary>

Nunca em silêncio. O `dsh-base` distribuído monta `web-fetch-http` (`fetchProvider: http`); se uma composição não tiver um provedor de fetch utilizável, a captura por URL ainda falha ruidosamente (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`). O provedor HTTP padrão não restringe destinos privados: implantações que precisem disso devem usar confinamento de rede ou uma política `tools/pre-execute` cobrindo `evidence_add` e `research_report`, não apenas `web_fetch`. O `gather` baseado em busca lista as fontes não capturadas na lista de lacunas e nunca fabrica evidência nem monta relatório automaticamente.

</details>

<details>
<summary>Conflita com o dsh-data-quality?</summary>

Não. `ctx.dataQuality` é opcional e é consultado com `ctx.get` em tempo de chamada — nunca injetado. Quando presente, cruza citações de datasets pelo contrato congelado `verifyCitations`; quando ausente, esse caminho é honestamente ignorado. Este plugin não registra nenhum listener waterfall.

</details>

<details>
<summary>Qual é o custo de desempenho?</summary>

A verificação determinística é puro trabalho de bytes: sem rede, sem chamadas de modelo, linear no número de literais numéricos e entre aspas de um claim e no tamanho dos snapshots vinculados. A reauditoria antes do selo é o mesmo trabalho determinístico repetido. A captura de evidência é limitada por `fetchTimeoutMs` (20000 ms por padrão); relatórios longos podem rodar com `background: true` sobre `ctx.jobs`. A revisão advisory opcional (desligada por padrão) é o único caminho que chama modelo e roda como job separado não autoritativo.

</details>

<details>
<summary>Por que meu claim parafraseado verifica como unverified?</summary>

É o desenho em nível de byte: a checagem embutida localiza literais numéricos e entre aspas e não consegue julgar equivalência semântica de uma reescrita. Ver a primeira entrada de Limitações conhecidas: auditável antes de esperto.

</details>

## Limites de segurança

- **Anti-adulteração por construção** — toda leitura de snapshot recalcula o SHA-256 contra o índice; uma divergência faz os claims vinculados verificarem como `contradicted` e o `ledger_query` reporta `integrity: tampered`/`missing`.
- **Limite de procedência** — endereçamento por conteúdo prova "estes bytes não mudaram", não "estes bytes vieram deste `origin`". Apenas bytes capturados por este pacote (fetch ctx.web ou leitura do workspace) são `originVerified`; conteúdo inline é `originUnverified` e é rotulado assim no veredicto, no apêndice e na checagem de máquina. Não leia como fonte verificada.
- **Confinamento ao workspace** — leituras locais de evidência resolvem contra a raiz do workspace e recusam escapes (ambos os lados passam por `path.resolve` antes da comparação).
- **Configuração que falha ruidosamente** — limites inválidos lançam na montagem; referências a claims não registrados, ids de evidência desconhecidos e conflitos de id/conteúdo lançam na montagem do relatório.
- **Sem manuseio de credenciais, sem rede oculta** — a captura por URL passa por `ctx.web`; a revisão advisory opcional usa a rota `ctx.llm` já configurada e só envia o rascunho/claims quando habilitada explicitamente. O provedor HTTP padrão do DSH não restringe loopback, rede privada ou metadados de nuvem; para limitá-los use confinamento de rede ou uma política `tools/pre-execute` cobrindo `evidence_add` e `research_report`, não apenas `web_fetch`.
- **Registros reversíveis** — cada contribuição passa por `ctx.effect()` / `register()`, então desinstalação e recarga a quente ficam limpas.

## Permissões e dados

O `dsh-research-report` consome apenas seams públicos: `ctx.tools`, `ctx.systemPrompt` e, opcionalmente, `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` / `ctx.workingDirectory` / `ctx.agents` (consultados com `ctx.get` em tempo de chamada, nunca injetados). Ele só escreve dentro das raízes configuradas do ledger e dos relatórios (as relativas resolvem por sessão), lê arquivos do workspace apenas dentro do workspace, alcança a rede pelo seam web e a única chamada de modelo é a revisão advisory explícita via `ctx.llm`. Snapshots, source blobs e registros de claims são imutáveis; os veredictos são apenas anexados.

- **Permissões declaradas no manifesto**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none` (ver o bloco `dshWorkshop` em `package.json`).
- **Eventos de sessão**: o plugin declara `research-report/evidence`, `research-report/verify` e `research-report/seal`, mas a persistência do DSH só conhece seu conjunto de eventos gerado no repositório e não oferece registro de nomes de eventos externos. Os diários do ledger são o único registro durável autoritativo (ver Limitações conhecidas).
- **Telemetria**: nenhuma. O plugin não adiciona análises, não tem conta hospedada e não envia dados à PerryLink (veja [PRIVACY.md](PRIVACY.md)).

## Limitações conhecidas

- **Em nível de byte, não semântico** — a checagem embutida localiza literais numéricos e entre aspas literalmente; claims parafraseados sem literal verificável verificam como `unverified`, e um rótulo cujo valor difere no snapshot é lido como `disproven`, mesmo que o número citado também apareça sob outro rótulo. É uma escolha deliberada da v1 (auditável antes de esperto).
- **A verdade da origem não é reconstruível offline** — evidência `originUnverified` prova apenas que seus bytes não mudaram. `originVerified` precisa ser estabelecido no primeiro registro por um fetch ctx.web ou leitura do workspace; registrar o mesmo conteúdo de novo reutiliza o registro existente (uma captura posterior não atualiza a marca silenciosamente).
- **O selo é autoemitido, a menos que você distribua uma chave pública externa.** `sealHash` é apenas o SHA-256 de `manifest.json`: prova que o manifesto e os arquivos selados listados não mudaram, não quem o selou nem quando. A assinatura Ed25519 opcional `signature.json` liga os bytes do manifesto a uma chave configurada, mas só vira âncora externa se a chave pública chegar ao verificador por um canal independente. Carimbos de tempo de terceiros e logs de transparência estão fora do escopo; passe `--seal` e/ou `--public-key` de um canal independente.
- **Artefatos pós-selo ficam fora do selo** — `verifier-note.md`, `signature.json` e `advisory-review.json` são escritos ou anexados depois do selo; a lista do manifesto exige todos os arquivos selados e rejeita os não registrados, exceto esses artefatos conhecidos. Achados advisory são opinião do modelo e nunca alteram veredicto, manifesto ou `ok`.
- **Relatórios sem claims passam de forma vacua.** O verificador só recheca os claims presentes; um relatório selado sem claims informa `claimsChecked: 0` e ainda pode retornar `ok: true` quando os hashes e as seções coincidem. Trate `claimsChecked: 0` como “nada foi verificado”, não como garantia positiva; sem um selo esperado de confiança independente, uma reescrita autoconsistente não é detectável.
- **Eventos de sessão de plugins externos nunca chegam ao log do host** — `KNOWN_SESSION_EVENT_TYPES` do DSH 0.3.0-rc.4 contém apenas tipos do repositório; eventos de plugins downstream ficam fora por construção, o registro de nomes de eventos foi rejeitado e o `appendPluginRecord` interno é restrito a pacotes experimentais do repositório. Por isso os eventos `research-report/*` não persistem numa instalação externa normal; os diários do ledger são sempre a fonte durável de verdade.
- **O provedor HTTP padrão não restringe alvos privados** — o `dsh-base` distribuído monta `web-fetch-http`, cujo provedor HTTP alcança loopback, rede privada e metadados de nuvem; restringi-lo exige confinamento de rede ou uma política `tools/pre-execute` cobrindo `evidence_add` e `research_report`.
- **Execution host local only** — as quatro ferramentas de arquivo omitem `host` propositalmente, então o pipeline de ferramentas do DSH rejeita um alvo remoto antes do despacho; uma chamada de serviço/comando que observa uma seleção remota falha com `REMOTE_HOST_UNSUPPORTED`. O plugin não grava ledgers nem relatórios numa máquina remota.
- **Serviços opcionais mudam a superfície** — âncoras de sessão exigem `ctx.sessionQuery`; `/research-report` exige `ctx.commands`; a revisão advisory exige `ctx.llm` + `ctx.jobs` e uma rota de modelo capturada. A ausência falha fechada ou gera um arquivo advisory skipped explícito.
- **Source blobs preservados ficam no ledger** — os bytes de `sourceFile` estão em `<ledgerRoot>/blobs/<sha256>` e não são copiados para o diretório do relatório por padrão; claims continuam vinculando a projeção de texto obrigatória. Não há extrator de texto embutido para PDF/Office/imagens: o chamador fornece a projeção.

## Interoperabilidade com outros plugins DSH

Este plugin não disputa estruturalmente recursos de outro plugin:

- **Uma única chave de serviço, `ctx.researchReport`** — fornecida pela Service Definition em `src/service.ts`; nenhuma segunda chave de serviço é registrada.
- **Sem listeners waterfall** — o plugin não registra nenhum listener `ctx.on()`, então não participa de nenhuma cadeia de eventos sensível à ordem; se um for adicionado um dia, o ramo de allow/passthrough DEVE chamar `next()`.
- **Sem rotas HTTP; um cartão de navegador opcional** — o repositório não tem prefixo `webServer`. `client.js` é um módulo de cliente DSH opcional que registra apenas o cartão `tool.call.toolview` para `research_report`; não adiciona rotas de servidor nem ferramentas de agente.
- **A camada de patch só insere a própria linha** — o patch do bundle insere `dsh-research-report` e nunca sobrescreve o `config` de uma linha embutida.
- **Os irmãos opcionais são consultados sob demanda** — `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` são resolvidos com `ctx.get` em tempo de chamada; quando faltam, o caminho afetado falha ruidosamente ou grava um arquivo advisory/estado skipped explícito em vez de silenciosamente tomar outro caminho.
- **Contratos congelados têm porta** — `ctx.researchReport.assemble` (`src/service.ts`) e `CitationCheck*` (`src/verify.ts`) são blocos congelados byte a byte compartilhados com plugins irmãos, e `scripts/verify-frozen-contract.mjs` vigia a deriva no CI.

## Compatibilidade

| Superfície | Estado |
| --- | --- |
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (verificado em 2026-12-18); `engines.dsh`: `>=0.2.2-0 <0.4.0-0`; as faixas de peers DSH estão em `package.json`. |
| Node | `^24.22.3 \|\| >=26.13.1`, somente ESM (`"type": "module"`) |
| Plataformas | Onde o DSH rodar (ferramentas host + cartão de navegador opcional; rede via `ctx.web` e advisory opcional via `ctx.llm`) |
| Modelo | Modelos de texto totalmente suportados; a verificação determinística é comparação de bytes e não precisa de modelo. A revisão advisory opcional usa a rota de modelo capturada da sessão. |

Dependências peer: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.5-alpha.1 || ~3.20.0-alpha.3`, e `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-system-prompt`, `@deepseek-ai/dsh-web`, `@deepseek-ai/dsh-jobs` e o opcional `@deepseek-ai/dsh-commands` (faixas em `package.json`). Irmãos opcionais (nunca obrigatórios): `ctx.web` para captura, `ctx.jobs` para jobs, `ctx.commands` para `/research-report`, `ctx.sessionQuery` para âncoras, `ctx.llm` para advisory, `ctx.dataQuality` para cruzamento de citações.

Nota de histórico de versões: o npm pulou `0.4.8`–`0.4.12` enquanto tags/releases existiam no GitHub; essas versões não são republicadas retroativamente. `0.5.0` foi a versão de recursos P0–P3; `0.5.5` é a versão atual.

## Ecossistema e qualidade

- [Espelho no Gitee](https://gitee.com/perrylink/dsh-research-report) (espelho sincronizado; o GitHub é o canônico)
- [Página do plugin no dshfind](https://dshfind.com/plugins/PerryLink/dsh-research-report) (instalações e ranking)
- [Relatório OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) (movido por [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [Relatório de verificação do dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章)
- [DSH Market](https://dsh.market/) (listado)
- **Canal da loja 1024**: `npm i -g dsh1024` uma vez e depois `dsh1024 plugin --profile web add dsh-research-report` (conta para o ranking de instalações do [deepseek1024.com](https://deepseek1024.com))
- [Base de conhecimento do ecossistema](https://perrylink.github.io/dsh-plugin-guide/): dados medidos, não marketing: guia de desenvolvimento de plugins · dados de seleção · critérios de manutenção

## Desenvolvimento

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts
pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile
pnpm pack
```

- `typecheck` resolve `@deepseek-ai/*` pelos peers 0.3.0-rc.4 instalados; `typecheck:ci` remove `skipLibCheck` e habilita `verbatimModuleSyntax` contra os tipos publicados. Ambos precisam ficar verdes.
- Os testes usam os `Context`/`Session`/`ToolRuntime`/`LocalJobRegistry`/`WebRuntime` reais dos peers 0.3.0-rc.4; apenas os backends de rede são provedores scriptados registrados nos registros reais de `ctx.web`.
- Release: `node scripts/release.mjs <x.y.z>` (bump, carimba CHANGELOG, reexecuta a porta, commit + tag; nunca faz push).

O hero do README é agora uma **captura real do cartão de resultado da ferramenta**, `docs/assets/dsh-research-report-tool-card-2026-12-13.png`: `research_report` foi executada de verdade sobre o fixture `fixtures/market-size.md` do repositório (o snapshot de teste fictício) (execução local de `tool.execute()` + `tool.output.render()`; as entradas e respostas dos fornecedores vêm de fixtures do repositório ou recursos incluídos, e a construção da entrada está registada no `capture.json` ao lado); a sua saída foi transformada por `make-session.mjs` numa sessão fixture v4 validada pelo host, renderizada pela interface web do DSH dsh-v0.3.0-rc.1 num `DSH_HOME` isolado e capturada com Playwright (2026-12-13; pipeline de captura: [`00-live/fleet-2026-12-13/assets/toolview-capture/README.md`](https://github.com/PerryLink/deepseek-community-hub/blob/main/00-live/fleet-2026-12-13/assets/toolview-capture/README.md)). Os banners hero antigos gerados, o diagrama de fluxo e as imagens de demonstração permanecem em `docs/assets/` para ligações externas e continuam a ser mockups ilustrativos.

- As imagens do README são geradas programaticamente por [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Python + Pillow): a faixa raster é `docs/assets/dsh-research-report-hero-{zh,en}-{light,dark}.webp` (1440×576) e o diagrama de estrutura SVG escrito à mão é `docs/assets/dsh-research-report-flow-v5-{light,dark}.svg` (1100×660), seguros de reexecutar e compartilhados pelos cinco idiomas.

Estrutura de diretórios:

| Caminho | Conteúdo |
| --- | --- |
| `src/index.ts` | Contrato function-plugin (`name`/`inject`/`Config`/`apply`, sem default export) |
| `src/service.ts` | Service Definition de `ctx.researchReport` + o bloco de contrato `assemble` congelado byte a byte |
| `src/ledger.ts` | O ledger de evidência endereçado por conteúdo (objetos + diários JSONL, re-hash na leitura) |
| `src/verify.ts` | O verificador em nível de byte + os tipos de ponte `CitationCheck*` congelados |
| `src/assemble.ts` | Montagem pura: validação da requisição, render de `report.md`, `manifest.json` determinístico, selo |
| `src/gather.ts` | Captura (`ctx.web` / arquivos do workspace) e a rodada de candidatos `gather` |
| `src/tools/` | Os três consumidores: `evidence_add`, `research_report`, `ledger_query` |
| `test/` | vitest sobre o runtime real do host; apenas os backends de rede são provedores scriptados |
| `fixtures/` | Três documentos locais cobrindo o fluxo evidence → seal → tamper → contradicted |

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `cordis`, `research`, `evidence-ledger`, `verifiable-report`, `audit`, `citation-verification`

## Família e agradecimentos

Este projeto faz parte da família de plugins DeepSeek Harness da [PerryLink](https://github.com/PerryLink) (todos Apache-2.0). Se ele for útil, **uma estrela ajuda a próxima pessoa a encontrá-lo** — nada é bloqueado por isso.

- [@PerryLink](https://github.com/PerryLink) — autor original e mantenedor: arquitetura do plugin, ledger de evidência, verificação em nível de byte, relatórios selados, documentação em cinco idiomas, CI e automação de releases.

<details>
<summary>Expandir todos os plugins</summary>

| Plugin | Status |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** |  |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** |  |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** |  |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## Licença

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-research-report contributors

<p align="center"><sub>Apache-2.0 · Plugin da comunidade, sem afiliação com a DeepSeek.</sub></p>
