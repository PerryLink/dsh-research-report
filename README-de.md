# dsh-research-report

**Liefern Sie Berichte, deren jede Aussage offline auf jedem Rechner nachgeprüft werden kann — wird auch nur ein Byte einer versiegelten Datei geändert, bricht das SHA-256-Siegel von `manifest.json`.**

Verifizierbare Forschungsberichts-Engine für DeepSeek Harness: bindet jede Aussage an inhaltsadressierte, unveränderliche Beweis-Snapshots, prüft Zahlen und Zitate Byte für Byte und versiegelt das Ergebnis in einem eigenständigen, versionierten Berichtsverzeichnis über den SHA-256-Hash von `manifest.json`.

> Kompatibilität: DSH `>=0.4.0-rc.1 <0.5.0-0` (angepasst an `0.4.1-alpha.1` PTC-Standardmodus) · Node `^24.22.3 || >=26.13.1` · Lizenz `Apache-2.0`

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![dsh-research-report Tool-Ergebniskarte](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

### Zuerst ausprobieren

> Registrieren Sie eine lokale Belegdatei mit `evidence_add`, erstellen Sie mit `research_report` einen SHA-256-versiegelten Bericht und prüfen Sie ihn offline mit `dsh-research-verify`.

## Was es ist

Mit Thema und Quellen bindet `dsh-research-report` jede Aussage an unveränderliche Beweis-Snapshots, prüft Zahlen und Zitate Byte für Byte und versiegelt ein versioniertes Berichtsverzeichnis. Standardmäßig enthält jeder Bericht `report.md`, `manifest.json`, Audit-Logs und gebundene Belege unter `evidence/<sha256>`, sodass jede Person ihn offline mit `dsh-research-verify` prüfen kann. Abruf und Hintergrundläufe nutzen `ctx.web` und `ctx.jobs` des Hosts.

![dsh-research-report Architekturdiagramm](docs/assets/dsh-research-report-flow-v5-light.svg)

## Schnellstart

1. **Installation** (npm empfohlen; Profil neu starten):

   ```sh
   dsh plugin --profile web add dsh-research-report
   ```

2. **Minimalkonfiguration** (funktioniert sofort; relative Pfade folgen dem Sitzungs-Workspace):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Prüfen und entfernen**:

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # Entfernen: dsh plugin --profile web remove dsh-research-report
   ```

## Kernfunktionen

- **Inhaltsadressiertes Beweisbuch**: Speichert Snapshots unter `<ledgerRoot>/objects/<sha256>` mit JSONL-Logs; jeder Lesevorgang prüft SHA-256 neu und markiert Manipulationen als `contradicted`.
- **Ehrliche Herkunftskennzeichnung**: Über `ctx.web` oder Workspace-Dateien gelesene Bytes erhalten `originVerified`; Inline-`content` erhält `originUnverified`.
- **Byte-genaue Fünf-Status-Prüfung**: Liefert `verified`, `unverified`, `insufficient`, `disproven` oder `contradicted` samt expliziten Markern in `report.md`.
- **Vor-Siegel-Re-Audit & negatives Wissen**: Prüft alle Aussagen vor dem Versiegeln erneut und protokolliert Widerlegungen in `disconfirmation.jsonl` und `disproofs.jsonl`.
- **Autarke Siegelpakete & optionale Signatur**: Unterstützt abgetrennte Ed25519-Signaturen (`signature.json`), strukturierte Claim-Annotationen, `sourceFile`-Blob-CAS, Sitzungsanker (`ctx.sessionQuery`), Offline-DOI-Syntaxprüfung und optionales `advisory-review.json`.

### Tools & CLI

| Schnittstelle | Typ | Beschreibung |
|---|---|---|
| `evidence_add` | Tool | Registriert URL-, Workspace-Datei-, Inline-, `sessionRef`- oder `sourceFile`-Belege |
| `research_report` | Tool | Validiert, prüft und versiegelt versionierte Berichte (`gather: true`, `background: true`) |
| `research_trail` | Tool | Schreibgeschützter Prüfpfad Aussage → Beleg → Urteil und verwaiste Referenzen |
| `ledger_query` | Tool | Schreibgeschützte Abfrage mit Live-SHA-256-Neuberechnung |
| `/research-report` | Befehl | `list\|latest\|verify\|trail` (erfordert `ctx.commands`) |
| `ctx.researchReport` | Dienst | Eingefrorener `assemble`-Vertrag und inkrementelle `apiVersion: 2`-API |
| `dsh-research-verify` | Eigenständige CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

## Konfiguration

Alle Felder sind Schemastery-`Config`-Felder und schlagen bei ungültigen Werten beim Laden fehl. Wichtigste Schlüssel:

| Schlüssel | Standard | Bedeutung |
|---|---|---|
| `enabled` | `true` | Hauptschalter; `false` mountet keine Fähigkeiten |
| `ledgerRoot` | `.research-ledger` | Beweisbuch-Verzeichnis (Objekte + JSONL-Logs) |
| `reportRoot` | `research-reports` | Stammverzeichnis versiegelter Berichte |
| `workspaceRoot` | *(Sitzungs-Workspace)* | Workspace-Wurzel für Pfadbelege |
| `maxEvidenceBytes` | `2097152` | UTF-8-Byte-Obergrenze pro Beweis-Snapshot |
| `maxEvidencePerReport` | `200` | Maximalzahl gebundener Belege pro Bericht |
| `includeEvidence` | `bound` | Kopiert gebundene Belege nach `evidence/<sha256>`; `none` speichert nur Hashes |

Alle 16 Konfigurationsschlüssel stehen in [docs/configuration.md](docs/configuration.md).

## FAQ

### Wo liegen Beweisbuch und Berichte, und was passiert bei Dateiänderungen?
Unter `ledgerRoot` und `reportRoot`. Jede Änderung oder Löschung eines Snapshots lässt die SHA-256-Prüfung fehlschlagen und markiert gebundene Aussagen als `contradicted`.

### Was passiert ohne konfigurierten Fetch-Provider?
URL-Abrufe schlagen explizit fehl (`WEB_UNAVAILABLE` / `WEB_PROVIDER_UNAVAILABLE`) statt still zu degradieren.

### Gibt es Konflikte mit `dsh-data-quality`?
Nein. `ctx.dataQuality` wird bei Bedarf optional über `ctx.get` aufgelöst und bei Abwesenheit sauber übersprungen.

### Warum werden Paraphrasen als `unverified` markiert?
Die Prüfung vergleicht bewusst prüfbare Zahlen und wörtliche Zitate Byte für Byte statt vager semantischer Ähnlichkeit.

## Sicherheitsgrenzen

- **Konstruktive Manipulationserkennung**: Jeder Snapshot-Lesevorgang berechnet SHA-256 neu.
- **Herkunftsgrenze**: Klare Trennung von `originVerified` und `originUnverified`.
- **Workspace-Eingrenzung**: Beidseitige `path.resolve`-Prüfung verhindert Pfadausbrüche.
- **Kein verstecktes Netzwerk & umkehrbare Registrierung**: URLs über `ctx.web`, Advisory nur bei expliziter Aktivierung über `ctx.llm`, private Signaturschlüssel gelangen niemals in Berichte.

## Berechtigungen & Daten

- **Deklarierte Berechtigungen**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **Maßgeblicher Speicher**: Die JSONL-Logs des Beweisbuchs bleiben die einzige dauerhafte Quelle der Wahrheit.
- **Telemetrie**: Keine — siehe [PRIVACY.md](PRIVACY.md).

## Bekannte Einschränkungen

- Byte- statt Semantikprüfung: Paraphrasen ohne prüfbare Literale bleiben `unverified`.
- Erneutes Registrieren identischer Bytes stuft `originUnverified` nicht automatisch hoch.
- Für Drittvertrauen müssen `--seal` oder `--public-key` (Ed25519) über einen getrennten Kanal bereitgestellt werden.
- Nach-Siegel-Artefakte (`verifier-note.md`, `signature.json`, `advisory-review.json`) liegen außerhalb des Manifests; die Prüfung roher `sourceFile`-Blobs erfordert `--ledger`.

## Interoperabilität

- Einziger Dienstschlüssel `ctx.researchReport`, keine `ctx.on()`-Listener, keine HTTP-Routen.
- Optionales `client.js` registriert nur die `tool.call.toolview`-Karte für `research_report`.
- Die eingefrorenen Verträge `assemble` und `CitationCheck*` werden von `scripts/verify-frozen-contract.mjs` geschützt.

## Kompatibilität

| Dimension | Status |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (PTC-Standardmodus `0.4.1-alpha.1` unterstützt) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| Plattform | Plattformübergreifend (Host-Tools + optionale Web-Karte + eigenständige `dsh-research-verify` CLI) |
| Modell | Deterministische Prüfung benötigt kein Modell; optionales Advisory nutzt das Sitzungsmodell |

## Entwicklung & Ökosystem

```sh
pnpm install
pnpm run check
```

## Familie & Danksagung

Teil der PerryLink-DeepSeek-Harness-Plugin-Familie — vollständiger Katalog in [docs/family.md](docs/family.md). Lizenziert unter [Apache License 2.0](LICENSE). Community-Plugin, nicht mit DeepSeek verbunden.
