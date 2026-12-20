<div align="center">

<img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-tool-card-2026-12-13.png" width="100%" alt="Tarjeta real del resultado de dsh-research-report: la llamada research_report expandida en la interfaz web de DeepSeek Harness, con sus argumentos de entrada y el resultado del informe de investigación sellado (`report sealed` más el sello SHA-256 de `manifest.json`; 1 claim verificada y ligada a 1 instantánea de evidencia inmutable; el directorio del informe se versiona por tema y marca de tiempo)">

<sub>Captura real (2026-12-13, DSH <code>dsh-v0.3.0-rc.1</code>): representación de la interfaz web del resultado de <code>research_report</code> — la entrada es el fixture `fixtures/market-size.md` del repositorio (la instantánea de prueba ficticia) y la salida es resultado del informe de investigación sellado (`report sealed` más el sello SHA-256 de `manifest.json`; 1 claim verificada y ligada a 1 instantánea de evidencia inmutable; el directorio del informe se versiona por tema y marca de tiempo). La sesión es un fixture construido a partir de la salida real de la herramienta y cargado por el host, no un mockup.</sub>

# dsh-research-report

Versión actual `0.5.5`.

**Entrega un informe cuyas conclusiones cualquiera puede reverificar sin conexión en su propia máquina: cambia un byte de cualquier archivo sellado listado en el manifiesto y el hash del sello deja de coincidir.**

Motor de informes de investigación verificables para DeepSeek Harness: cada claim se vincula a instantáneas de evidencia inmutables, los números y las citas se comprueban byte a byte, y el resultado se sella en un directorio de informe versionado cuyo sello es el SHA-256 de, `manifest.json`.

