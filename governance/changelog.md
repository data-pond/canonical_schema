# Changelog

## 2.0.0

- Removed `uidStrategy` standard-notation injection from `Tag` (`lcc`..`cc` notations).
- Retired `ClassificationSystem` (`CS`) canonical model (`objectId: 3` remains reserved).
- Added `originalId` (`Slim`, `perLang: false`, `nullable: true`) and `compositeUid: ["classificationSystem", "originalId"]` on `Tag`; moved `classificationSystem` and `isRootContainer` to `Slim` with `perLang: false`.
- Added `TaxonomyDefinition.1.0` schema, `TaxonomyDefinition` TypeScript types, and `taxonomies/*.json` definitions replacing on-chain `TaxonomyRegistry`.
