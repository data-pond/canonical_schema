import { For, Show, createEffect, createMemo, createSignal, onMount, type Component } from 'solid-js';
import type { Quad } from 'n3';
import {
  clearSwCaches,
  fetchSkosManifest,
  fetchSkosTextWithFallback,
  getSwCacheStats,
  type LoadedTextResource,
  type SkosManifest,
  type SwCacheStats,
  type TaxonomyManifestEntry,
} from './lib/arweaveSource';
import {
  mergeTranslationQuads,
  parseSkosText,
  pickText,
  type SkosMappingTriple,
  type SkosScheme,
} from './lib/skosParser';
import {
  buildBridgeIndex,
  summarizeBridgedSystems,
  type ResolvedBridge,
  type TaxonomySystemMeta,
} from './lib/bridges';
import { formatLangLabel } from './lib/languages';
import { detectBrowserLocale } from './lib/locale';
import { readPreference, savePreference } from './lib/preferences';
import { SearchBar } from './components/SearchBar';
import { ConceptTree } from './components/ConceptTree';
import { SchemeHome } from './components/SchemeHome';
import { ComparisonSelect } from './components/TranslationBar';
import { ConceptPanel } from './components/ConceptPanel';
import { BridgesView } from './components/BridgesView';
import { Welcome } from './components/Welcome';

interface LoadedTaxonomyState {
  systemId: string;
  scheme: SkosScheme;
  quads: Quad[];
  resource: LoadedTextResource;
}

function readUrlState() {
  const qs = new URLSearchParams(window.location.search);
  const route = window.location.pathname.match(/^\/schemes\/([^/]+)\/([^/]+)\/?$/);
  return {
    system: qs.get('schemeClassification') || qs.get('system') || (route ? decodeURIComponent(route[1]) : ''),
    concept: qs.get('concept') || '',
    schemeId: qs.get('schemeID') || (route ? decodeURIComponent(route[2]) : ''),
    isSchemeRoute: Boolean(route),
    lang: qs.get('lang') || '',
    view: qs.get('view') === 'bridges' ? ('bridges' as const) : ('explorer' as const),
  };
}

function findConceptUri(scheme: SkosScheme, id: string): string | undefined {
  const normalizedId = id.trim();
  if (!normalizedId) return undefined;
  for (const concept of scheme.concepts.values()) {
    if (concept.uid === normalizedId || concept.notation === normalizedId) return concept.uri;
  }
  return undefined;
}

function writeUrlState(state: { system: string; concept: string; lang: string; view: 'explorer' | 'bridges' }) {
  const qs = new URLSearchParams();
  if (state.system) qs.set('system', state.system);
  if (state.concept) qs.set('concept', state.concept);
  if (state.lang) qs.set('lang', state.lang);
  if (state.view === 'bridges') qs.set('view', 'bridges');
  const next = `${window.location.pathname}?${qs.toString()}`;
  window.history.replaceState(null, '', next);
}

const ProjectFooter: Component = () => (
  <footer class="project-footer">
    <a href="https://github.com/data-pond/canonical_schema" target="_blank" rel="noopener noreferrer">
      View @the_library/canonical-schemas on GitHub
    </a>
  </footer>
);

