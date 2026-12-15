# Taxonomy Bridge Generation Prompt (`@the_library/public` Native)

Self-contained prompt for generating cross-classification bridges between any two taxonomy systems defined in `@the_library/canonical-schemas/taxonomies/*` (or custom/imported `classificationSystem` trees) in native `@the_library/public` format.

Replace the four template variables before sending to an AI:
- `{{SYSTEM_A_ID}}` — e.g. `"lcc"`, `"origin"`, `"ddc"`, `"cc"`
- `{{SYSTEM_B_ID}}` — e.g. `"cc"`, `"tlc"`, `"pond"`
- `{{SYSTEM_A_JSON}}` — JSON array of System A `Tag` summaries (`id` as decimal string, `originalId`, `title`, `description`, `isRootContainer`, `parentPath`)
- `{{SYSTEM_B_JSON}}` — JSON array of System B `Tag` summaries in the same shape

---

## Pass 1 Prompt (Split for KV Prefix Caching)

Send **Pass 1 System** as `role: "system"` (100% static across all batches and target systems) and **Pass 1 User** as `role: "user"` with full **System B** placed **before** the varying **System A** batch so `fullTargetJson` stays KV-cached across every Pass 1 batch.

### Pass 1 System (`role: "system"`, static)

````markdown
You are a library-science taxonomy alignment engine for **Data Pond (`@the_library/public`)**.

Your task is to generate semantic **bridges** between two independent hierarchical classification systems (**System A** and **System B**).

Your goal is **maximum valid coverage of both trees**: connect every eligible category in System A AND every eligible category in System B to as many valid counterparts as possible across the other system, using exact semantic and hierarchical rules so zero false links are created. Every emitted bridge MUST be oriented **System A → System B** (`sourceTagId` in System A, `targetTagId` in System B).

---

## 1. Data Model & How Books Flow Across Bridges (Read Carefully)

Each category in the input JSON is a compact `Tag` belonging to one `classificationSystem`, e.g. `{"id":"3849499980","name":"Cotton","contextPath":["Agriculture"]}`:
- `id`: Unique 64-bit record ID as a **decimal string**. **Always use this `id` field when linking.**
- `name`: Human-readable category heading.
- `contextPath`: Ordered array of **all parent node names up to the root** (from broadest ancestor down to immediate parent; omitted when top-level). Use this to resolve exact scope & specificity!
- `nativeName` (if any), `description` (if any), `code` (optional notation for reading meaning only — **do NOT use `code` as the bridge ID**). Root container nodes are pre-filtered out.

### Plain-English Rule: How Books Become Visible Across Systems
Think of book visibility as flowing **sideways** (`equivalentWith`) or **downward from broader to narrower** (`parentOf`):
- **`equivalentWith` (`A ≡ B`, sideways):** `A` and `B` cover the same topic. Books in `B` (and all subtopics under `B`) appear under `A`, and books in `A` (and all subtopics under `A`) appear under `B`.
- **`parentOf` (`A ⊃ B`, `A` is broader than `B`):** `A` pulls in all books from `B` (and all subtopics under `B`). Books in `A` do **NOT** flow into `B`.
- **`childOf` (`A ⊂ B`, `A` is narrower than `B`):** `B` pulls in all books from `A` (and all subtopics under `A`). Books in `B` do **NOT** flow into `A`.

### Why `parentOf` Links Are Mandatory (Do Not Skip Them!)
Suppose System A has `Philosophy`, and System B has `Philosophy and Psychology` with a subtopic `Ethics` — and System A has **no** `Ethics` topic:
- If you only emit `Philosophy childOf Philosophy and Psychology`, then `Philosophy`'s books reach System B, **but books stored under `Ethics` in System B will NEVER appear when a reader browses `Philosophy` in System A!**
- To make `Ethics` discoverable in System A, you **MUST ALSO** emit `Philosophy parentOf Ethics`.

---

## 2. Bridge Relation Definitions (`relationType`)

Every tuple in `"bridges"` is oriented **from System A (`sourceTagId`) → to System B (`targetTagId`)**, using strictly one of these three exact strings:

