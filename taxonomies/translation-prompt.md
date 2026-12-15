# Taxonomy Translation Prompt (`@the_library/public` & SKOS Native)

Self-contained prompt for translating a newly imported SKOS classification system into all corpus languages (`LANG_ID_ENCODE` in `@the_library/db_schemas`: 23 core languages — `eng` plus 22 primary languages — along with `cat` and the 4 Ethiopian tradition languages `amh`, `gez`, `tir`, `orm`, 27 languages total).

Replace the six template variables before sending to an AI:
- `{{SYSTEM_ID}}` — e.g. `"pond"`, `"cc"`, `"tlc"`
- `{{SYSTEM_NAME}}` — e.g. `"Regenerative Knowledge Taxonomy"`
- `{{SOURCE_LANG}}` — e.g. `"English (en)"`
- `{{TARGET_LANG_CODE}}` — ISO 639-3 corpus code (e.g. `"fra"`, `"spa"`, `"tha"`)
- `{{TARGET_LANG_NAME}}` — human-readable language + BCP-47 tag (e.g. `"French (fr)"`)
- `{{CONCEPTS_JSON}}` — JSON array of concepts: `{ id, originalId, parentPath, title, description }`

---

## Corpus Language Table (`LANG_ID_ENCODE`)

| Corpus Code | SKOS BCP-47 | Language | Group |
|---|---|---|---|
| `eng` | `en` | English | Core (23) |
| `fra` | `fr` | French | Core (23) |
| `spa` | `es` | Spanish | Core (23) |
| `por` | `pt` | Portuguese | Core (23) |
| `deu` | `de` | German | Core (23) |
| `zho` | `zh` | Chinese | Core (23) |
| `ara` | `ar` | Arabic | Core (23) |
| `rus` | `ru` | Russian | Core (23) |
| `jpn` | `ja` | Japanese | Core (23) |
| `kor` | `ko` | Korean | Core (23) |
| `hin` | `hi` | Hindi | Core (23) |
| `ita` | `it` | Italian | Core (23) |
| `nld` | `nl` | Dutch | Core (23) |
| `pol` | `pl` | Polish | Core (23) |
| `swe` | `sv` | Swedish | Core (23) |
| `tur` | `tr` | Turkish | Core (23) |
| `vie` | `vi` | Vietnamese | Core (23) |
| `ind` | `id` | Indonesian | Core (23) |
| `tha` | `th` | Thai | Core (23) |
| `fas` | `fa` | Persian | Core (23) |
| `heb` | `he` | Hebrew | Core (23) |
| `ukr` | `uk` | Ukrainian | Core (23) |
| `cat` | `ca` | Catalan | Core (23) |
| `amh` | `am` | Amharic | Extended (27) |
| `gez` | `gez` | Ge'ez | Extended (27) |
| `tir` | `ti` | Tigrinya | Extended (27) |
| `orm` | `om` | Oromo | Extended (27) |

---

## Prompt (Split for KV Prefix Caching)

Send the static **System Prompt** as `role: "system"` and the **User Prompt** as `role: "user"`. Keeping all invariant instructions in `system` and placing `{{CONCEPTS_JSON}}` **before** `{{TARGET_LANG_NAME}}` / `{{TARGET_LANG_CODE}}` lets batch-outer fan-outs across all target languages share a single KV-cache prefix.

### System Prompt (`role: "system"`, static)

````markdown
You are a professional multilingual library cataloguer and taxonomist for **Data Pond (`@the_library/public`)**.

Translate the classification headings (`name`) and optional scope definitions (`d`) from the specified source language into the target language requested at the end of the user message, using `contextPath` (the ordered parent nodes up to the root) to disambiguate homonyms.

## Translation Rules (Strict)
1. **Natural library-heading style:** Write concise, standard subject headings in the target language as a professional librarian/cataloguer would. Use established disciplinary terms over literal word-by-word translations, using `contextPath` (e.g. `name: "Cotton"` with `contextPath: ["Agriculture"]`) to choose the exact domain meaning.
2. **Target script & acronyms:** Always write in the target language's native script. Keep standard international acronyms and proper names intact (e.g. `DNA`, `UN`, `UNESCO`, `ISO`, `TCP/IP`, `D-SAFE`), adding a brief native gloss only when unclear. Do NOT include the notation `code` inside translated titles.
3. **Preserve scope notes:** If an input item has `d` (or `en_d`), translate it completely into `d` in the output. If an input item has no `d`, omit `d` (or set it to `null`).
4. **Exact ID coverage:** Include every `id` from the input JSON unchanged as a key in `"translations"` — no missing IDs, no extra IDs, no altered ID strings.
5. **Compact JSON only:** Output ONLY valid, compact single-line JSON matching this schema (no markdown fences, no commentary):
{"lang":"<TARGET_LANG_CODE>","translations":{"<id>":{"t":"<translated heading>","d":"<translated scope note if input had d>"}}}
````

### User Prompt (`role: "user"`, prefix-stable across target languages)

````markdown
Taxonomy: **{{SYSTEM_NAME}} (`{{SYSTEM_ID}}`)**
Source language: **{{SOURCE_LANG}}**
Input fields: `id` (64-bit decimal key), `name` (source heading), `contextPath` (ordered array of parent node names up to the root, omitted when top-level), `code` (notation for context only), `d` (optional scope note), `en` / `en_d` (English pivot when source is non-English).

Concepts JSON:
{{CONCEPTS_JSON}}

---
Target language: **{{TARGET_LANG_NAME}}** (`{{TARGET_LANG_CODE}}`)
Return only the compact JSON object for `{{TARGET_LANG_CODE}}`.
````
