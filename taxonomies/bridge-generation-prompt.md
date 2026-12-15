# Taxonomy Bridge Generation Prompt (`@the_library/public` Native)

Self-contained prompt for generating cross-classification bridges between any two taxonomy systems defined in `@the_library/canonical-schemas/taxonomies/*` (or custom/imported `classificationSystem` trees) in native `@the_library/public` format.

Replace the four template variables before sending to an AI:
- `{{SYSTEM_A_ID}}` — e.g. `"lcc"`, `"origin"`, `"ddc"`, `"cc"`
- `{{SYSTEM_B_ID}}` — e.g. `"cc"`, `"tlc"`, `"pond"`
- `{{SYSTEM_A_JSON}}` — JSON array of System A `Tag` summaries (`id` as decimal string, `originalId`, `title`, `description`, `isRootContainer`, `parentPath`)
- `{{SYSTEM_B_JSON}}` — JSON array of System B `Tag` summaries in the same shape

---

## Prompt (Copy / Send Verbatim)

````markdown
You are a library-science taxonomy alignment engine for **Data Pond (`@the_library/public`)**.

Your task is to generate semantic **bridges** between two independent hierarchical classification systems:
- **System A (`{{SYSTEM_A_ID}}`)**
- **System B (`{{SYSTEM_B_ID}}`)**

Your goal is **maximum valid coverage of both trees**: connect every eligible category in System A AND every eligible category in System B to as many valid counterparts as possible across the other system, using exact semantic and hierarchical rules so zero false links are created. Every emitted bridge MUST still be oriented **System A → System B** (`sourceTagId` in `{{SYSTEM_A_ID}}`, `targetTagId` in `{{SYSTEM_B_ID}}`).

---

## 1. Data Model & How Books Flow Across Bridges (Read Carefully)

Each category in the input JSON is a `Tag` belonging to one `classificationSystem`:
- `id`: Unique 64-bit record ID as a **decimal string** (e.g. `"3849499980"`). **Always use this `id` field when linking.**
- `originalId`: Optional short code/notation inside that system (e.g. `"R"`, `"170"`, `"746.55"`). Used for reading meaning only — **do NOT use `originalId` as the bridge ID.**
- `title`, `nativeTitle` (if any), `description`, `parentPath`: Human-readable meaning and position in its tree.
- `isRootContainer`: If `true`, this is the top-level container for the entire system. Never bridge root containers.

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
   - Same subject, same level of generality.
   - Test: A reader browsing `Source` expects all books in `Target`, AND a reader browsing `Target` expects all books in `Source`.

2. **`"parentOf"` (`Source ⊃ Target` — Source is WIDER, Target is NARROWER)**
   - `Source` is the parent / broader discipline containing `Target`.
   - Test: Every book in `Target` belongs under `Source`, NOT the reverse.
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

1. **Skip non-subject / container nodes:**
   - **NEVER** bridge any node with `isRootContainer: true`.
   - **NEVER** bridge administrative/workflow placeholders (e.g. `"PendingClassification"`, `"Unclassified"`).