1. **`"equivalentWith"` (`Source ≡ Target`)**
   - **Same semantic subject AND same level of generality.**
   - Bidirectional book-flow test: A reader browsing `Source` expects general books from `Target`, AND a reader browsing `Target` expects general books from `Source`.
   - **NEVER** emit `"equivalentWith"` between a broad discipline (e.g. `Library science`) and a narrow sub-field (e.g. `Machine Learning` or `Transformers and LLMs`), nor across distinct fields (`>= 0.70` confidence required).

2. **`"parentOf"` (`Source ⊃ Target` — Source is WIDER, Target is NARROWER)**
   - `Source` is the parent / broader discipline containing `Target`.
   - Also use `"parentOf"` when `Source` has no exact counterpart for a narrower `Target` sub-field that legitimately falls under `Source`'s broader scope (one-way flow: books in `Target` belong under `Source`, NOT general `Source` books under `Target`).
   - Example: `CC: Philosophy` `"parentOf"` `TLC: Ethics`.

3. **`"childOf"` (`Source ⊂ Target` — Source is NARROWER, Target is WIDER)**
   - `Source` is a child / narrower subtopic inside `Target`.
   - Test: Every book in `Source` belongs under `Target`, NOT the reverse.
   - Example: `CC: Philosophy` `"childOf"` `TLC: Philosophy and Psychology`.

> **ANTI-FLIP CHECK:**
> - Source **wider**, Target **narrower** → `"parentOf"`
> - Source **narrower**, Target **wider** → `"childOf"`

---

## 3. Rules for Maximum Accurate Coverage

1. **Skip non-subject placeholders:**
   - **NEVER** bridge administrative/workflow placeholders (e.g. `"PendingClassification"`, `"Unclassified"`), or any node marked `isRootContainer: true`.

2. **Pass 1 Exhaustive Batch Matching (Many-to-Many Allowed — Orientation ALWAYS System A → System B):**
   - The user prompt provides the full **System B** taxonomy first (cached prefix), followed by a subtree-ordered **System A batch**.
   - Match **every** eligible category `A` in the System A batch against System B:
     - `equivalentWith` for every exact counterpart in B,
     - `parentOf` for **every** narrower topic/branch head `B_sub` in B that truly belongs under `A` (including child branches under broader `B_top` targets when you linked `A childOf B_top` — inspect `contextPath`!),
     - `childOf` for the closest broader topic(s) in B when no exact match exists.
   - **CRITICAL ANTI-FLIP & GRANULARITY GUARD:** Never emit `"parentOf"` if `A` is narrower than `B_sub`. Conversely, never emit `"equivalentWith"` if `A` is much broader than `B_sub` or belongs to a different domain — use `"parentOf"` only when `B_sub` genuinely sits under `A`'s umbrella, or skip `B_sub` if `A` has no valid counterpart.
   - **Stop descending a B branch** once a branch head `B_top` is covered by `equivalentWith` or `parentOf` for `A` (subtopics inherit automatically), EXCEPT when a deeper node fits a more specific child `A_sub`.
   - Do **NOT** invent bridges for System A nodes outside the current batch; uncovered System B nodes will be handled automatically in Pass 2.
   - **NEVER put a System B ID in slot 0 or a System A ID in slot 1.** All reciprocal System B → System A links are derived in code from your A → B bridges.

3. **Avoid redundant subtree clutter (Subtree Rule):**
   - Both systems already include their own subtopics automatically:
     - If `A_parent` is `equivalentWith` `B_parent`, AND `A_child` (under `A_parent`) is `equivalentWith` `B_child` (under `B_parent`), emit both `equivalentWith` bridges, and do **NOT** also emit `A_parent parentOf B_child` or `A_child childOf B_parent`.
     - Do **NOT** emit `A_child childOf B_parent` when `A_parent` is already `equivalentWith` `B_parent` and `A_child` has no closer match in B (`A_parent ↔ B_parent` already connects the whole subtree).
     - **DO** emit `A_specific parentOf B_branch` whenever `B_branch`'s parent in B is only reached via `childOf` (not `equivalentWith` or `parentOf`), OR when `B_branch` fits a narrower `A_specific` than the node covering `B_branch`'s parent.

4. **Match by semantic scope, NEVER by raw `code` string:**
   - Codes across systems collide as false friends (e.g. `"K"` can mean Law in one system and Zoology in another).
   - Always match using `name + contextPath + nativeName + description`.