Última verificación: DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[Instalar](#instalación-en-tres-pasos) · [Configuración](#configuración) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2--0%20%3C0.4.0--0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibilidad)
[![npm](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square&labelColor=2B3245)](#compatibilidad)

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

<sub>Plugin de la comunidad, no afiliado a DeepSeek. Repositorio canónico: <https://github.com/PerryLink/dsh-research-report> (Gitee es un espejo).</sub>

## Qué es

Dale al modelo un tema y un conjunto de fuentes, y `dsh-research-report` vincula cada claim a instantáneas de evidencia inmutables, comprueba números y citas byte a byte y sella el resultado en un directorio de informe versionado que cualquiera puede reverificar de forma independiente. Por defecto el directorio contiene `report.md`, `manifest.json`, los diarios de auditoría y el texto de la evidencia vinculada en `evidence/<sha256>`; `manifest.files` lista todos los archivos sellados y `dsh-research-verify` puede recalcular y re-comprobar los claims sin montar el plugin ni el ledger del workspace. No incluye un bucle de deep-research: la recuperación pasa por `ctx.web`, las ejecuciones largas por `ctx.jobs`, y la planificación y la síntesis quedan en el modelo o en un plugin upstream.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-light.svg" width="100%" alt="dsh-research-report: panel 1, el libro de evidencias direccionado por contenido (captura, sha256, instantánea de objetos, cuatro diarios JSONL); panel 2, el peine de veredictos por claim (integridad, vínculo, localización literal; cinco veredictos, gana la primera coincidencia y se escribe de vuelta al libro); panel 3, el directorio de informe sellado (report.md y los dos diarios de auditoría se pliegan en manifest.json, cuyo SHA-256 es el sello); la franja inferior es el binario autónomo dsh-research-verify">
</picture>

![dsh-research-report: mockup ilustrativo (salida real renderizada) de terminal](https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-demo.gif)

*Mockup ilustrativo: fotogramas animados renderizados a partir de la salida real del comando en este repositorio (no es una captura de pantalla).*

## Instalación en tres pasos

1. **Instalar** (elige un canal):

   ```sh
   # canal npm (versiones publicadas)
   dsh plugin --profile web add dsh-research-report
   # canal git (último main; equivale a git+https://github.com/PerryLink/dsh-research-report.git)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   # canal tarball: pnpm pack en este repositorio y luego
   dsh plugin --profile web add ./dsh-research-report-<version>.tgz
   ```

   Ambos canales en línea instalan la fila del bundle (ver [`cordis.patch.yml`](cordis.patch.yml)) en la pila `dsh.profile.bundles` del perfil; **reinicia para que surta efecto**.

2. **Configuración mínima** (los valores por defecto ya sirven; las raíces relativas se resuelven contra el workspace de la sesión):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verificar que está montado**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   ```

   Después ejecuta el circuito mínimo en una sesión y revisa el sello con la CLI:

   ```text
   evidence_add({ origin: "docs/market.md", title: "Market snapshot" })   # → ev-1a2b3c4d5e6f
   research_report({ topic: "...", sections: [...], claims: [...], evidenceRefs: ["ev-1a2b…"] })
   ledger_query({ claimId: "c1" })                                        # vínculos + veredicto
   ```

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   ```

**Desinstalar**: `dsh plugin --profile web remove dsh-research-report` (o elimina la fila del patch del perfil).

<details>
<summary>Instalar desde el mercado de DSH Desktop</summary>

Todos los plugins de PerryLink aparecen en el mercado integrado de DSH Desktop: **Mercado → Fuentes → Añadir fuente → pegar** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ seleccionar**. La instalación sigue requiriendo la verificación de identidad npm del mercado y tu confirmación.

</details>

## Capacidades clave

Cuatro cosas sostienen la confianza: la evidencia es inmutable, las comprobaciones son recalculables, la procedencia se etiqueta con honestidad y las brechas nunca se ocultan.

- **Libro de evidencia (evidence ledger)** — almacén de instantáneas direccionado por contenido (`<ledgerRoot>/objects/<sha256>` + diarios JSONL). El mismo contenido se guarda una sola vez; las instantáneas son inmutables; cada lectura recomputa el hash, de modo que la manipulación o el borrado se detectan en lugar de confiarse.
- **Procedencia honesta** — el `content` aportado por el llamador se registra como `originUnverified`: el libro demuestra que esos bytes no cambiaron, **no** que provengan del `origin` declarado. Los bytes capturados por este paquete (fetch por `ctx.web` o lectura de un archivo del workspace) se registran como `originVerified`. La diferencia aparece en la nota del veredicto, el Apéndice B y la comprobación de máquina; nunca se reetiqueta como fuente verificada.
- **Vínculo claim ↔ evidencia** — los claims se registran con los ids de evidencia en que se apoyan; el libro conserva el vínculo y cada veredicto de verificación (gana el más reciente).
- **Verificación a nivel de byte** — cada número y cada fragmento entrecomillado de un claim debe poder localizarse literalmente en las instantáneas vinculadas. Sin evidencia vinculada, o sin literal comprobable, el claim se marca `unverified`; evidencia vinculada que no puede confirmar ni desmentir los literales citados lo marca `insufficient`; una etiqueta cuyo valor difiere en la instantánea lo marca `disproven`, aunque el valor citado también aparezca en otra etiqueta; instantáneas manipuladas o ausentes lo marcan `contradicted`. Sin semántica, sin embeddings: solo comprobaciones de bytes auditables.
- **Puente numérico opcional** — cuando un claim cita un dataset estructurado del workspace (CSV/JSON) y `dsh-data-quality` está montado, las citas se verifican con tolerancias mediante su contrato congelado `verifyCitations`; una discrepancia del dataset desmiente el claim.
- **Evidencia DOI (sin red)** — los orígenes DOI se validan determinísticamente (estructura `10.xxxx/xxxx`, lista blanca de prefijos y juego de caracteres DOI); los DOI inválidos fallan ruidosamente. Se acepta metadato opcional de revista/año, y `requireJournalMetadata` solo restringe la evidencia DOI académica cuando está habilitado.
- **Informes sellados versionados y autónomos** — `<reportRoot>/<slug(topic)>/<YYYYMMDD-HHmmss>/` contiene `report.md`, `manifest.json`, `verification.jsonl`, `disconfirmation.jsonl` y, por defecto, el texto de la evidencia en `evidence/<sha256>`. El sello es el SHA-256 del manifiesto; el manifiesto lleva el hash del informe, los hashes de la evidencia, los hashes de los diarios y una lista `files` con hash y bytes de cada archivo sellado. El verificador rechaza archivos no registrados salvo los artefactos conocidos posteriores al sello.
- **Reauditoría previa a la entrega e interceptación del sellado** — antes de sellar, cada claim vinculado se re-verifica sin conexión y se registra en `verification.jsonl`; el drift de veredicto, la evidencia vinculada manipulada o ausente, o un fallo de serialización del diario bloquean el sellado (falla ruidosamente, sin tunable).
- **Libro de falsificación** — cada claim contradicho o desmentido se registra en `disconfirmation.jsonl` (claim + referencias de evidencia + motivo) y se lista en el apéndice del registro de falsificación del informe.
- **Conocimiento negativo** — un claim desmentido se recuerda por su hash de contenido (`disproofs.jsonl`); el mismo texto re-reportado contra evidencia sin cambios se fuerza de nuevo a `disproven` y solo se re-verifica cuando la evidencia cambia.
- **Bucle de verificación de solo lectura** — tras sellar, el respaldo determinista `verifySealedReport` (sin red, sin modelo) recalcula el sello y los hashes de auditoría y re-comprueba cada claim, escribiendo la sección de comprobación de máquina en `verifier-note.md`; con `ctx.jobs` montado también se lanza un trabajo de verificación de solo lectura que repite la misma comprobación determinista (no es una revisión del modelo).
- **Evidencia anclada a sesión** — con `sessionRef` (`sessionId` + `eventRange`), omitir `content` hace que el opcional `ctx.sessionQuery` resuelva el rango en una proyección de texto determinista y versionada; el contenido inline debe aparecer literalmente en esa proyección. Sin `sessionQuery`, se exige contenido inline y el ancla queda honestamente `unverified` para revisión manual.
- **Raíces por sesión** — `ledgerRoot`/`reportRoot` relativos se resuelven contra el workspace de la sesión llamante en cada llamada; Desktop y múltiples workspaces no comparten un ledger de perfil.
- **Claims estructurados, archivos fuente, firma externa y advisory** — anotaciones opcionales `quantity`/`range`/`relation`/`derived`; preservación de bytes originales de `sourceFile` en el ledger con proyección de texto obligatoria; atestación Ed25519 detached opcional (`signature.json`) verificable con `--public-key`; revisión advisory no autoritativa opcional en `advisory-review.json` que nunca altera el sello ni el `ok`.
- **Superficies humanas y de navegador** — `/research-report list|latest|verify|trail` a través de `ctx.commands` opcional, y una tarjeta de resultado opcional en `client.js` para `research_report`.
- **Brechas honestas** — los claims no verificados, insuficientes, contradichos o desmentidos conservan una marca visible en el cuerpo del informe y se listan en el Apéndice A. Nada se aprueba en silencio.
- **Sin bucle de deep-research** — la orquestación de recuperación se reutiliza deliberadamente: `ctx.web` para buscar/descargar, `ctx.jobs` para trabajos largos. La planificación y la síntesis quedan en el modelo (o en un plugin upstream).

### Superficie de herramientas

- **`evidence_add({ origin, content?, title?, sessionRef?, sourceFile? })`** — registra una instantánea de evidencia. Con `content` el texto se guarda tal cual y se marca `originUnverified`; sin él, un origen URL se descarga mediante `ctx.web`, una ruta relativa del workspace se lee del disco (las lecturas nunca escapan del workspace) o un `sessionRef` se proyecta mediante `ctx.sessionQuery`. `sourceFile` preserva además los bytes originales en el CAS de blobs del ledger y exige una proyección de texto. Devuelve id, hash SHA-256, procedencia, metadatos de source-file y estado del ancla.
- **`research_report({ topic, title?, sections, claims, evidenceRefs, gather?, depth?, background? })`** — ensambla y sella un informe: valida, verifica cada claim, renderiza `report.md` con marcas visibles y referencias inline de claim/evidencia, escribe el manifiesto + lista de archivos y devuelve el hash del sello. Los claims aceptan anotaciones estructuradas opcionales. `gather: true` ejecuta UNA ronda de búsqueda sobre `ctx.web` y devuelve evidencia candidata más una lista explícita de brechas; nunca ensambla automáticamente. `background: true` devuelve `{ kind: 'background', jobId }` mediante `ctx.jobs`.
- **`ledger_query({ claimId? | evidenceId? })`** — consultas de solo lectura de vínculos y veredictos; la evidencia se re-hashea al leer, de modo que una instantánea manipulada o ausente se reporta explícitamente. Sin id, devuelve un resumen del libro.
- **`ctx.researchReport.assemble(request)`** — la superficie de servicio congelada para plugins hermanos (ver `src/service.ts`; protegida byte a byte por [`scripts/verify-frozen-contract.mjs`](scripts/verify-frozen-contract.mjs)).
- **`/research-report list|latest|verify|trail`** — entrada humana opcional (sin turno de modelo) sobre el report root y el ledger de la sesión. Los métodos aditivos del provider (`addEvidence`, `verifyClaim`, `getEvidence`, `readEvidenceContent`, `getClaim`, `listEvidence`, `listClaims`, `summarize`) aceptan un `Session` opcional y reportan `apiVersion: 2` para esa superficie aditiva.

### Ejemplos

Son los puntos de entrada reales del plugin; instala una vez y llama a uno.

**Ejemplo detallado**

**Comando**

~~~sh
research_report({
  topic: "示例行业概览",
  sections: [{ heading: "市场规模", paragraphs: [{ text: "2025 年全球示例行业市场规模为 1,280 亿元。", claimIds: ["c1"] }] }],
  claims: [{ id: "c1", text: "市场规模为 1,280 亿元", evidenceIds: ["ev-5dc0a84d0e48"] }],
  evidenceRefs: ["ev-5dc0a84d0e48", "ev-c6cf024e0916", "ev-61f8f4533cb7"]
})
~~~

**Salida**

~~~text
report sealed: /tmp/rr-test-4U2mlF/reports/示例行业概览/20261019-124904
seal (sha256 of manifest.json): 5c85c97597096ced281ca191d7abaaf7434f18b397d35ac81c31aa364a3b12f9
claims: 1 verified / 0 unverified / 0 contradicted / 0 insufficient / 0 disproven (of 1); evidence bound: 3
~~~

*Observed from `README.md:112-118,150; test/index.spec.ts:166-177; src/tools/research-report.ts:170-175`*

**Rama de fallo**

**Entrada**

~~~text
{"topic":"probe","sections":[{"heading":"Growth","paragraphs":[{"text":"Growth was 42%.","claimIds":["c1"]}]}],"claims":[{"id":"c1","text":"Growth was 42%.","evidenceIds":[]}]}
~~~

**Salida**

~~~text
edge-case (no throw): isError=false; kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; counts={"verified":0,"unverified":1,"contradicted":0,"insufficient":0,"disproven":0}; evidenceCount=0; report.md marker=Growth was 42%. [未核实]
~~~

*Observed from `plugins/dsh-research-report/src/verify.ts:173-175 (unverified verdict); plugins/dsh-research-report/src/assemble.ts:209-220 (visible mark); plugins/dsh-research-report/README.md:87 (honest gaps); exercised through plugins/dsh-research-report/test/harness.ts`*

**Ejemplos breves**: `research_report` · `ledger_query`

### CLI dsh-research-verify

El binario independiente (empaquetado como `lib/cli.js`, con cero importaciones de `@deepseek-ai`) audita cualquier directorio de informe sellado sin montar el plugin:

```sh
dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json|sarif]
```

- `--report <dir>` — el directorio del informe sellado (`manifest.json` + `report.md` + los diarios + el paquete `evidence/` por defecto; opcionalmente `verifier-note.md`, `signature.json`, `advisory-review.json`).
- `--seal <sha256>` — el hash de sello esperado contra el que comparar el hash del manifiesto recalculado. Omitido = se informa el hash recalculado sin comparación.
- `--ledger <dir>` — la raíz del libro de evidencia (`objects/<sha256>` + `index.jsonl` + `blobs/<sha256>`). Los informes autónomos re-chequean claims sin él; hace falta para informes heredados/solo-hash y para comprobar blobs de fuente. Omitido y no autónomo = las re-comprobaciones se saltan honestamente.
- `--public-key <pem>` — verifica la atestación Ed25519 `signature.json` sobre los bytes exactos del manifiesto. Los resultados de firma/advisory se reportan aparte y nunca cambian el `ok` determinista.
- `--format` — `json` (por defecto) o `sarif` (SARIF 2.1.0).

Recalcula el hash del sello (SHA-256 de `manifest.json`), los hashes de `report.md` y diarios, la lista de archivos del manifiesto y la comprobación byte a byte + integridad de cada claim; sale con código distinto de cero cuando falla cualquier comprobación determinista ejecutada. Las salidas JSON y SARIF también listan evidencia `originUnverified`, archivos no registrados, problemas de source blobs y resúmenes separados de firma/advisory. Las mismas funciones `verifySealedReport` / `buildVerificationReport` / `renderSarif` / `renderVerificationJson` se exportan para uso como biblioteca.

## Configuración

Todos los ajustes son campos `Config` de Schemastery; los valores inválidos fallan ruidosamente al cargar el perfil. Las raíces relativas `ledgerRoot`/`reportRoot` se resuelven contra el workspace de la sesión llamante en cada llamada (con el cwd de lanzamiento como reserva); las raíces absolutas siguen siendo del host. `cordis.patch.yml` documenta cada clave en línea.

Claves más usadas:

| Clave | Predeterminado | Significado |
| --- | --- | --- |
| `enabled` | `true` | Interruptor maestro; `false` no monta nada. |
| `ledgerRoot` | `.research-ledger` | Directorio del libro de evidencia (objetos + diarios JSONL). |
| `reportRoot` | `research-reports` | Raíz de informes sellados (versionados por tema y marca de tiempo). |
| `workspaceRoot` | *(directorio de trabajo de la sesión del host)* | Raíz para la evidencia por ruta; por defecto el directorio de la sesión y luego el cwd del harness. |
| `maxEvidenceBytes` | `2097152` | Tope duro de bytes UTF-8 por instantánea de evidencia. |
| `maxEvidencePerReport` | `200` | Tope duro de evidencias vinculadas a un informe. |
| `includeEvidence` | `bound` | Copia el texto de la evidencia vinculada a `evidence/<sha256>` en el informe sellado; `none` deja solo hashes. |

<details>
<summary>Tabla de configuración completa (16 claves)</summary>

| Clave | Predeterminado | Significado |
| --- | --- | --- |
| `enabled` | `true` | Interruptor maestro; `false` no monta nada. |
| `ledgerRoot` | `.research-ledger` | Directorio del libro de evidencia (objetos + diarios JSONL). |
| `reportRoot` | `research-reports` | Raíz de informes sellados (versionados por tema y marca de tiempo). |
| `workspaceRoot` | *(directorio de trabajo de la sesión del host)* | Raíz para la evidencia por ruta; por defecto el directorio de la sesión y luego el cwd del harness. |
| `maxEvidenceBytes` | `2097152` | Tope duro de bytes UTF-8 por instantánea de evidencia. |
| `maxEvidencePerReport` | `200` | Tope duro de evidencias vinculadas a un informe. |
| `fetchTimeoutMs` | `20000` | Plazo (ms) de cada `ctx.web` fetch durante la captura. |
| `requireJournalMetadata` | `false` | Cuando es true, la evidencia de tipo DOI debe llevar nombre de revista y año de publicación al registrarse (si no, falla ruidosamente). |
| `includeEvidence` | `bound` | Copia el texto de la evidencia vinculada a `evidence/<sha256>` en el informe sellado; `none` deja solo hashes. |
| `maxBundleBytes` | `67108864` | Tope duro de bytes sellados por informe (incluida la evidencia empaquetada). |
| `maxSourceFileBytes` | `16777216` | Tope duro de bytes de un sourceFile original preservado. |
| `signingKeyPath` | `""` (o `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH`) | Clave privada Ed25519 PEM opcional; al sellar escribe `signature.json` detached. La clave nunca se copia al informe. |
| `advisoryEnabled` | `false` | Revisión de modelo opcional y no autoritativa; escribe `advisory-review.json` y envía el informe por `ctx.llm`. |
| `advisoryTimeoutMs` | `60000` | Plazo (ms) de una llamada advisory al modelo. |
| `advisoryMaxInputBytes` | `65536` | Tope de bytes del prompt advisory. |
| `advisoryMaxOutputTokens` | `512` | Tope de tokens de salida por llamada advisory. |

</details>

Ejemplo de override en el patch del perfil:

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
<summary>¿Dónde viven realmente el libro y los informes? ¿Qué pasa si los borro?</summary>

Ambos están bajo las raíces configuradas: `ledgerRoot` (por defecto `.research-ledger`) y `reportRoot` (por defecto `research-reports`), resueltas contra el workspace de la sesión llamante en cada llamada cuando son relativas. Las instantáneas están direccionadas por contenido y son inmutables, y el mismo contenido se guarda una sola vez; si borras o reescribes un objeto, la comprobación de hash de la siguiente lectura falla, los claims vinculados se verifican como `contradicted` y `ledger_query` informa `integrity: missing`/`tampered`; nada se da por bueno en silencio.

</details>

<details>
<summary>¿Qué pasa sin un proveedor de fetch? ¿Degrada en silencio?</summary>

Nunca en silencio. El `dsh-base` distribuido monta `web-fetch-http` (`fetchProvider: http`); si una composición no tiene un proveedor de fetch usable, la captura por URL sigue fallando ruidosamente (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`). El proveedor HTTP por defecto no restringe destinos privados: los despliegues que lo necesiten deben usar confinamiento de red o una política `tools/pre-execute` que cubra `evidence_add` y `research_report`, no solo `web_fetch`. El `gather` basado en búsqueda lista las fuentes no capturadas en la lista de brechas y nunca fabrica evidencia ni ensambla un informe automáticamente.

</details>

<details>
<summary>¿Entra en conflicto con dsh-data-quality?</summary>

No. `ctx.dataQuality` es opcional y se consulta con `ctx.get` en tiempo de llamada; nunca se inyecta. Cuando está presente cruza las citas de datasets mediante su contrato congelado `verifyCitations`; cuando falta, esa ruta se omite honestamente. Este plugin no registra ningún listener waterfall.

</details>

<details>
<summary>¿Cuánto cuesta en rendimiento?</summary>

La verificación determinista es puro trabajo de bytes: sin red, sin llamadas al modelo, lineal en el número de literales numéricos y entrecomillados de un claim y en el tamaño de las instantáneas vinculadas. La reauditoría previa al sellado es el mismo trabajo determinista repetido. La captura de evidencia está acotada por `fetchTimeoutMs` (20000 ms por defecto); los informes largos pueden ejecutarse con `background: true` sobre `ctx.jobs`. La revisión advisory opcional (apagada por defecto) es la única ruta que llama a un modelo y corre como trabajo separado no autoritativo.

</details>

<details>
<summary>¿Por qué mi claim parafraseado se verifica como unverified?</summary>

Es el diseño a nivel de byte: la comprobación integrada localiza literales numéricos y entrecomillados, y no puede juzgar la equivalencia semántica de una reescritura. Ver la primera entrada de Limitaciones conocidas: auditable antes que ingenioso.

</details>

## Límites de seguridad

- **Anti-manipulación por construcción** — cada lectura de instantánea recalcula SHA-256 contra el índice; una discrepancia hace que los claims vinculados se verifiquen como `contradicted` y `ledger_query` informe `integrity: tampered`/`missing`.
- **Límite de procedencia** — el direccionamiento por contenido demuestra «estos bytes no cambiaron», no «estos bytes vienen de este `origin`». Solo los bytes capturados por este paquete (fetch de ctx.web o lectura del workspace) son `originVerified`; el contenido en línea es `originUnverified` y se etiqueta así en el veredicto, el apéndice y la comprobación de máquina. No debe leerse como fuente verificada.
- **Confinamiento al workspace** — las lecturas locales de evidencia se resuelven contra la raíz del workspace y rechazan escapes (ambos lados pasan por `path.resolve` antes de comparar).
- **Configuración que falla ruidosamente** — los límites inválidos lanzan al montar; las referencias a claims no registrados, los ids de evidencia desconocidos y los conflictos id/contenido lanzan al ensamblar.
- **Sin manejo de credenciales, sin red oculta** — la captura por URL pasa por `ctx.web`; la revisión advisory opcional usa la ruta `ctx.llm` ya configurada y solo envía el borrador/claims cuando se habilita explícitamente. El proveedor HTTP por defecto de DSH no restringe loopback, redes privadas ni metadatos de nube; para limitarlos usa confinamiento de red o una política `tools/pre-execute` que cubra `evidence_add` y `research_report`, no solo `web_fetch`.
- **Registros reversibles** — cada contribución pasa por `ctx.effect()` / `register()`, de modo que la desinstalación y la recarga en caliente quedan limpias.

## Permisos y datos

`dsh-research-report` solo consume seams públicos: `ctx.tools`, `ctx.systemPrompt` y, opcionalmente, `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` / `ctx.workingDirectory` / `ctx.agents` (consultados con `ctx.get` en tiempo de llamada, nunca inyectados). Solo escribe dentro de las raíces configuradas del libro y de los informes (las relativas se resuelven por sesión), lee archivos del workspace solo dentro del workspace, llega a la red por el seam web y la única llamada a modelo es la revisión advisory explícita por `ctx.llm`. Las instantáneas, source blobs y registros de claims son inmutables; los veredictos solo se añaden.

- **Permisos declarados en el manifiesto**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none` (ver el bloque `dshWorkshop` de `package.json`).
- **Eventos de sesión**: el plugin declara `research-report/evidence`, `research-report/verify` y `research-report/seal`, pero la persistencia de DSH solo conoce su conjunto de eventos generado en el repositorio y no ofrece registro de nombres de eventos externos. Los diarios del libro son el único registro durable autoritativo (ver Limitaciones conocidas).
- **Telemetría**: ninguna. El plugin no añade analítica, no tiene cuenta alojada y no envía datos a PerryLink (véase [PRIVACY.md](PRIVACY.md)).

## Limitaciones conocidas

- **A nivel de byte, no semántico** — la comprobación integrada localiza literales numéricos y entrecomillados de forma literal; los claims parafraseados sin un literal comprobable se verifican como `unverified`, y una etiqueta cuyo valor difiere en la instantánea se lee como `disproven`, aunque el número citado también aparezca bajo otra etiqueta. Es una elección deliberada de la v1 (auditable antes que ingenioso).
- **La verdad del origen no se reconstruye offline** — la evidencia `originUnverified` solo demuestra que sus bytes no cambiaron. `originVerified` debe establecerse en el primer registro mediante un fetch de ctx.web o una lectura del workspace; volver a registrar el mismo contenido reutiliza el registro existente (una captura posterior no actualiza la marca en silencio).
- **El sello es autoemitido salvo que distribuyas una clave pública externa.** `sealHash` es solo el SHA-256 de `manifest.json`: demuestra que el manifiesto y los archivos sellados listados no cambiaron, no quién lo selló ni cuándo. La firma Ed25519 opcional `signature.json` vincula los bytes del manifiesto a una clave configurada, pero solo es un ancla externa si la clave pública llega al verificador por un canal independiente. Marcas de tiempo de terceros y registros de transparencia quedan fuera de alcance; pasa `--seal` y/o `--public-key` desde un canal independiente.
- **Los artefactos posteriores al sello quedan fuera del sello** — `verifier-note.md`, `signature.json` y `advisory-review.json` se escriben o añaden después de sellar; la lista del manifiesto exige todos los archivos sellados y rechaza los no registrados, salvo esos artefactos conocidos. Los hallazgos advisory son opinión del modelo y nunca cambian el veredicto, el manifiesto ni `ok`.
- **Los informes con cero claims se verifican de forma vacua.** El verificador solo rechequea los claims presentes; un informe sellado sin claims reporta `claimsChecked: 0` y puede aun devolver `ok: true` cuando los hashes y las secciones coinciden. Trata `claimsChecked: 0` como «no se comprobó nada», no como garantía positiva; sin un sello esperado de confianza independiente no se detecta una reescritura autoconsistente.
- **Los eventos de sesión externos nunca llegan al log del host** — `KNOWN_SESSION_EVENT_TYPES` de DSH 0.3.0-rc.4 solo contiene tipos del repositorio; los eventos de plugins downstream quedan fuera por construcción, el registro de nombres de eventos fue rechazado y el `appendPluginRecord` interno está restringido a paquetes experimentales del repositorio. Por eso los eventos `research-report/*` no persisten en una instalación externa normal; los diarios del libro son siempre la fuente durable de verdad.
- **El proveedor HTTP por defecto no restringe objetivos privados** — el `dsh-base` distribuido monta `web-fetch-http`, cuyo proveedor HTTP alcanza loopback, redes privadas y metadatos de nube; limitarlo requiere confinamiento de red o una política `tools/pre-execute` que cubra `evidence_add` y `research_report`.
- **Execution host local only** — las cuatro herramientas de archivos omiten `host` a propósito, así que el pipeline de herramientas de DSH rechaza un target remoto antes del despacho; una llamada de servicio/comando que observa una selección remota falla con `REMOTE_HOST_UNSUPPORTED`. El plugin no escribe ledgers ni informes en una máquina remota.
- **Los servicios opcionales cambian la superficie** — los anclajes de sesión requieren `ctx.sessionQuery`; `/research-report` requiere `ctx.commands`; la revisión advisory requiere `ctx.llm` + `ctx.jobs` y una ruta de modelo capturada. Su ausencia falla cerrada o produce un archivo advisory skipped explícito.
- **Los source blobs preservados viven en el ledger** — los bytes de `sourceFile` están en `<ledgerRoot>/blobs/<sha256>` y por defecto no se copian al directorio del informe; los claims siguen vinculando la proyección de texto obligatoria. No hay extractor de texto integrado para PDF/Office/imágenes: la proyección la aporta el llamador.

## Interoperabilidad con otros plugins DSH

Este plugin no compite estructuralmente por los recursos de otro plugin:

- **Una sola clave de servicio, `ctx.researchReport`** — la aporta la Service Definition de `src/service.ts`; no se registra una segunda clave de servicio.
- **Sin listeners waterfall** — el plugin no registra ningún listener `ctx.on()`, así que no participa en ninguna cadena de eventos sensible al orden; si algún día se añade uno, la rama de allow/passthrough DEBE llamar a `next()`.
- **Sin rutas HTTP; una tarjeta de resultado de navegador opcional** — el repositorio no tiene prefijo `webServer`. `client.js` es un módulo de cliente DSH opcional que solo registra la tarjeta `tool.call.toolview` para `research_report`; no añade rutas de servidor ni herramientas de agente.
- **La capa de patch solo inserta su propia fila** — el patch del bundle inserta `dsh-research-report` y nunca sobrescribe el `config` de una fila integrada.
- **Los hermanos opcionales se consultan bajo demanda** — `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` se resuelven con `ctx.get` en tiempo de llamada; cuando faltan, la ruta afectada falla ruidosamente o escribe un archivo advisory/estado skipped explícito en lugar de tomar otro camino en silencio.
- **Los contratos congelados tienen puerta** — `ctx.researchReport.assemble` (`src/service.ts`) y `CitationCheck*` (`src/verify.ts`) son bloques congelados byte a byte compartidos con plugins hermanos, y `scripts/verify-frozen-contract.mjs` vigila la deriva en CI.

## Compatibilidad

| Superficie | Estado |
| --- | --- |
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (verificado 2026-12-18); `engines.dsh`: `>=0.2.2-0 <0.4.0-0`; los rangos de peers DSH están en `package.json`. |
| Node | `^24.22.3 \|\| >=26.13.1`, solo ESM (`"type": "module"`) |
| Plataformas | Dondequiera que corra DSH (herramientas host + tarjeta de navegador opcional; red por `ctx.web` y advisory opcional por `ctx.llm`) |
| Modelo | Modelos de texto totalmente soportados; la verificación determinista es comparación de bytes y no necesita modelo. La revisión advisory opcional usa la ruta de modelo capturada de la sesión. |

Dependencias peer: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.5-alpha.1 || ~3.20.0-alpha.3`, y `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-system-prompt`, `@deepseek-ai/dsh-web`, `@deepseek-ai/dsh-jobs` y el opcional `@deepseek-ai/dsh-commands` (rangos en `package.json`). Hermanos opcionales (nunca obligatorios): `ctx.web` para captura, `ctx.jobs` para trabajos, `ctx.commands` para `/research-report`, `ctx.sessionQuery` para anclajes, `ctx.llm` para advisory, `ctx.dataQuality` para cruce de citas.

Nota de historial de versiones: npm omitió `0.4.8`–`0.4.12` mientras existían tags/releases en GitHub; esas versiones no se republican retroactivamente. `0.5.0` fue la versión de funciones P0–P3; `0.5.5` es la versión actual.

## Ecosistema y calidad

- [Espejo en Gitee](https://gitee.com/perrylink/dsh-research-report) (espejo sincronizado; GitHub es el canónico)
- [Página del plugin en dshfind](https://dshfind.com/plugins/PerryLink/dsh-research-report) (instalaciones y ranking)
- [Informe OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) (impulsado por [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [Informe de verificación de dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章)
- [DSH Market](https://dsh.market/) (listado)
- **Canal de la tienda 1024**: `npm i -g dsh1024` una vez y luego `dsh1024 plugin --profile web add dsh-research-report` (cuenta para el ranking de instalaciones de [deepseek1024.com](https://deepseek1024.com))
- [Base de conocimiento del ecosistema](https://perrylink.github.io/dsh-plugin-guide/): datos medidos, no marketing: guía de desarrollo de plugins · datos de selección · criterios de mantenimiento

## Desarrollo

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

- `typecheck` resuelve `@deepseek-ai/*` con los peers 0.3.0-rc.4 instalados; `typecheck:ci` quita `skipLibCheck` y habilita `verbatimModuleSyntax` contra los tipos publicados. Ambos deben mantenerse en verde.
- Las pruebas usan los `Context`/`Session`/`ToolRuntime`/`LocalJobRegistry`/`WebRuntime` reales de los peers 0.3.0-rc.4; solo los backends de red son proveedores scriptados registrados en los registros reales de `ctx.web`.
- Release: `node scripts/release.mjs <x.y.z>` (bump, sella CHANGELOG, re-ejecuta la puerta, commit + tag; nunca hace push).

El hero del README es ahora una **captura real de la tarjeta de resultado de la herramienta**, `docs/assets/dsh-research-report-tool-card-2026-12-13.png`: `research_report` se ejecutó de verdad sobre el fixture `fixtures/market-size.md` del repositorio (la instantánea de prueba ficticia) (ejecución local de `tool.execute()` + `tool.output.render()`; las entradas y respuestas de los proveedores vienen de fixtures del repositorio o recursos incluidos, y la construcción de la entrada está registrada en el `capture.json` contiguo); su salida se convirtió con `make-session.mjs` en una sesión fixture v4 validada por el host, la renderizó la interfaz web de DSH dsh-v0.3.0-rc.1 en un `DSH_HOME` aislado y se capturó con Playwright (2026-12-13; tubería de captura: [`00-live/fleet-2026-12-13/assets/toolview-capture/README.md`](https://github.com/PerryLink/deepseek-community-hub/blob/main/00-live/fleet-2026-12-13/assets/toolview-capture/README.md)). Los banners hero antiguos generados, el diagrama de flujo y las imágenes de demostración permanecen en `docs/assets/` para enlaces externos y siguen siendo mockups ilustrativos.

- Las imágenes del README se generan programáticamente con [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Python + Pillow): la banda ráster es `docs/assets/dsh-research-report-hero-{zh,en}-{light,dark}.webp` (1440×576) y el diagrama de estructura SVG escrito a mano es `docs/assets/dsh-research-report-flow-v5-{light,dark}.svg` (1100×660), seguros de re-ejecutar y compartidos por los cinco idiomas.

Estructura de directorios:

| Ruta | Contenido |
| --- | --- |
| `src/index.ts` | Contrato function-plugin (`name`/`inject`/`Config`/`apply`, sin default export) |
| `src/service.ts` | Service Definition de `ctx.researchReport` + el bloque de contrato `assemble` congelado byte a byte |
| `src/ledger.ts` | El libro de evidencia direccionado por contenido (objetos + diarios JSONL, re-hash al leer) |
| `src/verify.ts` | El comprobador a nivel de byte + los tipos puente `CitationCheck*` congelados |
| `src/assemble.ts` | Ensamblado puro: validación de la petición, render de `report.md`, `manifest.json` determinista, sello |
| `src/gather.ts` | Captura (`ctx.web` / archivos del workspace) y la ronda de candidatos `gather` |
| `src/tools/` | Los tres consumidores: `evidence_add`, `research_report`, `ledger_query` |
| `test/` | vitest sobre el runtime real del host; solo los backends de red son proveedores scriptados |
| `fixtures/` | Tres documentos locales que cubren el flujo evidence → seal → tamper → contradicted |

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `cordis`, `research`, `evidence-ledger`, `verifiable-report`, `audit`, `citation-verification`

## Familia y agradecimientos

Este proyecto forma parte de la familia de plugins de DeepSeek Harness de [PerryLink](https://github.com/PerryLink) (todos Apache-2.0). Si te resulta útil, **una estrella ayuda a que la siguiente persona lo encuentre**; no desbloquea nada.

- [@PerryLink](https://github.com/PerryLink) — autor original y mantenedor: arquitectura del plugin, libro de evidencia, verificación a nivel de byte, informes sellados, documentación en cinco idiomas, CI y automatización de releases.

<details>
<summary>Expandir todos los plugins</summary>

| Plugin | Estado |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** |  |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 CONGELADO — ver el README del repositorio |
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
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 CONGELADO — ver el README del repositorio |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** |  |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRADO — ver el README del repositorio |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## Licencia

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-research-report contributors

<p align="center"><sub>Apache-2.0 · Plugin de la comunidad, no afiliado a DeepSeek.</sub></p>