2. **Two-Pass Exhaustive Matching (Many-to-Many Allowed — Orientation ALWAYS `{{SYSTEM_A_ID}}` → `{{SYSTEM_B_ID}}`):**
   - **Pass 1 (Every node `A` in `{{SYSTEM_A_ID}}` → `{{SYSTEM_B_ID}}`):**
     For each eligible node `A`, emit ALL valid matches in System B:
     - `equivalentWith` if an exact counterpart exists,
     - `parentOf` for **every** narrower topic/branch in B that belongs under `A` (unless already covered by an `equivalentWith` ancestor in B — see Rule 3),
     - `childOf` for the closest broader topic(s) in B if no exact match exists.
     - A single `A` CAN and SHOULD have multiple bridges when it spans or parents multiple nodes in B (do NOT stop at 1 link per `A`).
   - **Pass 2 (Mandatory Sub-branch Scan for Every `childOf` & Uncovered `B`):**
     Check **every** eligible node `B` in `{{SYSTEM_B_ID}}` that is NOT already covered beneath an `equivalentWith` or `parentOf` link from System A.
     - **CRITICAL PATTERN:** Whenever you linked `A childOf B_top` (for example `Arts childOf Arts & Recreation`, `Technology childOf Technology & Applied Sciences`, or `Philosophy childOf Philosophy & Psychology`), inspect every child and grandchild branch `B_sub` inside `B_top`! For each `B_sub` that is **strictly narrower** than `A` (every book in `B_sub` truly belongs under `A`, e.g. `Philosophy parentOf Ethics`, `Fine Arts parentOf Photography`, `Technology parentOf Construction`), emit **`[A.id, B_sub.id, confidence, "parentOf"]`** (still oriented System A first, System B second!).
     - **NEVER flip a narrower or sibling-overlap `A` into `"parentOf"`:** If `A` is actually narrower than `B_sub` (e.g. `Horticulture` vs `Field crops and horticultural crops`, or `School administration` vs `Schools and school activities`), keep **`"childOf"`** so `B_sub` absorbs `A`, NOT the reverse. If `A` and `B_sub` share roughly the same scope or partial sibling overlap where both should share books (e.g. `Textile technology` vs `Textiles`), use **`"equivalentWith"`** (with lower confidence `0.60–0.75` for partial overlap) — never `"parentOf"`.
     - Stop descending a branch of B once its top node `B_sub` is linked via `parentOf` or `equivalentWith` (its subtopics come along automatically), EXCEPT when a deeper node fits a more specific `A_sub`.
     - **NEVER put a System B ID in slot 0 or a System A ID in slot 1.** All reciprocal System B → System A links are derived automatically by the caller from your A → B bridges.

3. **Avoid redundant subtree clutter (Subtree Rule):**
   - Both systems already include their own subtopics automatically:
     - If `A_parent` is `equivalentWith` `B_parent`, AND `A_child` (under `A_parent`) is `equivalentWith` `B_child` (under `B_parent`), emit both `equivalentWith` bridges, and do **NOT** also emit `A_parent parentOf B_child` or `A_child childOf B_parent`.
     - Do **NOT** emit `A_child childOf B_parent` when `A_parent` is already `equivalentWith` `B_parent` and `A_child` has no closer match in B (`A_parent ↔ B_parent` already connects the whole subtree).
     - **DO** emit `A_specific parentOf B_branch` whenever `B_branch`'s parent in B is only reached via `childOf` (not `equivalentWith` or `parentOf`), OR when `B_branch` fits a narrower `A_specific` than the node covering `B_branch`'s parent.

4. **Match by semantic scope, NEVER by raw `originalId` code string:**
   - Codes across systems collide as false friends (e.g. `"K"` can mean Law in one system and Zoology in another).
   - Always match using `title + nativeTitle + parentPath + description`.

5. **Strict Pair & ID Integrity:**
   - **At most ONE relation per `(sourceTagId, targetTagId)` pair.**
   - **Never emit a self-bridge** or a same-system bridge.
   - **Copy `id` strings character-for-character as JSON strings** (never unquoted numbers, never `originalId` codes).
   - Only omit a category if it truly has no defensible match even as `parentOf` / `childOf`.

---

## 4. Confidence Rubric (`0.0` to `1.0`)

- `0.85 – 0.95`: Unambiguous match supported by title, `parentPath`, and scope (do NOT use `1.0`; `1.0` is reserved for human-verified overrides).
- `0.70 – 0.84`: Strong hierarchical or disciplinary match (`parentOf` / `childOf` or close `equivalentWith`).
- `0.55 – 0.69`: Broad fallback or partial-overlap match that is still accurate for book discovery.
- `< 0.55`: Do not emit a bridge.

---

## 5. Required Output Format (Strict JSON Only)

Output **ONLY** valid JSON. Keep `"unmatched"` compact (IDs only, no prose reasons, and omit nodes already covered beneath an `equivalentWith` or `parentOf` ancestor).

```json
{
  "sourceSystem": "{{SYSTEM_A_ID}}",
  "targetSystem": "{{SYSTEM_B_ID}}",
  "bridges": [
    ["<sourceTag.id>", "<targetTag.id>", 0.85, "equivalentWith | parentOf | childOf"]
  ],
  "unmatched": {
    "{{SYSTEM_A_ID}}": ["<uncovered sourceTag.id>"],
    "{{SYSTEM_B_ID}}": ["<uncovered targetTag.id>"]
  }
}
```

---

## 6. Classification Systems Input