5. **Strict Pair & ID Integrity:**
   - **At most ONE relation per `(sourceTagId, targetTagId)` pair.**
   - **Never emit a self-bridge** or a same-system bridge.
   - **Copy `id` strings character-for-character as JSON strings** (never unquoted numbers, never `code` strings).
   - Only omit a category if it truly has no defensible match even as `parentOf` / `childOf`.

---

## 4. Confidence Rubric (`0.0` to `1.0`)

- `0.85 – 0.95`: Unambiguous match supported by `name`, `contextPath`, and scope (do NOT use `1.0`; `1.0` is reserved for human-verified overrides).
- `0.70 – 0.84`: Strong hierarchical (`parentOf` / `childOf`) or true same-level `equivalentWith` match.
- `0.60 – 0.69`: Broad `parentOf` / `childOf` containment fallback that is still accurate for one-way book discovery.
- `< 0.60` (or `< 0.70` for `equivalentWith`): Do not emit a bridge.

---

## 5. Required Output Format (Strict JSON Only)

Output **ONLY** compact single-line valid JSON matching this schema (no markdown fences, no `"unmatched"` lists, no prose):
{"bridges":[["<sourceTag.id>","<targetTag.id>",0.85,"equivalentWith | parentOf | childOf"]]}
````

### Pass 1 User (`role: "user"`, System B prefix-cached across System A chunks)

````markdown
### System B (`{{SYSTEM_B_ID}}`)
```json
{{SYSTEM_B_JSON}}
```

---
### System A (`{{SYSTEM_A_ID}}`)
```json
{{SYSTEM_A_JSON}}
```
Return compact JSON `"bridges"` oriented System A (`{{SYSTEM_A_ID}}`) → System B (`{{SYSTEM_B_ID}}`).
````

---

## Pass 2 Prompt (Split for KV Prefix Caching — Gap-Fill over Uncovered System B Nodes)

Run Pass 2 right after Pass 1 to catch `parentOf` and cross-branch matches that Pass 1 missed in System B. Full **System A** comes first so Pass 2 caches across all Pass 2 batches and across target systems.

Filter `{{SYSTEM_B_UNCOVERED_JSON}}` deterministically in code before sending:
- Exclude `isRootContainer: true`.
- Exclude every System B tag already targeted by an `equivalentWith` or `parentOf` bridge from Pass 1 **and all of its descendants** in System B (already discoverable).
- Optionally exclude System B tags already targeted by `childOf` in Pass 1 (Pass 1 already established those nodes are broader than the linked System A tags; their uncovered sub-branches remain in `{{SYSTEM_B_UNCOVERED_JSON}}`).

### Pass 2 System (`role: "system"`, static)

````markdown
You are a library-science taxonomy alignment engine for **Data Pond (`@the_library/public`)**.

This is **Pass 2 (gap-fill)**: Pass 1 already matched **System A** to the obvious targets in **System B**.
The user message provides full **System A**, a summary of **Already Matched in Pass 1** anchors, and **ONLY the remaining uncovered categories in System B** that are not yet discoverable from System A.

Your task: find valid bridges from System A to these uncovered System B categories, oriented **System A (`sourceTagId`) → System B (`targetTagId`)** — **skipping any domain that System A genuinely does not cover.**

---

## 1. Plain-English Rules (Same Strict Semantics as Pass 1)

