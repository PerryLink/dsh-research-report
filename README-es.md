# dsh-research-report

[![npm version](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI status](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)

**Entrega un informe en el que cada afirmación puede volver a verificarse sin conexión en cualquier máquina: cambia un solo byte en cualquier archivo sellado y el sello SHA-256 de `manifest.json` se rompe.**

Un motor de informes de investigación verificables para DeepSeek Harness: vincula cada afirmación a instantáneas de evidencia inmutables direccionadas por contenido, verifica cifras y citas byte por byte y sella el resultado en un directorio de informe versionado y autosuficiente sellado mediante el SHA-256 de `manifest.json`.

<!-- automd:compat -->
> Compatibilidad: DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · Licencia `Apache-2.0` · Última verificación `dsh-v0.4.0-rc.1` (2026-12-24)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **28,227** (2026-08-19 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-research-report); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![Captura real de la tarjeta de herramienta dsh-research-report en DeepSeek Harness Web UI mostrando la entrada de research_report y la salida del informe sellado](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

*Captura real (2026-12-13, DSH `dsh-v0.3.0-rc.1` Web UI): tarjeta real de la herramienta `research_report` sobre `fixtures/market-size.md` devolviendo `report sealed`, el sello SHA-256 de `manifest.json`, 1 afirmación verificada y 1 instantánea de evidencia inmutable.*

*Plugin comunitario, sin afiliación con DeepSeek. Repositorio canónico: <https://github.com/PerryLink/dsh-research-report> ([espejo en Gitee](https://gitee.com/perrylink/dsh-research-report)).*

## Qué es

Dado un tema y sus fuentes, `dsh-research-report` vincula cada afirmación a instantáneas de evidencia inmutables, verifica cifras y citas byte por byte y sella un directorio de informe versionado. De forma predeterminada, cada informe empaqueta `report.md`, `manifest.json`, registros de auditoría y bytes de evidencia vinculados en `evidence/<sha256>` para que cualquiera pueda auditarlo sin conexión con `dsh-research-verify` sin montar el plugin. La recuperación y ejecución en segundo plano reutilizan `ctx.web` y `ctx.jobs` del host.

![Diagrama de arquitectura de dsh-research-report mostrando el libro mayor de evidencia direccionado por contenido, verificador de cinco estados, manifiesto sellado y CLI offline dsh-research-verify](docs/assets/dsh-research-report-flow-v5-light.svg)

*Arquitectura: libro mayor de evidencia direccionado por contenido (instantáneas SHA-256 + cuatro registros JSONL) → verificador de cinco estados por afirmación → directorio de informe sellado versionado, auditado sin conexión por `dsh-research-verify`.*

## Inicio rápido

1. **Instalación** (se recomienda npm; reinicia el perfil para activarlo):

   ```sh
   # Canal npm (recomendado)
   dsh plugin --profile web add dsh-research-report
   # Canal git (última rama main)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   ```

2. **Configuración mínima** (funciona de inmediato; las rutas relativas se resuelven respecto al espacio de trabajo activo de la sesión):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verificación y desinstalación**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   # Windows PowerShell
   dsh --profile web --dump-config | Select-String dsh-research-report
   # Verificación de sello sin conexión:
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # Desinstalación: dsh plugin --profile web remove dsh-research-report
   ```

### Sobrecarga en tiempo de ejecución y resumen de permisos

| Dimensión | Detalles |
|---|---|
| Superficies montadas | 4 herramientas (`evidence_add`, `research_report`, `ledger_query`, `research_trail`), servicio `ctx.researchReport`, CLI independiente `dsh-research-verify` y tarjeta Web |
| Permisos declarados | `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`; cero binarios nativos |
| Red y telemetría | Descargas públicas mediante `ctx.web`; revisión consultiva opcional (desactivada por defecto) vía `ctx.llm`; verificación de DOI y sello sin red; cero telemetría — consulta [PRIVACY.md](PRIVACY.md) |
| Rendimiento y coste | Las comprobaciones byte a byte, el libro mayor de refutación y la reauditoría previa al sellado son puramente locales y deterministas, sin llamadas extra al modelo por defecto |

### Instalar desde DSH Desktop Market

Explora todos los plugins de PerryLink en DSH Desktop Market: **Market → Sources → Add Source → pega** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ Select**. La instalación sigue pasando por la verificación de identidad de npm y tu confirmación.

## Capacidades principales

- **Libro mayor de evidencia direccionado por contenido**: almacena instantáneas inmutables en `<ledgerRoot>/objects/<sha256>` con registros JSONL; cada lectura recalcula los hashes para que manipulaciones o ausencias aparezcan como `contradicted`.
- **Procedencia honesta del origen**: los bytes obtenidos mediante `ctx.web` o archivos del espacio de trabajo se etiquetan como `originVerified`; el `content` en línea se etiqueta como `originUnverified` en veredictos, apéndices y comprobaciones automáticas.
- **Verificación byte a byte en cinco estados**: compara cifras y subcadenas citadas literalmente contra las instantáneas vinculadas para emitir `verified`, `unverified`, `insufficient`, `disproven` o `contradicted`, conservando marcadores explícitos en `report.md`.
- **Reauditoría previa al sellado y conocimiento negativo**: vuelve a verificar cada afirmación vinculada antes de sellar y aborta si hay desviación o manipulación; las afirmaciones refutadas pasan a `disconfirmation.jsonl` y `disproofs.jsonl`, forzando a que afirmaciones idénticas vuelvan a `disproven` hasta que cambie la evidencia.
- **Paquetes sellados autosuficientes y firma opcional**: escribe `report.md`, `manifest.json`, registros de auditoría y `evidence/<sha256>` por defecto, con firma separada opcional Ed25519 `signature.json`, anotaciones estructuradas, CAS de blobs `sourceFile`, evidencia anclada a sesión (`ctx.sessionQuery`), comprobación de sintaxis DOI sin red y `advisory-review.json` no autoritativo.

### Herramientas y CLI

| Superficie | Tipo | Descripción |
|---|---|---|
| `evidence_add` | Herramienta | Registra evidencia desde URL, archivo del espacio de trabajo, texto en línea, `sessionRef` o `sourceFile` |
| `research_report` | Herramienta | Valida, verifica y sella informes versionados (`gather: true`, `background: true`) |
| `research_trail` | Herramienta | Traza de solo lectura afirmación → evidencia → veredicto e informe de referencias colgantes |
| `ledger_query` | Herramienta | Consulta de solo lectura del libro mayor con recálculo de hashes en vivo |
| `/research-report` | Comando | `list\|latest\|verify\|trail` (requiere `ctx.commands`) |
| `ctx.researchReport` | Servicio | Contrato congelado `assemble` para plugins hermanos más API incremental `apiVersion: 2` |
| `dsh-research-verify` | CLI independiente | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

### Ejemplos

Informe sellado observado (`research_report`):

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

Caso límite (`evidenceIds: []` sella con un marcador explícito de no verificado):

```text
kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; report.md marker=Growth was 42%. [未核实]
```

## Configuración

Todos los ajustes son campos `Config` de Schemastery que fallan explícitamente al cargar si son inválidos. Las rutas relativas `ledgerRoot` y `reportRoot` se resuelven por llamada contra el espacio de trabajo activo de la sesión.

Claves más usadas:

| Clave | Valor predeterminado | Significado |
|---|---|---|
| `enabled` | `true` | Interruptor maestro; `false` no monta ninguna capacidad |
| `ledgerRoot` | `.research-ledger` | Directorio del libro mayor de evidencia (objetos + registros JSONL) |
| `reportRoot` | `research-reports` | Directorio raíz para informes versionados sellados |
| `workspaceRoot` | *(espacio de trabajo de la sesión)* | Raíz del espacio de trabajo para evidencia basada en rutas |
| `maxEvidenceBytes` | `2097152` | Límite estricto de bytes UTF-8 por instantánea de evidencia |
| `maxEvidencePerReport` | `200` | Límite estricto de elementos de evidencia vinculados por informe |
| `includeEvidence` | `bound` | Copia los bytes de evidencia vinculados en `evidence/<sha256>`; `none` guarda solo hashes |

Consulta [docs/configuration.md](docs/configuration.md) para las **16 claves de configuración** (incluidas `signingKeyPath` y `advisory*`) y ejemplos de parches de perfil.

## Preguntas frecuentes

### ¿Dónde se almacenan el libro mayor y los informes, y qué ocurre si se editan los archivos?

Viven en `ledgerRoot` (por defecto `.research-ledger`) y `reportRoot` (por defecto `research-reports`), aislados por espacio de trabajo cuando son relativos. Eliminar o modificar una instantánea falla la verificación de hash en la siguiente lectura, marca las afirmaciones vinculadas como `contradicted` e informa `integrity: missing`/`tampered` en `ledger_query`.

### ¿Qué pasa si no hay un proveedor de descarga configurado?

La obtención de URL falla explícitamente (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`) en lugar de degradarse silenciosamente; `gather` basado en búsqueda registra las fuentes no capturadas como brechas explícitas. Para aislamiento de red privada, aplica aislamiento de red o políticas `tools/pre-execute` que cubran `evidence_add` y `research_report`.

### ¿Entra en conflicto con `dsh-data-quality`?

No. `ctx.dataQuality` es opcional y se resuelve mediante `ctx.get` en tiempo de llamada para verificar citas de conjuntos de datos CSV/JSON mediante su contrato congelado `verifyCitations`; cuando está ausente, esa rama se omite limpiamente.

### ¿Cuál es la sobrecarga de rendimiento?

La verificación determinista y las reauditorías previas al sellado son operaciones locales de bytes sin llamadas a red ni a modelos. Las descargas respetan `fetchTimeoutMs`, los informes largos pueden usar `background: true` y la revisión consultiva opcional está desactivada por defecto.

### ¿Por qué las afirmaciones parafraseadas se marcan como `unverified`?

La comprobación byte a byte verifica intencionalmente cifras literales y subcadenas citadas en lugar de similitud semántica, priorizando la auditabilidad sobre las suposiciones.

## Límites de seguridad

- **Detección de manipulación por diseño**: cada lectura de instantánea recalcula el SHA-256 frente al índice; las discrepancias marcan las afirmaciones vinculadas como `contradicted`.
- **Límite de procedencia de origen**: el direccionamiento por contenido demuestra inmutabilidad, mientras que `originVerified` vs. `originUnverified` distingue explícitamente bytes capturados frente a bytes aportados por el invocador.
- **Contención al espacio de trabajo**: las lecturas de archivos locales resuelven ambos extremos con `path.resolve` y rechazan escapes.
- **Validación estricta**: los límites de configuración inválidos fallan al cargar; referencias de afirmaciones faltantes, IDs de evidencia desconocidos o conflictos fallan al ensamblar.
- **Sin credenciales ni red ocultas**: las URL usan `ctx.web`, la revisión consultiva usa `ctx.llm` solo cuando está activada y las claves privadas de firma nunca entran en los paquetes de informes.
- **Registro reversible**: todas las superficies se registran mediante `ctx.effect()` / `register()` para una descarga limpia.

## Permisos y datos

- **Permisos declarados**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **Almacén autoritativo**: los eventos de sesión de plugins externos no se persisten en DSH `0.4.0-rc.1`; los registros JSONL del libro mayor siguen siendo la única fuente duradera autoritativa.
- **Telemetría**: ninguna. Sin analíticas, cuentas ni transmisión de datos a PerryLink — consulta [PRIVACY.md](PRIVACY.md).

## Limitaciones conocidas

- **Byte a byte, no semántico**: las paráfrasis sin literales verificables reciben `unverified`; los números etiquetados que no coinciden reciben `disproven`.
- **La procedencia del origen no puede elevarse sin conexión**: volver a registrar bytes idénticos reutiliza el registro existente sin cambiar `originUnverified`.
- **Sello autofirmado sin ancla de confianza externa**: `sealHash` es el SHA-256 de `manifest.json`; proporciona `--seal` o una clave pública Ed25519 `--public-key` fuera de banda para confianza externa.
- **Artefactos posteriores al sellado e informes con cero afirmaciones**: `verifier-note.md`, `signature.json` y `advisory-review.json` quedan fuera del manifiesto; los informes con 0 afirmaciones devuelven `claimsChecked: 0` y no constituyen verificación positiva.
- **Solo host de ejecución local y proveedor HTTP predeterminado**: los hosts de ejecución remotos se rechazan (`REMOTE_HOST_UNSUPPORTED`); el proveedor predeterminado `web-fetch-http` no bloquea direcciones privadas sin controles de despliegue.
- **Los blobs sin procesar `sourceFile` permanecen en el libro mayor**: pasa `--ledger` para verificar blobs sin procesar; no incluye extractor integrado de texto PDF/Office/imágenes.

## Interoperabilidad

- **Una sola clave de servicio**: expone únicamente `ctx.researchReport`.
- **Cero listeners en cascada**: no registra listeners `ctx.on()`.
- **Sin rutas HTTP**: el `client.js` opcional registra solo una tarjeta `tool.call.toolview` para `research_report`.
- **Búsquedas opcionales de plugins hermanos y contratos congelados**: `ctx.web`, `ctx.jobs`, `ctx.dataQuality`, `ctx.commands`, `ctx.sessionQuery` y `ctx.llm` se resuelven bajo demanda; `assemble` y `CitationCheck*` están protegidos por `scripts/verify-frozen-contract.mjs`.

## Compatibilidad

| Dimensión | Estado |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (última verificación `dsh-v0.4.0-rc.1`, 2026-12-24) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| Plataforma | Multiplataforma (herramientas del host + tarjeta Web opcional + CLI independiente `dsh-research-verify`) |
| Modelo | La verificación determinista no requiere modelo; la revisión consultiva opcional usa la ruta de sesión capturada |

Nota de versión: npm omitió anteriormente `0.4.8`–`0.4.12`; `0.5.9` es la versión actual.

## Desarrollo y ecosistema

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile && pnpm pack
```

- Espejos y distribución: [Espejo en Gitee](https://gitee.com/perrylink/dsh-research-report) · [página en dshfind](https://dshfind.com/plugins/PerryLink/dsh-research-report) · [DSH Market](https://dsh.market/) · `dsh1024` ([deepseek1024.com](https://deepseek1024.com))
- Calidad y guía: [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) · [dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) · [Ecosystem Field Guide](https://perrylink.github.io/dsh-plugin-guide/)

## Familia y créditos

Parte de la familia de plugins de [PerryLink](https://github.com/PerryLink) para DeepSeek Harness — consulta [docs/family.md](docs/family.md) para el catálogo completo. Creado y mantenido por [@PerryLink](https://github.com/PerryLink). Estrellas, incidencias y pull requests son bienvenidos.

Licenciado bajo [Apache License 2.0](LICENSE).