export const App: Component = () => {
  const initial = readUrlState();
  const [manifest, setManifest] = createSignal<SkosManifest | null>(null);
  const [manifestError, setManifestError] = createSignal<string | null>(null);

  const [activeSystemId, setActiveSystemId] = createSignal<string>(initial.system);
  const [currentConceptUri, setCurrentConceptUri] = createSignal<string>(initial.concept);
  const [requestedLang, setRequestedLang] = createSignal<string>(initial.lang);
  // Language when none was asked for in the URL or picked during this visit.
  // It stays out of the URL, so a shared link does not carry a guess.
  const detected = detectBrowserLocale();
  const defaultLang = readPreference('lang') || detected.siteLang;
  const siteLang = () => requestedLang() || defaultLang;
  const chooseLang = (lang: string) => {
    setRequestedLang(lang);
    savePreference('lang', lang);
  };

  const [readLangs, setReadLangs] = createSignal(readPreference('languages').split(',').filter(Boolean));
  const chooseReadLangs = (langs: string[]) => {
    setReadLangs(langs);
    savePreference('languages', langs.join(','));
    setRequestedComparison(undefined);
  };
  // Undefined until the visitor uses the comparison list: their second language then applies.
  const [requestedComparison, setRequestedComparison] = createSignal<string>();

  const [favourite, setFavourite] = createSignal(readPreference('system'));
  const isDeepLink = Boolean(initial.system || initial.concept || initial.schemeId || initial.view === 'bridges');
  const [welcomeOpen, setWelcomeOpen] = createSignal(
    !isDeepLink && (!favourite() || readLangs().length === 0),
  );

  const [viewMode, setViewMode] = createSignal<'explorer' | 'bridges'>(initial.view);
  const [bridgeTargetFilter, setBridgeTargetFilter] = createSignal<string | undefined>(undefined);

  const [loadedSystems, setLoadedSystems] = createSignal<Map<string, LoadedTaxonomyState>>(new Map());
  const [allMappings, setAllMappings] = createSignal<SkosMappingTriple[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [loadError, setLoadError] = createSignal<string | null>(null);

  const [loaderOpen, setLoaderOpen] = createSignal(false);
  const [customUrlInput, setCustomUrlInput] = createSignal('');
  const [swStats, setSwStats] = createSignal<SwCacheStats | null>(null);

  const refreshSwStats = async () => {
    setSwStats(await getSwCacheStats());
  };

  const loadSystemByEntry = async (entry: TaxonomyManifestEntry, opts: { refresh?: boolean; activate?: boolean } = {}) => {
    if (!entry.arweaveTxId && !entry.localUrl) {
      if (opts.activate) {
        setLoadError(`No published SKOS file is attached to "${entry.name}" (${entry.id}) yet.`);
      }
      return;
    }

    const existing = loadedSystems().get(entry.id);
    if (existing && !opts.refresh) return;

    if (opts.activate) {
      setLoading(true);
      setLoadError(null);
    }

    try {
      const resource = await fetchSkosTextWithFallback({
        arweaveTxId: entry.arweaveTxId,
        localUrl: entry.localUrl,
        refresh: opts.refresh,
      });
      const parsed = parseSkosText(resource.text, entry.skosPath ?? resource.sourceUrl);
      const scheme =
        (entry.schemeUri ? parsed.schemes.find((s) => s.uri === entry.schemeUri) : undefined) ??
        parsed.schemes[0];

      if (!scheme) {
        throw new Error(`No SKOS ConceptScheme found in ${entry.id}.`);
      }

      // Apply any available translation overlay files
      for (const tr of entry.translations) {
        try {
          const trRes = await fetchSkosTextWithFallback({
            arweaveTxId: tr.arweaveTxId,
            localUrl: tr.localUrl,
            refresh: opts.refresh,
          });
          const trParsed = parseSkosText(trRes.text, tr.localUrl);
          mergeTranslationQuads(scheme, trParsed.quads);
        } catch {
          // Non-fatal: translation overlay optional
        }
      }

      setLoadedSystems((prev) => {
        const next = new Map(prev);
        next.set(entry.id, { systemId: entry.id, scheme, quads: parsed.quads, resource });
        return next;
      });

      if (parsed.mappings.length > 0) {
        setAllMappings((prev) => [...prev, ...parsed.mappings]);
      }
      void refreshSwStats();
    } catch (err) {
      if (opts.activate) {
        setLoadError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (opts.activate) setLoading(false);
    }
  };

  const loadAllLinksets = async (m: SkosManifest, refresh = false) => {
    const extraMappings: SkosMappingTriple[] = [];
    for (const ls of m.linksets) {
      try {
        const res = await fetchSkosTextWithFallback({
          arweaveTxId: ls.arweaveTxId,
          localUrl: ls.localUrl,
          refresh,
        });
        const parsed = parseSkosText(res.text, ls.fileName);
        if (parsed.mappings.length > 0) extraMappings.push(...parsed.mappings);
      } catch {
        // Ignore individual linkset load failures
      }
    }
    if (extraMappings.length > 0) {
      setAllMappings((prev) => [...prev, ...extraMappings]);
    }
    void refreshSwStats();
  };

  onMount(async () => {
    try {
      const m = await fetchSkosManifest();
      setManifest(m);

      const available = m.taxonomies.filter((t) => t.arweaveTxId || t.localUrl);
      const chosen =
        available.find((t) => t.id === initial.system) ??
        available.find((t) => t.id === favourite()) ??
        available.find((t) => t.id === 'proto') ??
        available.find((t) => t.id === 'pond') ??
        available[0];

      if (chosen) {
        setActiveSystemId(chosen.id);
        await loadSystemByEntry(chosen, { activate: true });
        if (initial.schemeId) {
          const loaded = loadedSystems().get(chosen.id);
          const conceptUri = loaded ? findConceptUri(loaded.scheme, initial.schemeId) : undefined;
          if (conceptUri) {
            setCurrentConceptUri(conceptUri);
          } else {
            setLoadError(`No concept with ID "${initial.schemeId}" was found in "${chosen.id}".`);
          }
        }
      }

      void loadAllLinksets(m);
      // Warm remaining SKOS schemes in background so bridged target labels resolve cleanly
      for (const entry of available) {
        if (entry.id !== chosen?.id) {
          void loadSystemByEntry(entry, { activate: false });
        }
      }
      void refreshSwStats();
    } catch (err) {
      setManifestError(err instanceof Error ? err.message : String(err));
    }
  });

  const activeMeta = createMemo<TaxonomyManifestEntry | null>(() => {
    const m = manifest();
    const id = activeSystemId();
    if (!m || !id) return null;
    return m.taxonomies.find((t) => t.id === id) ?? null;
  });

  const activeLoaded = createMemo<LoadedTaxonomyState | null>(() => {
    return loadedSystems().get(activeSystemId()) ?? null;
  });

  const activeLang = createMemo(() => {
    const scheme = activeLoaded()?.scheme;
    if (!scheme) return 'en';
    const req = siteLang();
    if (req && scheme.languages.includes(req)) return req;
    if (scheme.languages.includes('en')) return 'en';
    return scheme.languages[0] ?? 'en';
  });

  const comparisonOptions = createMemo(() =>
    (activeLoaded()?.scheme.languages ?? []).filter((lang) => lang && lang !== activeLang())
  );
  const comparisonLang = () => {
    const options = comparisonOptions();
    const requested = requestedComparison();
    if (requested !== undefined) return options.includes(requested) ? requested : '';
    return readLangs().find((lang) => options.includes(lang)) ?? '';
  };

  createEffect(() => {
    const sys = activeSystemId();
    if (!sys || welcomeOpen() || initial.isSchemeRoute || initial.schemeId) return;
    writeUrlState({
      system: sys,
      concept: currentConceptUri(),
      lang: requestedLang(),
      view: viewMode(),
    });
  });

  const systemMetas = createMemo<TaxonomySystemMeta[]>(() => {
    const fromManifest = (manifest()?.taxonomies ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      schemeUri: t.schemeUri,
    }));
    const seen = new Set(fromManifest.map((s) => s.id));
    for (const [id, state] of loadedSystems()) {
      if (!seen.has(id)) {
        fromManifest.push({
          id,
          name: pickText(state.scheme.titles, 'en') ?? id,
          schemeUri: state.scheme.uri,
        });
      }
    }
    return fromManifest;
  });

  const schemesBySystem = createMemo(() => {
    const out = new Map<string, SkosScheme>();
    for (const [id, st] of loadedSystems()) out.set(id, st.scheme);
    return out;
  });

  const bridgeIndex = createMemo(() =>
    buildBridgeIndex(allMappings(), schemesBySystem(), systemMetas(), activeLang()),
  );

  const systemBridges = createMemo(() =>
    bridgeIndex().bySourceSystem.get(activeSystemId()) ?? [],
  );

  const bridgedSystemsForActive = createMemo(() =>
    summarizeBridgedSystems(systemBridges()),
  );

  const activeConcept = createMemo(() => {
    const uri = currentConceptUri();
    const scheme = activeLoaded()?.scheme;
    if (!uri || !scheme) return undefined;
    return scheme.concepts.get(uri);
  });

  const activeConceptBridges = createMemo(() => {
    const c = activeConcept();
    if (!c) return [] as ResolvedBridge[];
    return bridgeIndex().bySourceUri.get(c.uri) ?? [];
  });

  const selectSystem = async (systemId: string, conceptUri = '') => {
    setActiveSystemId(systemId);
    setCurrentConceptUri(conceptUri);
    setBridgeTargetFilter(undefined);
    setViewMode('explorer');
    const entry = manifest()?.taxonomies.find((t) => t.id === systemId);
    if (entry && !loadedSystems().has(systemId)) {
      await loadSystemByEntry(entry, { activate: true });
    }
  };

  const chooseFavourite = (systemId: string) => {
    setFavourite(systemId);
    savePreference('system', systemId);
    setWelcomeOpen(false);
    window.scrollTo(0, 0);
    void selectSystem(systemId);
  };

  const handleJumpToBridge = async (bridge: ResolvedBridge) => {
    const targetEntry = manifest()?.taxonomies.find((t) => t.id === bridge.targetSystemId);
    if (targetEntry && !loadedSystems().has(targetEntry.id)) {
      await loadSystemByEntry(targetEntry, { activate: true });
    }
    if (loadedSystems().has(bridge.targetSystemId)) {
      setActiveSystemId(bridge.targetSystemId);
      setCurrentConceptUri(bridge.targetUri);
      setViewMode('explorer');
    } else {
      window.open(bridge.targetUri, '_blank', 'noopener');
    }
  };

  const handleLoadCustomUrl = async (e: Event) => {
    e.preventDefault();
    const raw = customUrlInput().trim();
    if (!raw) return;
    setLoading(true);
    setLoadError(null);
    try {
      const resource = await fetchSkosTextWithFallback({ customUrl: raw, refresh: false });
      const parsed = parseSkosText(resource.text, resource.sourceUrl);
      if (parsed.mappings.length > 0) {
        setAllMappings((prev) => [...prev, ...parsed.mappings]);
      }
      if (parsed.schemes.length > 0) {
        const scheme = parsed.schemes[0];
        const matched = manifest()?.taxonomies.find((t) => t.schemeUri && t.schemeUri === scheme.uri);
        const id = matched?.id ?? `custom-${Date.now().toString(36)}`;
        setLoadedSystems((prev) => {
          const next = new Map(prev);
          next.set(id, { systemId: id, scheme, quads: parsed.quads, resource });
          return next;
        });
        setActiveSystemId(id);
        setCurrentConceptUri('');
        setViewMode('explorer');
      } else if (parsed.mappings.length > 0) {
        setViewMode('bridges');
      } else {
        throw new Error('The SKOS file contained no ConceptScheme or mapping triples.');
      }
      setLoaderOpen(false);
      void refreshSwStats();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleClearCache = async () => {
    await clearSwCaches();
    await refreshSwStats();
    const entry = activeMeta();
    if (entry) await loadSystemByEntry(entry, { refresh: true, activate: true });
  };

  const schemeTitle = () => {
    const st = activeLoaded();
    if (!st) return activeMeta()?.name ?? 'Canonical Schemas Explorer';
    return pickText(st.scheme.titles, activeLang()) ?? activeMeta()?.name ?? st.scheme.uri;
  };

  const explorer = () => (
    <main id="main" class="tx" data-lang={activeLang()}>
      <div class="top">
        <div class="top-left">
          <p class="eyebrow">
            <strong>{schemeTitle()}</strong>
            <Show when={activeLoaded()?.scheme.versionInfo}>
              {(v) => <span class="muted">· {v().replace(/\s*\(.*\)$/, '')}</span>}
            </Show>
          </p>

          <Show when={manifest()}>
            {(m) => (
              <select
                class="sys-select"
                value={activeSystemId()}
                aria-label="Select classification system"
                onChange={(e) => void selectSystem(e.currentTarget.value)}
              >
                <For each={m().taxonomies}>
                  {(t) => (
                    <option value={t.id} disabled={!t.arweaveTxId && !t.localUrl}>
                      {t.name} ({t.id.toUpperCase()}){!t.arweaveTxId && !t.localUrl ? ' — no SKOS yet' : ''}
                    </option>
                  )}
                </For>
                <For each={[...loadedSystems().keys()].filter((id) => !m().taxonomies.some((t) => t.id === id))}>
                  {(customId) => (
                    <option value={customId}>
                      {pickText(loadedSystems().get(customId)?.scheme.titles, activeLang()) ?? customId}
                    </option>
                  )}
                </For>
              </select>
            )}
          </Show>

          <Show when={activeLoaded()?.resource}>
            {(res) => (
              <span
                class={`status-pill ${res().swCached ? 'is-cached' : res().originKind === 'arweave' ? 'is-arweave' : 'is-local'}`}
                title={`Loaded from ${res().sourceUrl}`}
              >
                {res().originKind === 'arweave' ? 'Arweave' : res().originKind === 'local' ? 'SKOS' : 'Remote'}
                {res().swCached ? ' · SW Cached' : ''}
              </span>
            )}
          </Show>
        </div>

        <div class="top-right">
          <button type="button" class="ghost-btn" onClick={() => setWelcomeOpen(true)}>
            Welcome &amp; news
          </button>

          <Show when={activeLoaded()}>
            {(st) => (
              <div class="lang-group" aria-label="Language controls">
                <span class="lang-group-label">Lang</span>
                <select
                  class="lang-select"
                  value={activeLang()}
                  aria-label="Primary display language"
                  onChange={(e) => chooseLang(e.currentTarget.value)}
                >
                  <For each={st().scheme.languages.length ? st().scheme.languages : ['en']}>
                    {(lang) => <option value={lang}>{formatLangLabel(lang)}</option>}
                  </For>
                </select>

                <span class="lang-group-label">vs</span>
                <ComparisonSelect
                  comparisonOptions={comparisonOptions()}
                  comparisonLang={comparisonLang()}
                  onCompare={setRequestedComparison}
                />
              </div>
            )}
          </Show>

          <div class="tabs-pill" role="tablist" aria-label="Explorer view">
            <button
              type="button"
              aria-pressed={viewMode() === 'explorer'}
              onClick={() => setViewMode('explorer')}
            >
              Explorer
            </button>
            <button
              type="button"
              aria-pressed={viewMode() === 'bridges'}
              onClick={() => {
                setBridgeTargetFilter(undefined);
                setViewMode('bridges');
              }}
            >
              Bridges ({systemBridges().length})
            </button>
          </div>

          <button
            type="button"
            class="ghost-btn"
            onClick={() => setLoaderOpen((o) => !o)}
            title="Load a SKOS or Linkset file from Arweave TX or URL, and inspect Service Worker cache"
          >
            {loaderOpen() ? 'Close Arweave / SW' : 'Arweave / SW'}
          </button>
        </div>
      </div>

      <Show when={loaderOpen()}>
        <section class="loader-drawer" aria-label="Arweave SKOS & Service Worker Loader">
          <form class="loader-row" onSubmit={handleLoadCustomUrl}>
            <input
              type="text"
              value={customUrlInput()}
              onInput={(e) => setCustomUrlInput(e.currentTarget.value)}
              placeholder="Paste Arweave TX ID (43 chars) or SKOS / Linkset .ttl URL (e.g. https://arweave.net/...)"
              aria-label="Arweave transaction ID or SKOS URL"
            />
            <button type="submit" class="primary-btn">
              Fetch &amp; Cache SKOS
            </button>
          </form>
          <div class="loader-meta">
            <span>
              Service Worker:{' '}
              <strong>
                {swStats()?.registered
                  ? `active (${swStats()!.arweaveCount} Arweave, ${swStats()!.skosCount} SKOS cached)`
                  : swStats()?.supported
                    ? 'registering…'
                    : 'unavailable'}
              </strong>
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" class="ghost-btn" onClick={() => void refreshSwStats()}>
                Refresh SW status
              </button>
              <button type="button" class="ghost-btn" onClick={() => void handleClearCache()}>
                Clear SW cache
              </button>
            </div>
          </div>
        </section>
      </Show>

      <Show when={manifestError() || loadError()}>
        <p class="draft" role="alert">
          {manifestError() ?? loadError()}
        </p>
      </Show>

      <section class="explorer">
        <Show
          when={activeLoaded()}
          fallback={
            <div class="empty-state">
              {loading() ? 'Loading and parsing SKOS classification…' : 'Select a classification system to explore.'}
            </div>
          }
        >
          {(state) => (
            <>
              <SearchBar
                scheme={state().scheme}
                lang={activeLang()}
                bridgeCount={systemBridges().length}
                bridgedSystemsCount={bridgedSystemsForActive().length}
                onSelectConcept={(uri) => {
                  setCurrentConceptUri(uri);
                  setViewMode('explorer');
                }}
              />

              <Show
                when={viewMode() === 'explorer'}
                fallback={
                  <BridgesView
                    systemId={activeSystemId()}
                    systemName={schemeTitle()}
                    bridges={systemBridges()}
                    initialTargetSystem={bridgeTargetFilter()}
                    onSelectSourceConcept={(uri) => {
                      setCurrentConceptUri(uri);
                      setViewMode('explorer');
                    }}
                    onJumpToTarget={(b) => void handleJumpToBridge(b)}
                  />
                }
              >
                <div class="panes">
                  <ConceptTree
                    scheme={state().scheme}
                    lang={activeLang()}
                    currentUri={currentConceptUri()}
                    onSelectConcept={(uri) => setCurrentConceptUri(uri)}
                  />

                  <div class="panel">
                    <Show
                      when={activeConcept()}
                      fallback={
                        <SchemeHome
                          scheme={state().scheme}
                          meta={activeMeta()}
                          loadedResource={state().resource}
                          lang={activeLang()}
                          bridgedSystems={bridgedSystemsForActive()}
                          onSelectConcept={(uri) => setCurrentConceptUri(uri)}
                          onOpenBridges={(targetId) => {
                            setBridgeTargetFilter(targetId);
                            setViewMode('bridges');
                          }}
                        />
                      }
                    >
                      {(concept) => (
                        <ConceptPanel
                          scheme={state().scheme}
                          concept={concept()}
                          lang={activeLang()}
                          comparisonOptions={comparisonOptions()}
                          comparisonLang={comparisonLang()}
                          onCompare={setRequestedComparison}
                          quads={state().quads}
                          sourceUrl={state().resource.sourceUrl}
                          bridges={activeConceptBridges()}
                          onSelectConcept={(uri) => setCurrentConceptUri(uri ?? '')}
                          onJumpToBridge={(b) => void handleJumpToBridge(b)}
                        />
                      )}
                    </Show>
                  </div>
                </div>
              </Show>
            </>
          )}
        </Show>
      </section>

      <ProjectFooter />
    </main>
  );

  return (
    <Show when={welcomeOpen()} fallback={explorer()}>
      <main id="main" class="tx">
        <Show when={manifestError()}>
          {(message) => <p class="draft" role="alert">{message()}</p>}
        </Show>
        <Welcome
          systems={manifest()?.taxonomies ?? []}
          schemes={schemesBySystem()}
          lang={siteLang()}
          detected={detected}
          favourite={favourite()}
          languages={readLangs()}
          onLang={chooseLang}
          onLanguages={chooseReadLangs}
          onChoose={chooseFavourite}
        />
        <ProjectFooter />
      </main>
    </Show>
  );
};