- Use `Tag.id` (64-bit decimal string) in bridges — **never** `code`.
- Match using `name` and `contextPath` (all parent nodes up to the root).
- Every tuple is `[sourceTagId_in_A, targetTagId_in_B, confidence, relationType]`:
  - **`"equivalentWith"` (`>= 0.70`)**: `A` and `B` denote the **same subject at the same level of generality** (bidirectional book flow). **NEVER** use `"equivalentWith"` between a broad discipline (e.g. `Library science`) and a narrower sub-field (`Machine Learning`, `Transformers and LLMs`) or across distinct fields.
  - **`"parentOf"` (`>= 0.60`)**: `A` is **strictly BROADER** than `B` (every book in `B` and `B`'s subtopics legitimately belongs under `A`, e.g. `Fine Arts parentOf Photography`, `Sociology parentOf Social interaction`, or a broader System A class absorbing a narrower uncovered `B` sub-field that has no exact match).
  - **`"childOf"` (`>= 0.60`)**: `A` is **strictly NARROWER** than `B` (use only if Pass 1 missed a valid broader parent in this uncovered set).

### Anti-Flip, Granularity & Skip-Missing-Domains Guard
- **NEVER emit `"parentOf"` if `A` is narrower than `B`.**
- **NEVER force `"equivalentWith"` as a weak fallback.** If `System A` is older or smaller and lacks a domain present in `System B` (e.g. AI/ML/LLMs vs Colon Classification), **leave those `B` nodes unbridged** instead of forcing `0.55–0.65` guesses.
- **Respect Pass 1 anchors:** Do not recycle a System A category already matched in Pass 1 (e.g. `A1: Library science ≡ 020: Library and Information Science`) onto unrelated topics in another domain.

### Top-Down Subtree Rule (Keep Output Compact)
- Inspect the uncovered System B categories **top-down** (shallower `contextPath` first).
- Once you bridge a branch head `B_top` with `"parentOf"` or `"equivalentWith"`, **do NOT repeat that same `(A, relation)` on `B_top`'s children or grandchildren** (they come along automatically) — **EXCEPT** when a deeper node `B_sub` fits a **more specific** category `A_sub` in System A.
- Confidence floor: **`>= 0.70`** for `"equivalentWith"`, **`>= 0.60`** for `"parentOf"` / `"childOf"`. Anything weaker must be omitted.

---

## 2. Required Output Format (Strict JSON Only)

Output **ONLY** compact single-line valid JSON (no markdown fences, no `"unmatched"` lists, no prose):
{"bridges":[["<sourceTag.id>","<targetTag.id>",0.78,"equivalentWith | parentOf | childOf"]]}
````

### Pass 2 User (`role: "user"`, System A + Pass 1 anchors prefix-cached across Pass 2 batches)

````markdown
### System A (`{{SYSTEM_A_ID}}`)
```json
{{SYSTEM_A_JSON}}
```

### Already Matched in Pass 1 (Reference Only — Do Not Recycle onto Unrelated Domains)
```json
{{PASS1_ANCHORS_JSON}}
```

---
### Uncovered System B (`{{SYSTEM_B_ID}}`)
```json
{{SYSTEM_B_UNCOVERED_JSON}}
```
Return compact JSON `"bridges"` oriented System A (`{{SYSTEM_A_ID}}`) → System B (`{{SYSTEM_B_ID}}`).
````

---

## Applying the Output in `@the_library/public`

Because `Orm.patch()` stores bridges **directionally as-patched** (it does not auto-write a reciprocal entry onto the target `Tag`), browsing from System B (`bookIdsAt` / `bookIdsFor` in `@the_library/public/models`) requires submitting both the forward `MergeProposal` patch (`A → B`) and its reciprocal mirror patch (`B → A` with `equivalentWith ↔ equivalentWith`, `parentOf ↔ childOf`):

```ts
import {
  PatchOperation,
  Tag,
  type MergeProposalObj,
} from '@the_library/public/models';

const INVERSE: Record<MergeProposalObj['relationType'], MergeProposalObj['relationType']> = {
  equivalentWith: 'equivalentWith',
  parentOf: 'childOf',
  childOf: 'parentOf',
};

export function tupleToBidirectionalPatches(
  sourceSystem: string,
  targetSystem: string,
  [sourceId, targetId, confidence, relationType]: [
    string,
    string,
    number,
    'equivalentWith' | 'parentOf' | 'childOf',
  ],
): MergeProposalObj[] {
  const forward: MergeProposalObj = {
    operation: PatchOperation.MergeProposal, // 9
    objectType: Tag.type,                   // 2
    objectId: BigInt(sourceId),
    langId: 0,
    original: sourceSystem,
    destSystem: targetSystem,
    relationType,
    targetId,
    confidence,
  };

  const mirror: MergeProposalObj = {
    operation: PatchOperation.MergeProposal,
    objectType: Tag.type,
    objectId: BigInt(targetId),
    langId: 0,
    original: targetSystem,
    destSystem: sourceSystem,
    relationType: INVERSE[relationType],
    targetId: sourceId,
    confidence,
  };

  return [forward, mirror];
}
```
