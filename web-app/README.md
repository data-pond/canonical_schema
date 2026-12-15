# `@the_library/canonical-schemas-web-app`

SolidJS SKOS classification explorer for `@the_library/canonical-schemas`, modelled on `apps/pondenterprise.com`'s taxonomy explorer.

## Features

- **Pond Enterprise editorial UI** (`tokens.css` & `explorer.css`): two-pane tree + detail panel, instant ranked search (`/` shortcut), breadcrumbs, child/sibling navigation, and Turtle entry preview.
- **Multilanguage switcher & future translation review**: active language selector plus disabled side-by-side comparison dropdown and disabled `Vote for` / `Vote against` translation buttons (reserved for future implementation).
- **Cross-classification bridge visualizer**: parses `skos:exactMatch`, `skos:closeMatch`, `skos:narrowMatch` (`parentOf`), and `skos:broadMatch` (`childOf`) from published SKOS files and linksets (`packages/canonical-schemas/taxonomies/bridges/*.ttl` or Arweave), derives reciprocal links, displays the list of bridged classification names, and renders interactive concept-level and system-level SVG bridge graphs.
- **Arweave + Service Worker caching (`public/sw.js`)**: fetches published SKOS & linkset files from `arweave.net` (with gateway fallback and local `/skos-sources/` fallback) and caches responses in Cache Storage via the Service Worker.

## Commands

```sh
pnpm --filter @the_library/canonical-schemas-web-app copy:schemas
pnpm --filter @the_library/canonical-schemas-web-app dev
pnpm --filter @the_library/canonical-schemas-web-app build
pnpm --filter @the_library/canonical-schemas-web-app check
pnpm --filter @the_library/canonical-schemas-web-app test
```
