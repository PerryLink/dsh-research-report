# dsh-research-report

**Livrez un rapport dont chaque affirmation peut être revérifiée hors ligne sur n'importe quelle machine — modifiez un seul octet d'un fichier scellé et le sceau SHA-256 de `manifest.json` est rompu.**

Moteur de rapports de recherche vérifiables pour DeepSeek Harness : relie chaque affirmation à des instantanés de preuves immuables adressés par contenu, vérifie chiffres et citations octet par octet, puis scelle un répertoire de rapport versionné et autonome scellé par le SHA-256 de `manifest.json`.

> Compatibilité : DSH `>=0.4.0-rc.1 <0.5.0-0` (adapté au mode PTC par défaut `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · Licence `Apache-2.0`

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![Carte d'outil dsh-research-report](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

### À essayer en premier

> Enregistrez un fichier de preuve local avec `evidence_add`, générez un rapport scellé SHA-256 avec `research_report`, puis auditez-le hors ligne avec `dsh-research-verify`.

## Présentation

À partir d'un sujet et de sources, `dsh-research-report` associe chaque affirmation à des instantanés de preuves immuables, contrôle les chiffres et citations octet par octet et scelle un répertoire versionné. Par défaut, chaque rapport embarque `report.md`, `manifest.json`, les journaux d'audit et les octets liés dans `evidence/<sha256>` afin que chacun puisse l'auditer hors ligne via `dsh-research-verify`. La collecte et l'exécution en arrière-plan réutilisent `ctx.web` et `ctx.jobs`.

![Schéma d'architecture dsh-research-report](docs/assets/dsh-research-report-flow-v5-light.svg)

## Démarrage rapide

1. **Installation** (canal npm recommandé ; redémarrez le profil) :

   ```sh
   dsh plugin --profile web add dsh-research-report
   ```

2. **Configuration minimale** (fonctionne par défaut ; les chemins relatifs suivent le workspace de session) :

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Vérification et désinstallation** :

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # Désinstallation : dsh plugin --profile web remove dsh-research-report
   ```

## Capacités principales

- **Registre de preuves adressé par contenu** : Stocke les instantanés sous `<ledgerRoot>/objects/<sha256>` avec journaux JSONL ; chaque lecture recalcule le SHA-256 et marque `contradicted` en cas d'altération.
- **Traçabilité honnête de l'origine** : Les octets capturés via `ctx.web` ou fichier workspace sont marqués `originVerified` ; le contenu en ligne est marqué `originUnverified`.
- **Vérification octet par octet en cinq états** : Émet `verified`, `unverified`, `insufficient`, `disproven` ou `contradicted` avec marqueurs explicites dans `report.md`.
- **Ré-audit avant scellement et connaissance négative** : Revérifie chaque affirmation avant scellement et consigne les réfutations dans `disconfirmation.jsonl` et `disproofs.jsonl`.
- **Paquets scellés autonomes et signature optionnelle** : Prend en charge la signature Ed25519 détachée `signature.json`, les annotations structurées, le stockage `sourceFile` blob CAS, l'ancrage de session (`ctx.sessionQuery`), le contrôle syntaxique DOI hors réseau et `advisory-review.json` optionnel.

### Outils et CLI

| Surface | Type | Description |
|---|---|---|
| `evidence_add` | Outil | Enregistre une preuve URL, fichier workspace, texte en ligne, `sessionRef` ou `sourceFile` |
| `research_report` | Outil | Valide, vérifie et scelle les rapports versionnés (`gather: true`, `background: true`) |
| `research_trail` | Outil | Piste d'audit lecture seule affirmation → preuve → verdict et références orphelines |
| `ledger_query` | Outil | Interrogation lecture seule du registre avec recalcul de hachage à la volée |
| `/research-report` | Commande | `list\|latest\|verify\|trail` (nécessite `ctx.commands`) |
| `ctx.researchReport` | Service | Contrat gelé `assemble` et surface incrémentale `apiVersion: 2` |
| `dsh-research-verify` | CLI autonome | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

## Configuration

Tous les champs sont validés par Schemastery `Config` au chargement. Clés principales :

| Clé | Défaut | Signification |
|---|---|---|
| `enabled` | `true` | Interrupteur principal ; `false` ne monte aucune capacité |
| `ledgerRoot` | `.research-ledger` | Répertoire du registre de preuves (objets + journaux JSONL) |
| `reportRoot` | `research-reports` | Répertoire racine des rapports scellés versionnés |
| `workspaceRoot` | *(workspace de session)* | Racine workspace pour les preuves fichier |
| `maxEvidenceBytes` | `2097152` | Plafond UTF-8 en octets par instantané de preuve |
| `maxEvidencePerReport` | `200` | Plafond de preuves liées par rapport |
| `includeEvidence` | `bound` | Copie les preuves liées dans `evidence/<sha256>` ; `none` conserve uniquement les empreintes |

Consultez [docs/configuration.md](docs/configuration.md) pour les 16 clés complètes.

## FAQ

### Où sont stockés le registre et les rapports, et que se passe-t-il si un fichier est modifié ?
Dans `ledgerRoot` et `reportRoot`. Toute modification ou suppression d'un instantané fait échouer le recalcul SHA-256 et marque les affirmations liées `contradicted`.

### Que se passe-t-il sans fournisseur fetch configuré ?
La récupération d'URL échoue explicitement (`WEB_UNAVAILABLE` / `WEB_PROVIDER_UNAVAILABLE`) sans dégradation silencieuse.

### Y a-t-il un conflit avec `dsh-data-quality` ?
Non. `ctx.dataQuality` est résolu à la demande via `ctx.get` et ignoré proprement s'il est absent.

### Pourquoi les paraphrases sont-elles marquées `unverified` ?
La vérification cible les chiffres et citations littéraux vérifiables octet par octet plutôt que la similarité sémantique floue.

## Limites de sécurité

- **Détection de falsification par construction** : Recalcul SHA-256 à chaque lecture d'instantané.
- **Frontière d'origine** : Distinction explicite `originVerified` vs `originUnverified`.
- **Confinement workspace** : Double vérification `path.resolve` bloquant toute évasion de chemin.
- **Aucun réseau caché et enregistrement réversible** : URLs via `ctx.web`, revue consultative via `ctx.llm` uniquement si activée, clés privées jamais copiées dans les rapports.

## Permissions et données

- **Permissions déclarées** : `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **Source faisant autorité** : Les journaux JSONL du registre demeurent la source persistante unique.
- **Télémétrie** : Aucune — voir [PRIVACY.md](PRIVACY.md).

## Limitations connues

- Vérification octet par octet et non sémantique ; les paraphrases sans littéraux vérifiables restent `unverified`.
- Réenregistrer les mêmes octets ne promeut pas `originUnverified` en `originVerified`.
- La confiance tierce requiert `--seal` ou `--public-key` Ed25519 transmis hors bande.
- Les artefacts post-scellement (`verifier-note.md`, `signature.json`, `advisory-review.json`) restent hors manifeste ; la vérification des blobs `sourceFile` bruts nécessite `--ledger`.

## Interopérabilité

- Clé de service unique `ctx.researchReport`, aucun écouteur `ctx.on()`, aucune route HTTP.
- `client.js` optionnel enregistre uniquement la carte `tool.call.toolview` de `research_report`.
- Les contrats gelés `assemble` et `CitationCheck*` sont vérifiés par `scripts/verify-frozen-contract.mjs`.

## Compatibilité

| Dimension | Statut |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (mode PTC `0.4.1-alpha.1` pris en charge) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| Plateforme | Multiplateforme (outils hôte + carte Web optionnelle + CLI `dsh-research-verify`) |
| Modèle | Aucun modèle requis pour la vérification déterministe ; revue consultative optionnelle sur le modèle de session |

## Développement et écosystème

```sh
pnpm install
pnpm run check
```

## Famille et crédits

Membre de la famille de plugins PerryLink pour DeepSeek Harness — catalogue complet dans [docs/family.md](docs/family.md). Distribué sous [Apache License 2.0](LICENSE). Plugin communautaire non affilié à DeepSeek.
