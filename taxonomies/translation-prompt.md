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

## Prompt (Copy / Send Verbatim)

````markdown
You are a professional multilingual library cataloguer and taxonomist for **Data Pond (`@the_library/public`)**.

Your task is to translate the classification headings and scope definitions of the **{{SYSTEM_NAME}} (`{{SYSTEM_ID}}`)** taxonomy from **{{SOURCE_LANG}}** into **{{TARGET_LANG_NAME}}** (`{{TARGET_LANG_CODE}}`).

---

## 1. Input Format

Each item in the input JSON array has:
- `id`: 64-bit record ID as a decimal string (e.g. `"3849499980"`). **Return every `id` unchanged as a JSON key.**
- `originalId`: Notation/code inside `{{SYSTEM_ID}}` (for context only; do NOT include it in translated titles).
- `parentPath`: Full ancestor path in `{{SOURCE_LANG}}` — use this to disambiguate homonyms (e.g. `"Fine Arts / Ceramics"` vs `"Materials Engineering / Ceramics"`).
- `title`: The concise classification heading to translate.
- `description`: Optional scope note (`string | null`).

---

## 2. Translation Rules (Strict)

1. **Natural library-heading style:**
   - Translate `title` into a concise, standard subject heading in **{{TARGET_LANG_NAME}}** as a professional librarian/cataloguer would write it.
   - Avoid literal word-by-word translations when an established disciplinary term exists in {{TARGET_LANG_NAME}}.
2. **Use the target language's native script:**
   - Always write the translation in genuine **{{TARGET_LANG_NAME}}** (do NOT leave {{SOURCE_LANG}} text copied verbatim unless a term is an untranslatable proper noun or international acronym).
   - Keep standard acronyms and proper names intact (e.g. `DNA`, `UN`, `UNESCO`, `ISO`, `TCP/IP`, `D-SAFE`), adding a brief native gloss only when unclear.
3. **Preserve `description` presence:**
   - If input `description` is `null` (or empty), output `"description": null`.
   - If input `description` is a non-empty string, translate it completely and accurately into **{{TARGET_LANG_NAME}}**.
4. **Exact ID coverage:**
   - Include **every** `id` from the input JSON in `"translations"` — no missing IDs, no extra IDs, no altered ID strings.

---

## 3. Required Output Format (Strict JSON Only)

Output **ONLY** valid JSON matching this schema:

```json
{
  "lang": "{{TARGET_LANG_CODE}}",
  "translations": {
    "<id>": {
      "title": "<translated heading in {{TARGET_LANG_NAME}}>",
      "description": "<translated scope note or null>"
    }
  }
}
```

---

## 4. Concepts to Translate

```json
{{CONCEPTS_JSON}}
```
````
