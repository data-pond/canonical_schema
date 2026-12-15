import { For, Show, type Component } from 'solid-js';
import { conceptLabel, pickText, shortConceptCode, type SkosScheme } from '../lib/skosParser';
import type { BridgedSystemSummary } from '../lib/bridges';
import type { LoadedTextResource, TaxonomyManifestEntry } from '../lib/arweaveSource';

export interface SchemeHomeProps {
  scheme: SkosScheme;
  meta: TaxonomyManifestEntry | null;
  loadedResource: LoadedTextResource | null;
  lang: string;
  bridgedSystems: BridgedSystemSummary[];
  onSelectConcept: (uri: string) => void;
  onOpenBridges: (targetSystemId?: string) => void;
}

export const SchemeHome: Component<SchemeHomeProps> = (props) => {
  const title = () =>
    pickText(props.scheme.titles, props.lang) ?? props.meta?.name ?? props.scheme.uri;
  const description = () =>
    pickText(props.scheme.descriptions, props.lang) ?? props.meta?.description ?? '';

  return (
    <div class="home">
      <p class="kicker">
        {props.meta ? `${props.meta.id.toUpperCase()} · ${props.meta.origin}` : 'SKOS Concept Scheme'}
      </p>
      <h1>{title()}</h1>
      <Show when={description()}>
        <p class="intro">{description()}</p>
      </Show>
      <For each={[...props.scheme.warnings, ...props.scheme.schemeNotes]}>
        {(note) => <p class="draft">{note}</p>}
      </For>
      <p class="how">
        Pick a top-level class below, browse the hierarchy tree on the left, or press <kbd>/</kbd> to search by notation or label.
      </p>

      <h2>{props.scheme.topConcepts.length} top classes</h2>
      <ol class="classes">
        <For each={props.scheme.topConcepts}>
          {(topUri) => {
            const c = () => props.scheme.concepts.get(topUri);
            return (
              <Show when={c()}>
                {(item) => (
                  <li>
                    <button type="button" onClick={() => props.onSelectConcept(item().uri)}>
                      <span class="code">{shortConceptCode(item())}</span>
                      <span class="name">{conceptLabel(item(), props.lang)}</span>
                      <span class="count">
                        {item().children.length} direct · {item().topicCount.toLocaleString()} concepts
                      </span>
                    </button>
                  </li>
                )}
              </Show>
            );
          }}
        </For>
      </ol>

      <div class="bridges-box">
        <div class="bridges-header">
          <div>
            <p class="kicker">Cross-classification SKOS Linksets</p>
            <h2 style={{ margin: '0' }}>
              Bridged classifications ({props.bridgedSystems.length})
            </h2>
          </div>
          <Show when={props.bridgedSystems.length > 0}>
            <button type="button" class="ghost-btn" onClick={() => props.onOpenBridges()}>
              Visualize all bridges →
            </button>
          </Show>
        </div>

        <Show
          when={props.bridgedSystems.length > 0}
          fallback={
            <p class="how">
              No SKOS Linkset bridges (<code>skos:exactMatch</code>, <code>skos:closeMatch</code>,{' '}
              <code>skos:narrowMatch</code>, <code>skos:broadMatch</code>) are loaded for this scheme yet.
              Load a linkset file or Arweave TX via <strong>Load Arweave / SKOS</strong> above to inspect cross-classification bridges.
            </p>
          }
        >
          <div class="bridges-summary-grid">
            <For each={props.bridgedSystems}>
              {(sys) => (
                <button
                  type="button"
                  class="bridges-summary-card"
                  onClick={() => props.onOpenBridges(sys.systemId)}
                >
                  <span class="code">{sys.systemId.toUpperCase()}</span>
                  <strong>{sys.systemName}</strong>
                  <div class="bridges-summary-counts">
                    <Show when={sys.equivalent > 0}>
                      <span class="rel-badge rel-equivalent">equivalent: {sys.equivalent}</span>
                    </Show>
                    <Show when={sys.parentOf > 0}>
                      <span class="rel-badge rel-parentOf">parentOf: {sys.parentOf}</span>
                    </Show>
                    <Show when={sys.childOf > 0}>
                      <span class="rel-badge rel-childOf">childOf: {sys.childOf}</span>
                    </Show>
                  </div>
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>

      <ul class="about">
        <Show when={props.scheme.uri}>
          <li>
            Scheme URI: <code>{props.scheme.uri}</code>
          </li>
        </Show>
        <Show when={props.scheme.rightsHolder || props.meta?.rightsHolder}>
          <li>Rights: {props.scheme.rightsHolder ?? props.meta?.rightsHolder}</li>
        </Show>
        <Show when={props.scheme.licence || props.meta?.licence}>
          <li>
            Licence:{' '}
            <a href={(props.scheme.licence ?? props.meta?.licence)!} target="_blank" rel="noopener">
              {props.scheme.licence ?? props.meta?.licence}
            </a>
          </li>
        </Show>
        <Show when={props.loadedResource}>
          {(res) => (
            <li>
              SKOS Source:{' '}
              <a href={res().sourceUrl} target="_blank" rel="noopener">
                {res().sourceUrl}
              </a>{' '}
              · {(res().bytes / 1024).toFixed(0)} KB · {res().originKind}
              {res().swCached ? ' (cached by Service Worker)' : ''}
            </li>
          )}
        </Show>
      </ul>
    </div>
  );
};