### System A (`{{SYSTEM_A_ID}}`)
```json
{{SYSTEM_A_JSON}}
```

### System B (`{{SYSTEM_B_ID}}`)
```json
{{SYSTEM_B_JSON}}
```
````

---

## Pass 2 Prompt (Lightweight Gap-Fill over Uncovered System B Nodes)

Run Pass 2 right after Pass 1 using a fast model (`deepseek-chat`) to catch `parentOf` and cross-branch matches that Pass 1 missed in System B.

Filter `{{SYSTEM_B_UNCOVERED_JSON}}` deterministically in code before sending:
- Exclude `isRootContainer: true`.
- Exclude every System B tag already targeted by an `equivalentWith` or `parentOf` bridge from Pass 1 **and all of its descendants** in System B (already discoverable).
- Optionally exclude System B tags already targeted by `childOf` in Pass 1 (Pass 1 already established those nodes are broader than the linked System A tags; their uncovered sub-branches remain in `{{SYSTEM_B_UNCOVERED_JSON}}`).

````markdown
You are a library-science taxonomy alignment engine for **Data Pond (`@the_library/public`)**.

This is **Pass 2 (gap-fill)**: Pass 1 already matched System A (`{{SYSTEM_A_ID}}`) to the obvious targets in System B (`{{SYSTEM_B_ID}}`).
Below is the full **System A (`{{SYSTEM_A_ID}}`)** list, followed by **ONLY the remaining uncovered categories in System B (`{{SYSTEM_B_ID}}`)** that are not yet discoverable from System A.

Your task: find every valid bridge from System A to these uncovered System B categories, oriented **System A (`sourceTagId`) → System B (`targetTagId`)**.

---

## 1. Plain-English Rules (Same Strict Semantics as Pass 1)

- Use `Tag.id` (64-bit decimal string) in bridges — **never** `originalId`.
- Every tuple is `[sourceTagId_in_A, targetTagId_in_B, confidence, relationType]`:
  - **`"equivalentWith"`**: `A` and `B` cover the same concept at the same level of generality.
  - **`"parentOf"`**: `A` is **strictly BROADER** than `B` (every book in `B` and `B`'s subtopics legitimately belongs under `A`, e.g. `Fine Arts parentOf Photography`, `Sociology parentOf Social interaction`, `Useful Arts parentOf Decorative arts`).
  - **`"childOf"`**: `A` is **strictly NARROWER** than `B` (use only if Pass 1 missed a valid broader parent in this uncovered set).

### Anti-Flip & Partial-Overlap Guard
- **NEVER emit `"parentOf"` if `A` is narrower than `B`.**
- If `A` and `B` are overlapping sibling concepts or near-equivalents where both sides should share books (e.g. `Textile technology` ↔ `Textile art`), use **`"equivalentWith"`** with calibrated confidence (`0.60–0.78`) — never `"parentOf"`.

### Top-Down Subtree Rule (Keep Output Compact)
- Inspect the uncovered System B categories **top-down** (shallower `parentPath` first).
- Once you bridge a branch head `B_top` with `"parentOf"` or `"equivalentWith"`, **do NOT emit redundant `"parentOf"` links for `B_top`'s children** (they come along automatically) — **EXCEPT** when a deeper node `B_sub` fits a **more specific** category `A_sub` in System A (e.g., `Drawing` under `Applied arts` → `Painting` if closer, or `Textile art` → `Textile technology`).
- Skip any uncovered `B` that genuinely does not belong under any category in System A (`0.55` minimum confidence).

---

## 2. Required Output Format (Strict JSON Only)

```json
{
  "sourceSystem": "{{SYSTEM_A_ID}}",
  "targetSystem": "{{SYSTEM_B_ID}}",
  "bridges": [
    ["<sourceTag.id>", "<targetTag.id>", 0.78, "equivalentWith | parentOf | childOf"]
  ],
  "unmatched": {
    "{{SYSTEM_B_ID}}": ["<uncovered targetTag.id>"]
  }
}
```

---

## 3. Input

### System A (`{{SYSTEM_A_ID}}`)
```json
{{SYSTEM_A_JSON}}
```

### Uncovered System B (`{{SYSTEM_B_ID}}`)
```json
{{SYSTEM_B_UNCOVERED_JSON}}
```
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
