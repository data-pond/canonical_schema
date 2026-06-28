# D-Library UID System — Developer & Librarian Reference

This document explains how every record in the D-Library is identified: what the numbers and letters in an ID mean, when each format is used, and why the system works the way it does.

---

## 1. Why there are multiple ID formats

Every entity (Book, Person, Tag) in the D-Library has **three representations of the same underlying identity**. They all refer to the same record — they are not three different IDs, they are three views of one number.

| Layer | Example | Stored? | Human-readable? |
|---|---|---|---|
| **wireId** | `4740` | Yes — inside binary data | No |
| **base-34 body** | `000043E` | No — computed on demand | Partially |
| **SFCUID** | `DL:C:BK:000043E{check}` | No — computed on demand | Yes |

The wireId is the only thing stored on-chain and in Arweave sidecars. Everything else is derived from it when needed. This means IDs never take up permanent storage beyond the wireId integer itself.

---

## 2. The wireId — the permanent anchor

The **wireId** is a 32-bit unsigned integer (`u32`), assigned at creation time by the on-chain counter. It never changes, never moves, and can never be reassigned.

- Canonical entities (librarian-created): wireId values 1 – 2,147,483,647 (`0x00000001` – `0x7FFFFFFF`)
- User-created entities: wireId values 2,147,483,648 – 4,294,967,295 (`0x80000000` – `0xFFFFFFFF`)

The wireId itself is never shown to users or in URLs. It is only used internally in the binary codec, sidecar files, and on-chain counters.

---

## 3. The base-34 encoding

To convert a wireId into something human-readable, it is encoded in **base-34**.

**Base-34 alphabet:** `0123456789ABCDEFGHJKLMNPQRSTUVWXYZ`

That is digits 0–9, plus all uppercase letters A–Z, **except I and O** (removed to prevent confusion with 1 and 0 when handwritten or read aloud).

The wireId is encoded as a **7-character base-34 string**, zero-padded on the left:

```
wireId 4740  → 000043E
wireId 847   → 00000QX
wireId 812   → 00000PW
wireId 510   → 00000F0
wireId 1     → 0000001
```

34^7 = 52,523,350,144 — far larger than 2^32 (4,294,967,295), so every possible wireId fits in 7 characters with room to spare.

---

## 4. The three SFCUID modes

**SFCUID** stands for *Standards-First Canonical UID*. Every entity has at least one SFCUID — it is the human-readable identifier used in URLs, exports, and display.

There are three modes. Which mode is used depends on whether the entity maps to an external standard (like ISBN or ISNI).

---

### 4.1 Mode N — Native D-Library identifier

Mode N is the **permanent anchor** identifier. Every entity gets one, regardless of whether it has an external standard. It is always available and always decodes to a wireId without any network call.

**Format:**

```
DL : {scope} : {typePrefix} : {base34body}{checkChar}
```

**Position-by-position breakdown:**

```
D  L  :  C  :  B  K  :  0  0  0  0  4  3  E  {X}
│  │     │     │  │     └──────────────────┘  └──┘
│  │     │     └──┘     7-char base-34 body   check
│  │     │              (wireId in base-34)   character
│  │     │
│  │     scope:
│  │       C = Canonical (librarian-assigned)
│  │       U = User-created
│  │
│  └─ "L" — Library
└──── "D" — DataPond namespace
```

**Full example:**

```
DL:C:BK:000043E{check}     — Canonical Book, wireId 4740
DL:C:BI:00000QX{check}     — Canonical BookInstance, wireId 847
DL:C:PR:00000PW{check}     — Canonical Person, wireId 812
DL:C:TG:00000F0{check}     — Canonical Tag, wireId 510
DL:U:BK:000014X{check}     — User-created Book
```

> **Note on `{check}`:** The check character is a single character computed by the ISO 7064 MOD 37-2 algorithm over the 9-character input (2-char type prefix + 7-char body). It is not hand-computed in this document — always use `encodePID()` from the implementation to obtain the real value.

#### 4.1.1 The scope character (C vs U)

The scope is the second segment of the Mode N SFCUID:

| Scope | Meaning | wireId range |
|---|---|---|
| `C` | **Canonical** — created by a librarian via the official pipeline | 1 – 2,147,483,647 |
| `U` | **User-created** — created by an end user in their personal library | 2,147,483,648 – 4,294,967,295 |

The top bit of the wireId determines the scope: if bit 31 is 0 → Canonical; if bit 31 is 1 → User-created. Both scopes participate in the same encoding and routing system.

#### 4.1.2 Type prefix table

The two-character type prefix identifies the entity type:

| Prefix | Entity | Description |
|---|---|---|
| `BK` | Book | A bibliographic Work (FRBR Work level). One Book may have many BookInstances. |
| `BI` | BookInstance | A specific Manifestation of a Book (one language, one file format, one digitization method). |
| `PR` | Person | An author, editor, illustrator, or other named contributor. |
| `TG` | Tag | A subject classification, topic, or collection tag. |
| `SQ` | Series / Sequence | A named series (e.g., a textbook series or lecture sequence). |
| `OR` | Organization | A publisher, institution, or body (reserved for future use). |

