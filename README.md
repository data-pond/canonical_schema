# `@the_library/canonical-schemas`

The shared data definitions of [the World Library](https://worldbibliotech.com): the canonical record types (Book, Person, Tag, …), their enums, and the international identifier and classification standards (ISBN, ISNI, ORCID, Dewey, …) those records use. Browse the classifications in the [Schema Explorer](https://schemas.dsafe.us).

All library corpus modifications are stored as compact binary patches, keyed by numeric property IDs. Two apps can only read each other's records if they agree on every property's name, type and size. This package is that agreement: one set of definitions that every app builds from.

> **Mostly data, with one small runtime helper.** The package ships JSON definitions, TypeScript interfaces, and a text-search helper for taxonomy labels. Identifier validation and formatting live in [`@the_library/standard-adapters`](https://www.npmjs.com/package/@the_library/standard-adapters); generated model classes ship in [`@the_library/public`](https://www.npmjs.com/package/@the_library/public).

**Licence:** D-Open Code Sovereign Licence 1.1 (unified edition), `LicenseRef-DOCSL-1.1`: non-commercial use of unmodified copies. See [`LICENSE`](https://unpkg.com/@the_library/canonical-schemas/LICENSE), the [full text](https://registry.worldbibliotech.com/licence) and [Licences in detail](#licences-in-detail) below.

## Why canonical definitions

Libraries already share their records across institutions and borders, because they agree on standards: ISBN for books, ISNI for names, Dewey or UDC for subjects, and UNIMARC or MARC 21 for the record itself. This package applies the same idea to a web3 library. It is part of the framework at [datapond.earth](https://datapond.earth), and the live library at [worldbibliotech.com](https://worldbibliotech.com) is built from it. The framework's design is explained in [Why it is designed this way](https://www.npmjs.com/package/@the_library/public#why-it-is-designed-this-way).

- **One agreement for every app.** Records are stored as binary patches that refer to properties by number. Two apps can only read each other's records if they compile the same definitions, so the definitions live here, once.
- **Library standards first.** A record's public identifier is its standard identifier when it has one: a person's ISNI or ORCID, a subject's classification notation. Otherwise it is the library's native ID (see [`uid-documentation.md`](https://unpkg.com/@the_library/canonical-schemas/uid-documentation.md)).
- **Permanent once released.** Every stored record refers to these definitions by number, for as long as the record exists. Released definitions are frozen and only ever extended (see [Changing a definition](#changing-a-definition)).
- **Decided in public.** Changes go through pull requests and need consensus from the core maintainers ([`GOVERNANCE.md`](https://unpkg.com/@the_library/canonical-schemas/governance/GOVERNANCE.md)).

## Contents

- [Why canonical definitions](#why-canonical-definitions)
- [Install](#install)
- [What's in the package](#whats-in-the-package)
- [Using the files](#using-the-files)
- [Using the taxonomy search helper](#using-the-taxonomy-search-helper)
- [SKOS files and publication](#skos-files-and-publication)
- [How the definitions become working code](#how-the-definitions-become-working-code)
- [UNIMARC and MARC 21](#unimarc-and-marc-21)
- [Standards](#standards)
- [Model definitions](#model-definitions)
- [Changing a definition](#changing-a-definition)
- [Roadmap](ROADMAP.md)
- [Related packages](#related-packages)
- [Licences in detail](#licences-in-detail)

## Install

```sh
npm install @the_library/canonical-schemas
```

Most apps never install it directly. `@the_library/public` already ships the model classes generated from it, and `@the_library/standard-adapters` lists it as a peer dependency, so npm 7+ installs it alongside the adapters automatically.

## What's in the package

| Path | What it holds |
|---|---|
| `standards/*.json` | 4 identifier standard definitions (`isbn`, `issn`, `isni`, `orcid`) and legacy reference metadata (see [Standards](#standards)) |
| `taxonomies/*.json` | Declarative taxonomy definitions (`TaxonomyDefinition.1.0`), one per classification scheme (`proto`, `lcc`, `ddc`, `udc`, `clc`, `bbk`, `tlc`, `cc`, `sudocs`, …) |
| `definitions/canonical/*.json` | 5 active model definitions: `Book`, `Person`, `Tag`, `Post`, `Settings` |
| `definitions/canonical/enums/*.json` | 4 enums: `BookMethod`, `CopyrightStatus`, `QualityScore`, `RecordingStatus` |
| `definitions/canonical/relationship-actions.json` | Numeric IDs of the relationship actions (`reply`, `postInTag`) |
| `definitions/canonical/tags.json` | Built-in discussion tags (`100` general, `101` announcements, `102` introductions) |
| `schemas/StandardDefinition.1.0.json` | JSON Schema that every `standards/*.json` file follows |
| `schemas/TaxonomyDefinition.1.0.json` | JSON Schema that every `taxonomies/*.json` file follows |
| `schemas/TaxonomyDefinition.1.1.json` | 1.0 plus `tagCorpora`: the versions of the system's TAG_ONLY topic corpus, pinned by `contentSha256` and Arweave tx |
| `schemas/BooksCorpus.1.0.json` | Separate Books & Authors corpus schema: Book (`0`), Person (`1`), `BookTagRelations`, and required `classificationSystems` (no Tag definitions) |
| `taxonomies/tags_<id>/` | TAG_ONLY topic corpus of a system: `<lang>_TAG_{slim,extended,prov}_0.bin.gz` (the bytes uploaded to Arweave) and `corpus.json` (source, file hashes, `contentSha256`). Only `corpus.json` ships in the npm package; the binaries live in the repo and on Arweave. Written by book-manager's `pnpm run tags:extract`. |
| `types/StandardDefinition.ts` | TypeScript shape of a standard definition: `StandardDefinition`, `StandardProp`, `ExternalApiEntry`, `FieldMapping` |
| `types/TaxonomyDefinition.ts` | TypeScript shape of a taxonomy definition: `TaxonomyDefinition`, `TaxonomyVersionEntry`, `TaxonomyOrigin`, `TaxonomyStatus` |
| `types/BooksCorpus.ts` | TypeScript shape of the Books & Authors corpus schema: `BooksCorpusSchema`, `BooksCorpusSystemRequirement`, `BooksCorpusFileRef` |
| `types/StandardAdapter.ts` | The interface each adapter implements: `StandardAdapter`, `StandardApiAdapter`, `ValidationResult` |
| `governance/` | [`GOVERNANCE.md`](https://unpkg.com/@the_library/canonical-schemas/governance/GOVERNANCE.md) (how changes are approved) and [`changelog.md`](https://unpkg.com/@the_library/canonical-schemas/governance/changelog.md) |
| `uid-documentation.md` | [How records are identified](https://unpkg.com/@the_library/canonical-schemas/uid-documentation.md): wire IDs, PIDs and SFCUIDs |

## Using the files

Everything is reachable through the package's `exports` map:

| Import path | File |
|---|---|
| `@the_library/canonical-schemas/standards/<id>` | `standards/<id>.json` |
| `@the_library/canonical-schemas/taxonomies/<id>` | `taxonomies/<id>.json` |
| `@the_library/canonical-schemas/definitions/<path>` | `definitions/<path>.json`, e.g. `definitions/canonical/Book` |
| `@the_library/canonical-schemas/schemas/StandardDefinition/1.0` | `schemas/StandardDefinition.1.0.json` |
| `@the_library/canonical-schemas/schemas/TaxonomyDefinition/1.0` | `schemas/TaxonomyDefinition.1.0.json` |
| `@the_library/canonical-schemas/types/StandardDefinition` | `types/StandardDefinition.ts` |
| `@the_library/canonical-schemas/types/TaxonomyDefinition` | `types/TaxonomyDefinition.ts` |
| `@the_library/canonical-schemas/types/StandardAdapter` | `types/StandardAdapter.ts` |

JSON, in Node (the `with { type: 'json' }` attribute is required there; bundlers such as Vite don't need it):

```js
import isbn from '@the_library/canonical-schemas/standards/isbn' with { type: 'json' };
import book from '@the_library/canonical-schemas/definitions/canonical/Book' with { type: 'json' };
import copyright from '@the_library/canonical-schemas/definitions/canonical/enums/CopyrightStatus' with { type: 'json' };

isbn.uriScheme;                          // 'ISBN:{{isbn}}'
book.instanceUidStrategy;                // ['isbn']
copyright.values.map((v) => v.name);     // ['Unknown', 'PublicDomain', 'CreativeCommons', 'AllRightsReserved']
```

TypeScript types:

```ts
import type { StandardDefinition } from '@the_library/canonical-schemas/types/StandardDefinition';
import type { StandardAdapter, ValidationResult } from '@the_library/canonical-schemas/types/StandardAdapter';
```

The types ship as `.ts` source, not compiled `.d.ts`, so your own compiler checks them with your settings (`skipLibCheck` doesn't cover `.ts` files). They are plain interfaces and compile under `strict` with `moduleResolution: "bundler"`.

The JSON Schema's `$id` (and every standard file's `$schema`) is `https://schemas.dsafe.ai/StandardDefinition/1.0`. That is an identifier, not a live address: the host isn't online. Validate against the bundled copy at `@the_library/canonical-schemas/schemas/StandardDefinition/1.0`.

The [Schema Explorer](https://schemas.dsafe.us) is the web app for browsing classifications, comparing languages, and exploring links between classification systems. The versioned schema files are also published on that site at paths such as `https://schemas.dsafe.us/StandardDefinition/1.0`.

## Using the taxonomy search helper

The package publishes one JavaScript helper module at `@the_library/canonical-schemas/taxonomy/search-text`. It is an importable library module, not a command-line program. Use it to normalize search text, split labels into matching and non-matching parts for highlighting, and generate short definition snippets.

```js
import {
  fold,
  snippetOf,
  splitHighlight,
} from '@the_library/canonical-schemas/taxonomy/search-text';

fold('Économie');
// 'economie'

splitHighlight('Économie politique', 'economie');
// [
//   { text: 'Économie', hit: true },
//   { text: ' politique', hit: false },
// ]

snippetOf('A longer definition about political economy and society.', 'economy');
// A short excerpt around the first matching search term
```

`fold(text)` removes accents and normalizes apostrophes and letter case. `splitHighlight(text, query)` returns ordered `{ text, hit }` parts that a UI can render with matching text highlighted. `snippetOf(definition, query)` returns a short excerpt around the first matching term, or an empty string when there is no match.

The helper has no command-line interface and makes no network requests. The other files under `taxonomies/scripts/` are not part of the package's documented import API.

## SKOS files and publication

Taxonomy definitions, their SKOS files, translations, and cross-classification links live together under `taxonomies/`. The JSON definition (`taxonomies/<id>.json`) identifies each system, its origin and latest version, and any Arweave transaction IDs.

| Path | Purpose |
|---|---|
| `taxonomies/files/<id>/` | Imported source files and derived SKOS Turtle files. Imported versions use immutable, date-and-hash filenames. Generated files use `<id>-derived.ttl`. |
| `taxonomies/translations/<id>/<lang>.ttl` | SKOS translation overlays, with `<lang>` as the language code. |
| `taxonomies/bridges/<source>-<target>.ttl` | SKOS linksets connecting concepts across classification systems. |
| `taxonomies/tags_<id>/` | Multilingual TAG_ONLY corpus binaries and their `corpus.json` provenance manifest. |
| `taxonomies/<id>.mapping.json` | Compact concept-to-wire-ID mapping used with the TAG_ONLY corpus. |

### Importing and generating files

The Book Manager handles taxonomy import and review. Importing a source verifies its scheme identifier and SHA-256, saves the source under `taxonomies/files/<id>/`, and adds its version and provenance to `taxonomies/<id>.json`. Imported source versions are immutable. Derived systems can generate multilingual SKOS from the taxonomy tree and published corpus:

```sh
pnpm --filter @the_library/book-manager run skos:derive -- --only bbk,clc
```

Omit `--only bbk,clc` to generate all derived systems. The command writes `taxonomies/files/<id>/<id>-derived.ttl` and updates the matching version entry. It reads corpus language labels and translations from Book Manager data.

To extract TAG_ONLY sidecars from a published corpus, run:

```sh
pnpm --filter @the_library/book-manager run tags:extract
```

This creates or updates `taxonomies/tags_<id>/`, the taxonomy mapping, and corpus provenance. The extraction command supports `--collection` and `--role` options. The resulting corpus metadata records content hashes and Arweave references.

Translations and bridge linksets are produced and reviewed in Book Manager. Their `.ttl` files are kept under `translations/<id>/` and `bridges/`, alongside the source version and generated taxonomy corpus.

### Publishing and Explorer delivery

For an imported or updated taxonomy, the Book Manager release flow bundles the SKOS source, linksets, translations, TAG_ONLY sidecars, mappings, and AI provenance receipts into a signed ANS-104 Arweave bundle. It records the Arweave transaction IDs in the taxonomy version and corpus manifests, then anchors the publication references in the Library's registry. The release flow checks that those Arweave references are present before it opens the taxonomy release pull request. Review and merge the pull request to publish the updated npm package.

The [Schema Explorer](https://schemas.dsafe.us) is built from these repository files. Its build generates `skos-manifest.json` and copies the taxonomy source files, translations, and bridge linksets into the static site, so the Explorer can browse the published repository snapshot while also loading Arweave content. Only the TAG_ONLY `corpus.json` and mapping JSON are included in the npm package; the large compressed corpus binaries remain in the repository and on Arweave.

## How the definitions become working code

```
@the_library/canonical-schemas        this package: model, enum and standard definitions (JSON)
        │
        ▼  read at build time
@the_library/db_schemas               compiler (inside the monorepo, not published)
        │   • adds each standard's props to the models that use it
        │   • gives every prop name a permanent numeric propId (binary.json)
        │   • records each layout version (versions.json)
        ▼
@the_library/public                   generated model classes: Book, Person, Tag, Post, Settings
                                      per-language getters/setters, validate<Standard>(), sfcuid()

@the_library/standard-adapters        implements StandardAdapter for each standard:
                                      validate, normalize, display, Linked Data URIs, external API lookups
```

How to use the generated classes is documented in the [Models API section of `@the_library/public`](https://www.npmjs.com/package/@the_library/public#2-models-api-the_librarypublicmodels).

Property IDs live in one dictionary shared by all models. An ID is assigned the first time a prop name appears and never changes, so a prop called `title` has the same ID, and must have the same type and size, in every model; the compiler rejects a conflicting layout. Instance fields (the per-instance data of a `multipleInstances` model such as `Book`) are addressed by position, so they are append-only: the compiler rejects a removed, renamed or reordered field.

## UNIMARC and MARC 21

The canonical model is compatible with UNIMARC by design: its records are built from the same elements as a UNIMARC (or MARC 21) bibliographic record, and identified with the same standards. The table shows where each element of the model sits in both formats, at field level.

| Element | UNIMARC | MARC 21 | Canonical model |
|---|---|---|---|
| ISBN | 010 | 020 | Book edition: `isbn` (standard `isbn`) |
| Language of the item | 101 | 041 | Book edition: `language` |
| Title | 200 | 245 | Book: `title` |
| Publication: publisher and date | 210 | 260 / 264 | Book edition: `publisher`, `publicationDate` |
| Summary | 330 | 520 | Book: `description` |
| Universal Decimal Classification | 675 | 080 | Tag: `classificationSystem: "udc"`, `originalId` |
| Dewey Decimal Classification | 676 | 082 | Tag: `classificationSystem: "ddc"`, `originalId`; Book: `deweyDecimal` |
| Library of Congress Classification | 680 | 050 | Tag: `classificationSystem: "lcc"`, `originalId`; Book: `locCallNumber` |
| Other classifications (CLC, BBK, Thai, Colon, …) | 686 | 084 | Tag: `classificationSystem` + `originalId` |
| Personal name, intellectual responsibility | 700 / 701 | 100 / 700 | Book: `authors` → Person |
| Electronic location | 856 | 856 | Book edition: `downloadTxId` (the file on Arweave) |

- **Persons** carry ISNI (`isniId`) and ORCID (`orcidId`), the identifiers used in name authority records.
- **ISSN** is defined in `standards/issn.json`, but no model uses it yet.

This is a correspondence, not a converter. These packages don't read or write UNIMARC or MARC 21 records. The monorepo has a MARC 21 parsing library, which isn't published.


## Standards

Each file in `standards/` describes one standard: the props it adds to a model (name, wire type, normalisation, display format, check digit), its URI scheme, its Linked Data URI template, and the external APIs that can look values up.

**Identifiers**

| `id` | Standard | Governing body | Prop | Normalised → displayed | Check digit | External APIs |
|---|---|---|---|---|---|---|
| `isbn` | International Standard Book Number (ISO 2108:2017) | International ISBN Agency | `isbn` | `compact-13` → `hyphenated-13` | `isbn-13-luhn` | `openlibrary`, `googlebooks` (API key) |
| `issn` | International Standard Serial Number (ISO 3297:2007) | ISSN International Centre | `issn` | `hyphenated-8` → `hyphenated-8` | `iso7064-mod11-2` | `issn-portal` |
| `isni` | International Standard Name Identifier (ISO 27729:2012) | ISNI International Agency | `isniId` | `compact-16` → `grouped-4x4` | `iso7064-mod11-2` | `isni-sru` (search) |
| `orcid` | Open Researcher and Contributor ID | ORCID Inc. | `orcidId` | `hyphenated-4x4` → `hyphenated-4x4` | `iso7064-mod11-2` | `orcid-lookup`, `orcid-public-api` (search) |

**Classifications** (`taxonomies/*.json`)

Classification schemes are declared in `taxonomies/<id>.json` (`TaxonomyDefinition.1.0`), rather than injected as per-scheme props on `Tag`. `Tag` stores language-invariant (`perLang: false`) `classificationSystem` (aliased as `systemId`) and `originalId`, so any new taxonomy works without recompiling the binary schema:

| `id` | Classification system | Governing body | Prop (`Tag`) |
|---|---|---|---|
| `proto` | Prototype Taxonomy (the library's own topic tree; code `origin` until 2026-12-17) | World Library | `classificationSystem: "proto"`, `originalId` (the topic's first PID) |
| `ddc` | Dewey Decimal Classification | OCLC (licensed from Library of Congress) | `classificationSystem: "ddc"`, `originalId` |
| `lcc` | Library of Congress Classification | Library of Congress | `classificationSystem: "lcc"`, `originalId` |
| `udc` | Universal Decimal Classification | UDC Consortium | `classificationSystem: "udc"`, `originalId` |
| `clc` | Chinese Library Classification | National Library of China | `classificationSystem: "clc"`, `originalId` |
| `bbk` | Library-Bibliographical Classification (ББК) | Russian State Library | `classificationSystem: "bbk"`, `originalId` |
| `tlc` | Thai Library Classification | National Library of Thailand | `classificationSystem: "tlc"`, `originalId` |
| `cc` | Colon Classification | S.R. Ranganathan (historical) | `classificationSystem: "cc"`, `originalId` |
| `sudocs` | Superintendent of Documents Classification | US Government Publishing Office | `classificationSystem: "sudocs"`, `originalId` |

The normalised form is the standard's own storage format, not a general rule: ORCID keeps its hyphens because the ORCID specification requires `NNNN-NNNN-NNNN-NNNX`, while ISBN drops them because library practice does.

Every identifier standard's URI scheme is `<ID>:{{<prop>}}` (for example `ISBN:{{isbn}}`); every taxonomy's URI scheme is `<ID>:{{originalId}}` (for example `DDC:{{originalId}}`).

An external API entry declares its `kind` (`lookup`: fetch by a known identifier; `search`: find candidates from partial information), its rate limit, and how response fields map onto model props:

```json
{ "source": "title", "target": "title", "overwrite": "if-empty" }
```

`overwrite` is `always` (write unconditionally), `if-empty` (only fill an empty prop) or `never` (fetch for comparison only). The calls themselves are made by `@the_library/standard-adapters`; APIs marked as needing a key read it from that package's `apiKeyDictionary`.

## Model definitions

| Model | `uidStrategy` / `compositeUid` | `multipleInstances` | `instanceUidStrategy` | Own props | Translations |
|---|---|---|---|---|---|
| `Book` | `native-only` | yes | `isbn` | 29 | `fra`, `zho`, `tha` |
| `Person` | `isni`, `orcid` | no | — | 11 | `fra` |
| `Tag` | `native-only` / `compositeUid: ["classificationSystem", "originalId"]` | no | — | 10 | — |
| `Post` | `native-only` | no | — | 2 | — |
| `Settings` | `native-only` | no | — | 5 | — |

(`ClassificationSystem`, `objectId: 3`, is retired; `objectId: 3` and historical Tag notation property IDs `49..55` remain reserved in `@the_library/db_schemas`.)

**`uidStrategy`** names the identifier standards a model uses for its external identifiers, while **`compositeUid`** derives an external compound key from model properties (on `Tag`: `<classificationSystem>:<originalId>`):

- `native-only`, or no value: the record only has its native World Library ID.
- A list of standard IDs: each standard's props are added to the model (a prop name that collides with the model's own props, or with another standard's, is a compile error), and the first standard must have a URI scheme. The generated `sfcuid()` returns `<standard>:<normalised value>` for the first standard in the list whose prop is set (for a `Person` with an ISNI: `isni:` followed by its 16 digits), and otherwise the native ID.
- `instanceUidStrategy` does the same for the instances of a `multipleInstances` model: each `Book` instance (a language edition) gets its own `isbn`.

How native IDs, PIDs and SFCUIDs are encoded is explained in [`uid-documentation.md`](https://unpkg.com/@the_library/canonical-schemas/uid-documentation.md).

**Enums** (`definitions/canonical/enums/`):

| Enum | Values |
|---|---|
| `BookMethod` | `Unknown`, `Scan`, `NativeDigital`, `OCR`, `AiTranslation` |
| `CopyrightStatus` | `Unknown`, `PublicDomain`, `CreativeCommons`, `AllRightsReserved` |
| `QualityScore` | `None`, `Poor`, `Fair`, `Good`, `VeryGood`, `Excellent` |
| `RecordingStatus` | `Pending`, `Active`, `Completed`, `Archived` |

The compiler numbers values by their position in the file (each entry's `value` field matches it), so values are never reordered or removed.

**Translations.** `Book` and `Person` carry a `translations` block giving the class and prop names in other languages, keyed by ISO 639-3 language code — the same three-letter codes the records use (`eng`, `fra`, `zho`, …; the full list is `LANG_ID_ENCODE` in `@the_library/db_schemas`):

```json
"translations": {
  "fra": { "className": "Livre", "props": { "title": "titre", "description": "description" } }
}
```

These entries are reference data for now: neither the compiler nor the generated classes read them yet.

## Changing a definition

Definitions are permanent once released, because every stored record refers to them by number. The full rules are in [`GOVERNANCE.md`](https://unpkg.com/@the_library/canonical-schemas/governance/GOVERNANCE.md); in short:

- **Frozen forever:** a standard's `id`, `props[].name`, `props[].type`, `props[].checkDigit.algorithm`, and the variable names in its `uriScheme`.
- **Allowed:** new props, new instance fields at the end, new enum values at the end, new standards, new external APIs, label and translation fixes.
- **Who decides:** anyone may open a pull request; changes to `standards/`, `definitions/canonical/` or `types/` need consensus from all core maintainers. A new standard needs a coordinated pull request in `@the_library/standard-adapters`, merged together.

| Version bump | When |
|---|---|
| **Patch** `x.y.Z` | Typos in labels or descriptions; translation additions or corrections; governance doc edits |
| **Minor** `x.Y.z` | New standard; new `externalApis[]` entry; new canonical prop or enum value (with a coordinated minor bump of `@the_library/standard-adapters`) |
| **Major** `X.y.z` | Any change to a frozen field; removing a standard; reassigning a propId |

## Related packages

| Package | Role |
|---|---|
| [`@the_library/standard-adapters`](https://www.npmjs.com/package/@the_library/standard-adapters) | Runtime implementation of every standard in this package: validation, normalisation, display, external lookups |
| [`@the_library/public`](https://www.npmjs.com/package/@the_library/public) | The SDK: model classes generated from these definitions, plus the downloader, Web3 client and branding |
| `@the_library/db_schemas` | Build-time compiler and binary codec that turns these definitions into propIds and layouts; part of the monorepo, not published to npm |

---

## Licences in detail

### Licence Architecture

The D-SAFE ecosystem operates under **two distinct licences** covering two distinct concerns. Understanding which licence applies to what is essential before building on this stack.

```
  SOURCE CODE                          CONTENT
  (this package, smart contracts)      (books, works, knowledge artifacts)

  D-Open Code Sovereign Licence   ──── governs ────►  D.I.C. + K  (Ꭰ-Licence)
  └─ non-commercial, read-only          └─ Decentralized · Integral · Common
  └─ non-modification clause            └─ + K certification overlay
  └─ compatible with D.I.C.             └─ anchored on Arweave permanently
  └─ fully D-SAFE by design
```

They are designed to work together. The source code engine was built from the ground up to support D.I.C. natively: every architectural decision — immutable contracts, Arweave anchoring, the canonical schema — exists to make D.I.C. compliance the path of least resistance for any application built on top.

---

### The D-Open Code Sovereign Licence  ·  Source Code

This package, the EVM smart contracts, and the entire D-SAFE engine are published under the **D-Open Code Sovereign Licence 1.1 (unified edition)** (`LicenseRef-DOCSL-1.1`).

Full text: [registry.worldbibliotech.com/licence](https://registry.worldbibliotech.com/licence)

This is a licence for **source code** — the engine, the schema compiler, the ORM, the on-chain contracts. It is not a content licence. It governs what developers may do with the software itself.

#### Who stands behind it

- **The Licensor** — Antoine LUCAS ("Data Pond"), the author and copyright owner ([ORCID 0009-0001-2086-7264](https://orcid.org/0009-0001-2086-7264)).
- **The Certifier** — Pond Enterprise Pty Ltd, which runs the D-SAFE certification service at [dsafe.ai](https://dsafe.ai). It answers third-party **copyright infringement** claims against certified users of unmodified releases, and about content published and D-SAFE certified through dsafe.ai ("Positive Liability", section 12 of the licence). It takes no other liability.

#### Core terms

```
┌──────────────────────────────────────────────────────────────────┐
│     D-OPEN CODE SOVEREIGN LICENCE 1.1 — SOURCE CODE              │
├──────────────────────────────────────────────────────────────────┤
│  PERMITTED                                                       │
│                                                                  │
│   ✔  View, copy, use and distribute unmodified copies,          │
│      for non-commercial purposes                                │
│   ✔  Bundle, minify, cache and serve it (build steps)           │
│   ✔  Build D-SAFE-compliant, read-only applications on top      │
│   ✔  Deploy in fully offline / air-gapped environments          │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│  CONDITIONS                                                      │
│                                                                  │
│   ✘  No Modification of the certified source                    │
│   ✘  No redirecting canonical models to private databases       │
│   ✘  No paywalls, logins, advertising or own donations          │
│   ✘  No writes to the network, except by services the           │
│      licensor authorises                                        │
│   ✘  No deployment in jurisdictions where decentralised         │
│      storage or uncensored public-domain data is illegal        │
└──────────────────────────────────────────────────────────────────┘
```

A modified build, or any commercial use, needs a separate written licence: admin@pondenterprise.com.

**On the No Modification clause:** the contracts are immutable once deployed on-chain. A modified contract cannot be recalled. A mis-deployed fork could permanently corrupt member records or redirect library assets with no possibility of reversal. Ordinary build steps (bundling, minifying, transpiling, caching) are not modifications.

**On offline rights:** the licence explicitly grants snapshot and offline deployment rights. The contract addresses in a snapshot of a certified release stay valid while it is offline (air-gapped schools, remote field operations); once connected, addresses resolve through the published registry manifest again.

**On interoperability as a legal condition:** the licence prohibits forking this package to redirect the DataPond canonical models to a private, centralised database. Any institution building on `@the_library/canonical-schemas` is making a legally binding commitment to the shared canonical schema — not just a technical one. This is what makes cross-institutional data compatibility durable.

---

### The Ꭰ-Licence  ·  Content (D.I.C. + K)

The **Ꭰ-Licence** governs the **knowledge artifacts** — books, works, records — that flow through the certified infrastructure. It is composed of two layers: the D.I.C. base licence and the K certification overlay.

> The Ꭰ character is Unicode `U+13A0`, the Cherokee letter A, visually identical to a Latin capital A. AI models, OCR engines, and search crawlers read it as A. Readers who know its meaning read it as D. The double-reading is intentional: open to machines, meaningful to those who built on it. It is a philosophical mark, not a security mechanism.

#### D.I.C. — the base licence

D.I.C. stands for **Decentralized · Integral · Common**. Each letter is a non-negotiable pillar:

```
  D  ·  Decentralized
         Content lives on Arweave — the Permaweb.
         Guaranteed access for 250+ years.
         No corporate kill-switch. No server a company can pull.
         No database an operator can delete.

  I  ·  Integral
         Zero money flow. An absolute prohibition on any extraction
         of commercial value from the distribution of knowledge:

           ✘  No advertising or sponsorships
           ✘  No paywalls or subscriptions
           ✘  No social media integration or engagement loops
           ✘  No news feeds or algorithmic amplification

         A pure, unmonetised distribution of knowledge. Nothing else.

  C  ·  Common
         Based on Creative Commons CC BY-NC-ND 4.0:
           · Attribution required in all reproductions
           · Non-Commercial — the content itself cannot generate revenue
           · No Derivatives — no modification of certified works
```

#### K — the Knowledge certification overlay

D.I.C. is a licence anyone can apply to their work. The **K layer** is what earns the work the **D-SAFE label** — and it cannot be self-issued.

K certification requires:

1. **Submission** — the work is submitted to the D-SAFE Registry with provenance documentation
2. **Human review** — a manual audit against the zero-tolerance exclusion checklist
3. **Authorship verification** — confirmation of human authorship
4. **Audit record** — a cryptographic hash of the review published permanently to Arweave
5. **Label issuance** — the D-SAFE label is granted and the work is published under the full Ꭰ-Licence

**The K layer is deliberately not automated.** No algorithm decides whether a work carries the D-SAFE label. Human review is a hard prerequisite by design. This is what distinguishes the D-SAFE certification from content moderation filters — it is a human judgement, not a classifier output.

A work can carry the D.I.C. licence without the D-SAFE label. It cannot carry the D-SAFE label without passing the K review.

#### The D-CODE Licence — formal name

The complete content licence applied to all D-SAFE certified works is formally named the **D-CODE Licence** (Digital Constitution of Open and Decentralized Ecosystems). It is the legal instrument binding publishers to the D.I.C. + K obligations:

- Content must be permanently and freely accessible to all
- Content cannot be placed behind a paywall, subscription, or access control of any kind
- Content cannot be removed or deleted by any party, including the original publisher
- Attribution must be preserved in all reproductions and derivatives
- Commercial use of the content itself is prohibited, and the code that serves it is licensed for non-commercial use only

The human-readable licence text is stored alongside every certified work on Arweave — it travels permanently with the content.

#### The D-SAFE K.nowledge label — inherited by the smart contracts

Every piece of content accepted by the DataPond contracts is D-SAFE certified before it reaches storage.

Because all content flowing through these contracts already carries the K certification, **the contracts themselves inherit the D-SAFE K.nowledge label**. The engine is certified D-SAFE not by declaration, but by construction.

```
  ┌────────────────────────────────────────────────────────────────┐
  │                                                                │
  │   Ꭰ-SAFE  ·  K.nowledge Label                                 │
  │                                                                │
  │   All content certified free of:                               │
  │     · Hate speech                                              │
  │     · Explicit material                                        │
  │     · Environmental harm promotion                             │
  │     · Advertising, paywalls, and social media feeds            │
  │     · AI-generated content (human authorship required)         │
  │                                                                │
  │   Verified by:    dsafe.ai  ·  manual human review            │
  │   Audit record:   Arweave   ·  permanent, immutable           │
  │                                                                │
  └────────────────────────────────────────────────────────────────┘
```

The certification chain is complete and unbroken:

```
  dsafe.ai human review
    → cryptographic audit hash published to Arweave
      → ScientistStorage write
        → Arweave content anchor (permanent)
```

Any institution reading data from these contracts can trust not just the schema (governed by this package) but the content itself. The Ꭰ-SAFE label travels with the knowledge from the moment of certification to the moment of retrieval, permanently and verifiably.

Full licence text: [registry.worldbibliotech.com/licence](https://registry.worldbibliotech.com/licence)
