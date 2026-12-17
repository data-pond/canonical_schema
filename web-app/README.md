# `@the_library/canonical-schemas-web-app`

SolidJS SKOS classification explorer for `@the_library/canonical-schemas`, modelled on `apps/pondenterprise.com`'s taxonomy explorer.

## Features

- **Welcome screen** (`Welcome.tsx`): shown on the first visit to `/`. The visitor picks a favourite classification system and can read the news. The favourite opens directly on later visits; "Welcome & news" in the toolbar reopens the screen. Links that name a system or concept skip it.
- **Starting language** (`locale.ts`, `countries.ts`): `?lang=` wins, then the visitor's saved choice, then the home language of the detected country, then the browser language, then English. The country comes from the browser's time zone, with the locale region as fallback; no request is made. If the browser already uses another official language of that country, that language is kept. The toolbar of the explorer itself is still in English.
- **Welcome text** (`welcomeStrings.ts`): 26 languages. All except English are machine drafts waiting for a native speaker's review. Ge'ez falls back to English.
- **Pond Enterprise editorial UI** (`tokens.css` & `explorer.css`): two-pane tree + detail panel, instant ranked search (`/` shortcut), breadcrumbs, child/sibling navigation, and Turtle entry preview.
- **Language comparison**: choose a second language in the toolbar or concept panel to compare labels, definitions, alternatives, and editorial notes for the same topic. Translation voting is reserved for future implementation.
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