#### 4.1.3 The check character

The final character of the Mode N SFCUID (and of the bare PID) is a check character computed using **ISO 7064 MOD 37-2** over the 9-character input (type prefix + body). Its purpose is to catch transcription errors — if a single character is wrong or two adjacent characters are swapped, the check character will not validate.

The check character is drawn from the 37-character set `0–9 A–Z *`, where `*` is output as `X`. Because the base-34 body excludes `I` and `O`, there is a disambiguation rule: if the computed check character is `I`, emit `J`; if it is `O`, emit `P`.

---

### 4.2 Mode S — Standard-backed identifier

Mode S is used when an entity maps directly to an **external bibliographic standard** — a number like an ISBN, ISNI, ORCID, or DDC class. Mode S is the **canonical URL and display identity** for these entities.

**Format:**

```
{standardId}:{normalizedValue}
```

The `standardId` is always **lowercase** (the `id` field from the standard's definition file).

**Examples:**

```
isbn:9780262033848          — a BookInstance identified by its ISBN-13
isni:0000000121032683       — a Person identified by their ISNI
orcid:0000-0002-1825-0097   — a Person identified by their ORCID
ddc:510                     — a Tag mapped to DDC class 510 (Mathematics)
```

**What "standards-backed" means in practice:**

- For a **Book**, the ISBN identifies a specific edition (BookInstance), not the Work itself. The URL `/book-instance/isbn:9780262033848` leads to one specific language+format of a book. The Work-level URL is always Mode N.
- For a **Person**, ISNI is the preferred standard; ORCID is used alongside it, especially for researchers.
- For a **Tag**, DDC (Dewey Decimal Classification) notation maps 1:1 to a subject class. Tags without a DDC notation use Mode N as fallback.

**Important:** `isbn:` (lowercase) is the URL/routing form. The uppercase `ISBN:` prefix (as in `ISBN:978-0-262-03384-8`) is the MARC/linked-data export form. These are two different contexts — do not mix them.

---

### 4.3 Mode DERIVED — Non-default instances

Mode DERIVED is used for BookInstances that were created from a standards-backed source but are not the original edition — for example, an AI translation or a specific scan of a book that already has an ISBN.

**Format:**

```
DL:{scope}:DERIVED:{sourceSFCUID}:{discriminatorValues}
```

**Examples:**

```
DL:C:DERIVED:isbn:9780262033848:gemini-eng   — Gemini English translation of that ISBN
DL:C:DERIVED:isbn:9780262033848:claude-fra   — Claude French translation of that same book
```

The `discriminatorValues` are the concatenated values of the instance's `identityComponent` fields (in their declaration order, joined with `:`). In the Book model, `language` is the identity component, so the discriminator is the language code.

Mode DERIVED URLs require the router to wait for the ExternalIdCrosswalk Worker to be ready before resolving.

---

## 5. The bare PID vs Mode N SFCUID vs Linked Data URI

These three look similar but are used in different contexts:

| Form | Example | Used for |
|---|---|---|
| **Bare PID** | `BK000043E{check}` | Compact storage reference, MARC field 001, internal cross-references |
| **Mode N SFCUID** | `DL:C:BK:000043E{check}` | URL routing, display, sharing, `toPID()` return value |
| **Linked Data URI** | `https://datapond.earth/id/book/BK000043E{check}` | RDF/JSON-LD export, semantic web interoperability |

The bare PID is the Mode N SFCUID without the `DL:{scope}:` prefix. The Linked Data URI wraps the bare PID in a dereferenceable HTTPS URL under `datapond.earth/id/`.

Content negotiation at the Linked Data URI returns:
- `application/ld+json` → JSON-LD (schema.org + BIBO + D-Library vocabulary)
- `text/turtle` → RDF/Turtle
- `application/xml` → MARCXML
- `text/html` → human-readable record page (default)

---

## 6. Which identifier is canonical for each entity

| Entity | `uidStrategy` | Canonical URL form | Fallback |
|---|---|---|---|
| Book (Work) | `native-only` | `DL:C:BK:{body}{check}` | — (Mode N always) |
| BookInstance | `instanceUidStrategy: ["isbn"]` | `isbn:9780262033848` | `DL:C:BI:{body}{check}` |
| Person | `["isni", "orcid"]` | `isni:0000000121032683` | `DL:C:PR:{body}{check}` |
| Tag | `["ddc"]` | `ddc:510` | `DL:C:TG:{body}{check}` |

A Book is always Mode N — ISBN identifies an *edition* (BookInstance), not the Work itself. A single Work can have hundreds of editions, each with its own ISBN and its own BookInstance record.

---

## 7. For librarians: what this means in practice

**When you look at a record URL**, you can decode it immediately:

- `/book/DL:C:BK:000043E{check}` → a canonical Book, wireId 4740. The `BK` tells you it's a Book (Work); `C` tells you it was assigned by a librarian.
- `/book-instance/isbn:9780262033848` → a specific edition identified by ISBN. The system will look up which Book it belongs to automatically.
- `/person/isni:0000000121032683` → a Person whose ISNI number is `0000000121032683`.
- `/tag/ddc:510` → the Tag representing DDC class 510 (Mathematics).

**When a book has no ISBN** (for example, a handwritten manuscript digitized without a commercial edition), its BookInstance gets a Mode DERIVED ID based on the Book's native ID plus the language and method. The URL will look like `/book-instance/DL:C:DERIVED:DL:C:BK:000043E{check}:eng`.

**Scope C vs U:** Records you create as a librarian through the official pipeline are Canonical (C). Records users create in their personal libraries are User-created (U). Both types share the same ID format — the only difference is the scope letter and the wireId range.

**The check character** at the end of every PID is a built-in safeguard. If someone misreads a digit or transposes two characters, the system will immediately flag the ID as invalid rather than silently looking up the wrong record. Think of it like the check digit on an ISBN or a credit card number.

---

## 8. For developers: implementation notes

### 8.1 `toPID()` vs `sfcuid()`

Every model class has two identity methods:

- **`toPID()` / `toNativePID()`** — always returns the Mode N SFCUID (`DL:C:BK:...`). Synchronous, no worker needed. Available on every entity regardless of `uidStrategy`.
- **`sfcuid()`** — returns Mode S when a standard prop is populated, otherwise falls back to Mode N. Only present on `standards-first` models (`uidStrategy: string[]`). Not present on `native-only` models (e.g., Book Work level).

### 8.2 Priority for `sfcuid()`

When a model declares multiple standards (e.g., `uidStrategy: ["isni", "orcid"]` on Person), `sfcuid()` tries them in declaration order and returns the first populated one:

```typescript
sfcuid(): string {
  if (this.isniId)  return `isni:${ISNIAdapter.normalize(this.isniId)}`;
  if (this.orcidId) return `orcid:${ORCIDAdapter.normalize(this.orcidId)}`;
  return this.toNativePID();
}
```

### 8.3 Router resolution latency

| SFCUID mode | How the router resolves it | Blocks rendering? |
|---|---|---|
| Mode N | Synchronous — decodes inline via `decodePID()` | Never |
| Mode S | Async — looks up wireId in the ExternalIdCrosswalk Worker | Only when Worker cold |
| Mode DERIVED | Async — looks up instance index in the ExternalIdCrosswalk Worker | Yes, until Worker warm |

For direct navigation to a non-default instance URL (Mode DERIVED), the router waits until both the extended sidecar and the Crosswalk Worker are ready before mounting the component. This is intentional — rendering with incomplete data would show the wrong instance.

### 8.4 Standard props are ORM artifacts, not annotations

The `isbn` prop on a BookInstance is **not** a plain string stored alongside other fields. It is injected by the code generator from the `isbn.json` StandardDefinition in `@the_library/canonical-schemas`. The generated prop carries:

- Validation method (`validateIsbn()`)
- Normalized getter (`isbnNormalized`)
- External API methods (`fetchFromOpenlibrary()`, `fetchFromGooglebooks()`)
- A stable propId from the reserved canonical range (128–255)

No model may declare its own `isbn` field separately — only `instanceUidStrategy: ["isbn"]` in the model definition, and the codegen handles the rest.

### 8.5 Encoding and decoding PIDs

Use `encodePID(wireId, typePrefix, scope)` from the models package. Do **not** hand-compute base-34 bodies or check characters — the ISO 7064 MOD 37-2 check algorithm includes an I/O disambiguation rule (if computed check = `I` → emit `J`; if computed check = `O` → emit `P`) that is easy to get wrong by hand.

The bodies shown in this document (e.g., `000043E` for wireId 4740) are correct. Check characters are shown as `{check}` because they depend on the type prefix — `BK000043E` and `PR000043E` have different check characters.

### 8.6 The `@the_library/canonical-schemas` package

The canonical definitions used throughout this system live in `packages/canonical-schemas`. This package:
- Exports TypeScript interfaces (`StandardAdapter`, `StandardDefinition`)
- Contains JSON governance files for each standard (`standards/isbn.json`, `standards/isni.json`, etc.)
- Contains model definition files (`definitions/canonical/Book.json`, `Person.json`, `Tag.json`)
- Contains enum definitions (`definitions/canonical/enums/`)
- Has **no runtime code** — it is types and governance data only

The runtime adapter implementations (validation, normalization, external API calls) live in `packages/standard-adapters` (`@the_library/standard-adapters`), which depends on `canonical-schemas` but is never imported by it.
