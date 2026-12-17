# Changelog

## Unreleased (major: removes a standard definition)

- No taxonomy definition says `official` any more (2026-12-18, Data): `bbk`, `cc`, `clc` and `udc` are `derived`, because no source file from their owners was recorded; `pond` and `proto` are `origin` (the library's own). The import form no longer defaults to `official`.
- Removed `tlc` ("Thai Library Classification", 713 concepts): its definition, standard, SKOS files, topic corpus, translations and bridges (2026-12-18, Data). No official scheme of that name was found; the National Library of Thailand appears to use an expanded Dewey, and our file had no recorded source or licence although it was marked official. Versions already on Arweave and the on-chain `TAXONOMY_MAPPING::tlc` pointers are unchanged. The `tlc` id and property ID 54 (`tlcNotation`) stay reserved and must not be reused. The topic corpora of the other systems still carry their links to `tlc` until they are next baked.

## 2.0.0

- Removed `uidStrategy` standard-notation injection from `Tag` (`lcc`..`cc` notations).
- Retired `ClassificationSystem` (`CS`) canonical model (`objectId: 3` remains reserved).
- Added `originalId` (`Slim`, `perLang: false`, `nullable: true`) and `compositeUid: ["classificationSystem", "originalId"]` on `Tag`; moved `classificationSystem` and `isRootContainer` to `Slim` with `perLang: false`.
- Added `TaxonomyDefinition.1.0` schema, `TaxonomyDefinition` TypeScript types, and `taxonomies/*.json` definitions replacing on-chain `TaxonomyRegistry`.
