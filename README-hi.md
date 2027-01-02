# dsh-research-report

[![npm version](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI status](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)

**ऐसी रिपोर्ट तैयार करें जहाँ हर दावे को किसी भी मशीन पर ऑफ़लाइन फिर से सत्यापित किया जा सके — किसी भी सील की गई फ़ाइल में एक भी बाइट बदलने पर `manifest.json` की SHA-256 सील टूट जाती है।**

DeepSeek Harness के लिए एक सत्यापन योग्य रिसर्च-रिपोर्ट इंजन: यह प्रत्येक दावे को कंटेंट-एड्रेस्ड अपरिवर्तनीय साक्ष्य स्नैपशॉट से जोड़ता है, आंकड़ों और उद्धरणों की बाइट-दर-बाइट जाँच करता है, और परिणाम को `manifest.json` के SHA-256 से सील की गई स्व-निहित संस्करणित रिपोर्ट निर्देशिका में सहेजता है।

<!-- automd:compat -->
> संगतता: DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · लाइसेंस `Apache-2.0` · अंतिम सत्यापन `dsh-v0.4.0-rc.1` (2026-12-24)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **28,227** (2026-08-19 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-research-report); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![DeepSeek Harness Web UI में dsh-research-report टूल कार्ड का वास्तविक स्क्रीनशॉट जो विस्तृत research_report इनपुट और सील रिपोर्ट आउटपुट दिखाता है](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

*वास्तविक स्क्रीनशॉट (2026-12-13, DSH `dsh-v0.3.0-rc.1` Web UI): `fixtures/market-size.md` पर वास्तविक `research_report` टूल कार्ड जो `report sealed`, `manifest.json` SHA-256 सील, 1 सत्यापित दावा और 1 अपरिवर्तनीय साक्ष्य स्नैपशॉट लौटाता है।*

*सामुदायिक प्लगइन, DeepSeek से संबद्ध नहीं। मुख्य रिपॉजिटरी: <https://github.com/PerryLink/dsh-research-report> ([Gitee मिरर](https://gitee.com/perrylink/dsh-research-report))।*

## यह क्या है

किसी विषय और स्रोतों के आधार पर, `dsh-research-report` हर दावे को अपरिवर्तनीय साक्ष्य स्नैपशॉट से जोड़ता है, संख्याओं और उद्धरणों की बाइट-दर-बाइट जाँच करता है, और एक संस्करणित रिपोर्ट निर्देशिका को सील करता है। डिफ़ॉल्ट रूप से प्रत्येक रिपोर्ट में `report.md`, `manifest.json`, ऑडिट लॉग और `evidence/<sha256>` के अंतर्गत बाध्य साक्ष्य बाइट्स शामिल होते हैं ताकि कोई भी प्लगइन माउंट किए बिना `dsh-research-verify` से ऑफ़लाइन ऑडिट कर सके। पुनर्प्राप्ति और बैकग्राउंड निष्पादन होस्ट के `ctx.web` और `ctx.jobs` का पुन: उपयोग करते हैं।

![dsh-research-report आर्किटेक्चर आरेख जो कंटेंट-एड्रेस्ड साक्ष्य लेजर, पाँच-स्थिति दावा सत्यापनकर्ता, सील रिपोर्ट मैनिफ़ेस्ट और ऑफ़लाइन dsh-research-verify CLI दिखाता है](docs/assets/dsh-research-report-flow-v5-light.svg)

*आर्किटेक्चर: कंटेंट-एड्रेस्ड साक्ष्य लेजर (SHA-256 स्नैपशॉट + चार JSONL लॉग) → प्रति-दावा पाँच-स्थिति सत्यापनकर्ता → संस्करणित सील रिपोर्ट निर्देशिका, जिसे `dsh-research-verify` द्वारा ऑफ़लाइन ऑडिट किया जाता है।*

## त्वरित शुरुआत

1. **इंस्टॉल करें** (npm अनुशंसित; सक्रिय करने के लिए प्रोफ़ाइल पुनरारंभ करें):

   ```sh
   # npm चैनल (अनुशंसित)
   dsh plugin --profile web add dsh-research-report
   # git चैनल (नवीनतम main)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   ```

2. **न्यूनतम कॉन्फ़िगरेशन** (तुरंत काम करता है; सापेक्ष पथ सक्रिय सत्र के कार्यक्षेत्र के सापेक्ष हल होते हैं):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **सत्यापन और अनइंस्टॉल**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   # Windows PowerShell
   dsh --profile web --dump-config | Select-String dsh-research-report
   # ऑफ़लाइन सील सत्यापन:
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # अनइंस्टॉल: dsh plugin --profile web remove dsh-research-report
   ```

### रनटाइम ओवरहेड और अनुमतियों का सारांश

| आयाम | विवरण |
|---|---|
| माउंट की गई सतहें | 4 टूल्स (`evidence_add`, `research_report`, `ledger_query`, `research_trail`), `ctx.researchReport` सेवा, स्वतंत्र `dsh-research-verify` CLI, और Web टूल कार्ड |
| घोषित अनुमतियाँ | `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`; शून्य नेटिव बाइनरी |
| नेटवर्क और टेलीमेट्री | `ctx.web` के माध्यम से सार्वजनिक फ़ेच; `ctx.llm` के माध्यम से वैकल्पिक सलाहकार समीक्षा (डिफ़ॉल्ट रूप से बंद); DOI और सील सत्यापन शून्य-नेटवर्क; शून्य टेलीमेट्री — [PRIVACY.md](PRIVACY.md) देखें |
| प्रदर्शन और लागत | बाइट-स्तरीय जाँच, खंडन लेजर, और सील-पूर्व पुन: ऑडिट पूरी तरह स्थानीय और निर्धारक हैं, डिफ़ॉल्ट रूप से कोई अतिरिक्त मॉडल कॉल नहीं |

### DSH Desktop Market से इंस्टॉल करें

DSH Desktop Market में सभी PerryLink प्लगइन्स देखें: **Market → Sources → Add Source → पेस्ट करें** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ Select**। इंस्टॉलेशन अभी भी npm पहचान सत्यापन और आपकी पुष्टि से गुजरता है।

## मुख्य क्षमताएँ

- **कंटेंट-एड्रेस्ड साक्ष्य लेजर**: `<ledgerRoot>/objects/<sha256>` में JSONL लॉग के साथ अपरिवर्तनीय स्नैपशॉट सहेजता है; प्रत्येक पठन पर हैश पुनर्गणना होती है ताकि छेड़छाड़ या गायब ऑब्जेक्ट `contradicted` के रूप में दिखें।
- **ईमानदार स्रोत पहचान**: `ctx.web` या कार्यक्षेत्र फ़ाइलों से प्राप्त बाइट्स को `originVerified` टैग किया जाता है; इनलाइन `content` को निर्णयों, परिशिष्टों और मशीन जाँच में `originUnverified` टैग किया जाता है।
- **पाँच-स्थिति बाइट-स्तरीय सत्यापन**: संख्याओं और उद्धृत उपस्ट्रिंग्स का बाध्य स्नैपशॉट से अक्षरशः मिलान कर `verified`, `unverified`, `insufficient`, `disproven`, या `contradicted` जारी करता है और `report.md` में स्पष्ट इनलाइन मार्कर बनाए रखता है।
- **सील-पूर्व पुन: ऑडिट और नकारात्मक ज्ञान**: सील करने से पहले प्रत्येक बाध्य दावे को फिर से सत्यापित करता है और बदलाव या छेड़छाड़ पर रुक जाता है; खंडित दावे `disconfirmation.jsonl` और `disproofs.jsonl` में दर्ज होते हैं, जिससे समान दावे साक्ष्य बदलने तक `disproven` ही रहते हैं।
- **स्व-निहित सील बंडल और वैकल्पिक हस्ताक्षर**: डिफ़ॉल्ट रूप से `report.md`, `manifest.json`, ऑडिट लॉग और `evidence/<sha256>` लिखता है, साथ ही वैकल्पिक Ed25519 `signature.json`, संरचित दावा टिप्पणियाँ, `sourceFile` ब्लॉब CAS, सत्र-आधारित साक्ष्य (`ctx.sessionQuery`), शून्य-नेटवर्क DOI सिंटैक्स जाँच और गैर-आधिकारिक `advisory-review.json` का समर्थन करता है।

### टूल्स और CLI

| सतह | प्रकार | विवरण |
|---|---|---|
| `evidence_add` | टूल | URL, कार्यक्षेत्र फ़ाइल, इनलाइन टेक्स्ट, `sessionRef`, या `sourceFile` साक्ष्य पंजीकृत करें |
| `research_report` | टूल | संस्करणित रिपोर्ट मान्य, सत्यापित और सील करें (`gather: true`, `background: true`) |
| `research_trail` | टूल | केवल-पठन दावा → साक्ष्य → निर्णय समीक्षा ट्रेल और डैंगलिंग-रेफ़ रिपोर्ट |
| `ledger_query` | टूल | लाइव हैश पुनर्गणना के साथ केवल-पठन लेजर क्वेरी |
| `/research-report` | कमांड | `list\|latest\|verify\|trail` (`ctx.commands` आवश्यक) |
| `ctx.researchReport` | सेवा | सहोदर प्लगइन्स के लिए फ़्रोज़न `assemble` अनुबंध और `apiVersion: 2` इंक्रीमेंटल API |
| `dsh-research-verify` | स्वतंत्र CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

### उदाहरण

देखी गई सील रिपोर्ट (`research_report`):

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

एज केस (`evidenceIds: []` स्पष्ट असत्यापित मार्कर के साथ सील करता है):

```text
kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; report.md marker=Growth was 42%. [未核实]
```

## कॉन्फ़िगरेशन

सभी सेटिंग्स Schemastery `Config` फ़ील्ड हैं जो अमान्य होने पर लोड समय पर स्पष्ट त्रुटि देती हैं। सापेक्ष `ledgerRoot` और `reportRoot` पथ प्रति-कॉल सक्रिय सत्र कार्यक्षेत्र के सापेक्ष हल होते हैं।

सबसे अधिक उपयोग की जाने वाली कुंजियाँ:

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `enabled` | `true` | मुख्य स्विच; `false` कोई क्षमता माउंट नहीं करता |
| `ledgerRoot` | `.research-ledger` | साक्ष्य लेजर निर्देशिका (ऑब्जेक्ट्स + JSONL लॉग) |
| `reportRoot` | `research-reports` | सील की गई संस्करणित रिपोर्टों की रूट निर्देशिका |
| `workspaceRoot` | *(सत्र कार्यक्षेत्र)* | पथ-आधारित साक्ष्य के लिए कार्यक्षेत्र रूट |
| `maxEvidenceBytes` | `2097152` | प्रति साक्ष्य स्नैपशॉट कठोर UTF-8 बाइट सीमा |
| `maxEvidencePerReport` | `200` | प्रति रिपोर्ट बाध्य साक्ष्य आइटम्स की कठोर सीमा |
| `includeEvidence` | `bound` | बाध्य साक्ष्य बाइट्स को `evidence/<sha256>` में कॉपी करता है; `none` केवल हैश सहेजता है |

सभी **16 कॉन्फ़िगरेशन कुंजियों** (`signingKeyPath` और `advisory*` सहित) और प्रोफ़ाइल पैच उदाहरणों के लिए [docs/configuration.md](docs/configuration.md) देखें।

## अक्सर पूछे जाने वाले प्रश्न

### लेजर और रिपोर्ट कहाँ संग्रहीत होते हैं, और फ़ाइलें संपादित होने पर क्या होता है?

वे `ledgerRoot` (डिफ़ॉल्ट `.research-ledger`) और `reportRoot` (डिफ़ॉल्ट `research-reports`) के अंतर्गत रहते हैं, सापेक्ष होने पर सत्र कार्यक्षेत्र के अनुसार पृथक। किसी स्नैपशॉट को हटाने या बदलने पर अगले पठन में हैश सत्यापन विफल होता है, बाध्य दावे `contradicted` चिह्नित होते हैं और `ledger_query` में `integrity: missing`/`tampered` रिपोर्ट होता है।

### यदि कोई फ़ेच प्रदाता कॉन्फ़िगर नहीं है तो क्या होगा?

URL फ़ेचिंग चुपचाप विफल होने के बजाय स्पष्ट त्रुटि (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`) देती है; खोज-आधारित `gather` न पकड़े गए स्रोतों को स्पष्ट अंतराल के रूप में दर्ज करता है। निजी नेटवर्क अलगाव के लिए `evidence_add` और `research_report` पर नेटवर्क अलगाव या `tools/pre-execute` नीतियाँ लागू करें।

### क्या इसका `dsh-data-quality` के साथ टकराव होता है?

नहीं। `ctx.dataQuality` वैकल्पिक है और कॉल समय पर `ctx.get` द्वारा हल होता है ताकि इसके फ़्रोज़न `verifyCitations` अनुबंध के माध्यम से CSV/JSON डेटासेट उद्धरणों की जाँच हो सके; अनुपस्थित होने पर यह शाखा सुरक्षित रूप से छोड़ दी जाती है।

### प्रदर्शन ओवरहेड कितना है?

निर्धारक सत्यापन और सील-पूर्व पुन: ऑडिट बिना किसी नेटवर्क या मॉडल कॉल के स्थानीय बाइट संचालन हैं। फ़ेच `fetchTimeoutMs` का पालन करते हैं, लंबी रिपोर्ट `background: true` का उपयोग कर सकती हैं, और वैकल्पिक सलाहकार समीक्षा डिफ़ॉल्ट रूप से बंद है।

### भावानुवादित (paraphrased) दावों को `unverified` क्यों चिह्नित किया जाता है?

बाइट-स्तरीय जाँच जानबूझकर अर्थगत समानता के बजाय शाब्दिक संख्याओं और उद्धृत उपस्ट्रिंग्स का सत्यापन करती है, जिससे अनुमान के बजाय ऑडिट योग्यता को प्राथमिकता मिलती है।

## सुरक्षा सीमाएँ

- **संरचना द्वारा छेड़छाड़ पहचान**: प्रत्येक स्नैपशॉट पठन इंडेक्स के विरुद्ध SHA-256 की पुनर्गणना करता है; बेमेल होने पर बाध्य दावे `contradicted` चिह्नित होते हैं।
- **स्रोत पहचान सीमा**: कंटेंट एड्रेसिंग अपरिवर्तनीयता सिद्ध करती है, जबकि `originVerified` बनाम `originUnverified` स्पष्ट रूप से कैप्चर किए गए और कॉलर-प्रदत्त बाइट्स को अलग करता है।
- **कार्यक्षेत्र नियंत्रण**: स्थानीय फ़ाइल पठन दोनों पक्षों को `path.resolve` से हल करता है और बाहर निकलने के प्रयास अस्वीकार करता है।
- **स्पष्ट विफलता सत्यापन**: अमान्य कॉन्फ़िग सीमाएँ लोड पर विफल होती हैं; गायब दावा संदर्भ, अज्ञात साक्ष्य ID या टकराव असेंबली पर विफल होते हैं।
- **कोई छिपे क्रेडेंशियल या नेटवर्क नहीं**: URL `ctx.web` का उपयोग करते हैं, सलाहकार समीक्षा सक्षम होने पर ही `ctx.llm` उपयोग करती है, और निजी हस्ताक्षर कुंजियाँ कभी रिपोर्ट बंडल में प्रवेश नहीं करतीं।
- **प्रतिवर्ती पंजीकरण**: स्वच्छ अनलोड के लिए सभी सतहें `ctx.effect()` / `register()` के माध्यम से पंजीकृत होती हैं।

## अनुमतियाँ और डेटा

- **घोषित अनुमतियाँ**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`।
- **आधिकारिक संग्रह**: बाहरी प्लगइन सत्र ईवेंट्स DSH `0.4.0-rc.1` में स्थायी रूप से सहेजे नहीं जाते; लेजर JSONL लॉग ही एकमात्र आधिकारिक स्थायी स्रोत हैं।
- **टेलीमेट्री**: शून्य। कोई एनालिटिक्स, खाते या PerryLink को डेटा ट्रांसमिशन नहीं — [PRIVACY.md](PRIVACY.md) देखें।

## ज्ञात सीमाएँ

- **बाइट-स्तरीय, अर्थगत नहीं**: सत्यापन योग्य शाब्दिक अंशों के बिना भावानुवाद को `unverified` मिलता है; बेमेल लेबल वाली संख्याओं को `disproven` मिलता है।
- **स्रोत पहचान ऑफ़लाइन अपग्रेड नहीं हो सकती**: समान बाइट्स को फिर से पंजीकृत करने पर `originUnverified` बदले बिना मौजूदा रिकॉर्ड पुन: उपयोग होता है।
- **बाहरी ट्रस्ट एंकर के बिना स्व-हस्ताक्षरित सील**: `sealHash`, `manifest.json` का SHA-256 है; बाहरी विश्वास के लिए `--seal` या आउट-ऑफ़-बैंड Ed25519 `--public-key` प्रदान करें।
- **सील-पश्चात आर्टिफैक्ट्स और शून्य-दावा रिपोर्ट**: `verifier-note.md`, `signature.json`, और `advisory-review.json` मैनिफ़ेस्ट के बाहर रहते हैं; 0-दावा रिपोर्ट `claimsChecked: 0` लौटाती है और सकारात्मक सत्यापन नहीं मानी जाती।
- **केवल स्थानीय निष्पादन होस्ट और डिफ़ॉल्ट HTTP प्रदाता**: रिमोट निष्पादन होस्ट अस्वीकार किए जाते हैं (`REMOTE_HOST_UNSUPPORTED`); डिफ़ॉल्ट `web-fetch-http` परिनियोजन-स्तरीय नियंत्रण के बिना निजी पते ब्लॉक नहीं करता।
- **कच्चे `sourceFile` ब्लॉब्स लेजर में रहते हैं**: कच्चे ब्लॉब्स सत्यापित करने के लिए `--ledger` पास करें; इसमें अंतर्निहित PDF/Office/इमेज टेक्स्ट एक्सट्रैक्टर शामिल नहीं है।

## अंतरसंचालनीयता

- **एकल सेवा कुंजी**: केवल `ctx.researchReport` प्रदान करता है।
- **शून्य वॉटरफ़ॉल लिसनर्स**: कोई `ctx.on()` लिसनर पंजीकृत नहीं करता।
- **कोई HTTP रूट नहीं**: वैकल्पिक `client.js` केवल `research_report` के लिए एक कुंजीबद्ध `tool.call.toolview` कार्ड पंजीकृत करता है।
- **वैकल्पिक सहोदर लुकअप और फ़्रोज़न अनुबंध**: `ctx.web`, `ctx.jobs`, `ctx.dataQuality`, `ctx.commands`, `ctx.sessionQuery`, और `ctx.llm` आवश्यकता पर हल होते हैं; `assemble` और `CitationCheck*` की सुरक्षा `scripts/verify-frozen-contract.mjs` द्वारा की जाती है।

## संगतता

| आयाम | स्थिति |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (अंतिम सत्यापन `dsh-v0.4.0-rc.1`, 2026-12-24) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| प्लेटफ़ॉर्म | क्रॉस-प्लेटफ़ॉर्म (होस्ट टूल्स + वैकल्पिक Web कार्ड + स्वतंत्र `dsh-research-verify` CLI) |
| मॉडल | निर्धारक सत्यापन के लिए किसी मॉडल की आवश्यकता नहीं; वैकल्पिक सलाहकार समीक्षा कैप्चर किए गए सत्र रूट का उपयोग करती है |

रिलीज़ नोट: npm ने पहले `0.4.8`–`0.4.12` छोड़े थे; `0.5.7` वर्तमान रिलीज़ है।

## विकास और पारिस्थितिकी तंत्र

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile && pnpm pack
```

- मिरर और वितरण: [Gitee मिरर](https://gitee.com/perrylink/dsh-research-report) · [dshfind पृष्ठ](https://dshfind.com/plugins/PerryLink/dsh-research-report) · [DSH Market](https://dsh.market/) · `dsh1024` ([deepseek1024.com](https://deepseek1024.com))
- गुणवत्ता और गाइड: [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) · [dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) · [Ecosystem Field Guide](https://perrylink.github.io/dsh-plugin-guide/)

## परिवार और श्रेय

[PerryLink](https://github.com/PerryLink) DeepSeek Harness प्लगइन परिवार का हिस्सा — पूर्ण कैटलॉग के लिए [docs/family.md](docs/family.md) देखें। [@PerryLink](https://github.com/PerryLink) द्वारा निर्मित और अनुरक्षित। स्टार्स, इश्यूज़ और पुल रिक्वेस्ट का स्वागत है।

[Apache License 2.0](LICENSE) के अंतर्गत लाइसेंस प्राप्त।
