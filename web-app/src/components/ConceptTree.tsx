import { For, Show, createEffect, createSignal, type Component } from 'solid-js';
import { conceptLabel, shortConceptCode, type SkosConcept, type SkosScheme } from '../lib/skosParser';

export interface ConceptTreeProps {
  scheme: SkosScheme;
  lang: string;
  currentUri: string;
  onSelectConcept: (uri: string) => void;
}

function treeConceptCode(concept: SkosConcept, schemeUri: string): string {
  const fullCode = shortConceptCode(concept);
  if (!schemeUri.endsWith('/proto/')) return fullCode;

  // Prototype Taxonomy IDs keep their padded canonical form in the data and URI. Compact
  // only the tree label so the numeric sequence is easier to scan.
  const match = (concept.notation ?? concept.uid).match(/^TG(\d{12})([A-Z0-9]{2})$/);
  if (!match) return fullCode;
  return `TG${Number(match[1])}${match[2]}`;
}

export const ConceptTree: Component<ConceptTreeProps> = (props) => {
  const [expanded, setExpanded] = createSignal<Set<string>>(new Set());
  let treeRef: HTMLElement | undefined;

  const toggle = (uri: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });
  };

  // Auto-expand ancestor path when current concept changes
  createEffect(() => {
    const curUri = props.currentUri;
    const scheme = props.scheme;
    if (!curUri || !scheme.concepts.has(curUri)) {
      setExpanded(new Set<string>());
      return;
    }

    const toOpen = new Set<string>();
    const seen = new Set<string>([curUri]);
    let node: SkosConcept | undefined = scheme.concepts.get(curUri);
    if (node && node.children.length > 0) toOpen.add(node.uri);
    while (node && node.parents.length > 0) {
      const pUri = node.parents.find((p) => !seen.has(p) && scheme.concepts.has(p));
      if (!pUri) break;
      seen.add(pUri);
      toOpen.add(pUri);
      node = scheme.concepts.get(pUri);
    }

    setExpanded((prev) => {
      const next = new Set(prev);
      for (const u of toOpen) next.add(u);
      return next;
    });

    queueMicrotask(() => {
      const el = treeRef?.querySelector<HTMLElement>('[aria-current="page"]');
      if (el && treeRef) {
        const tr = treeRef.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        if (er.top < tr.top || er.bottom > tr.bottom) {
          treeRef.scrollTop += er.top - tr.top - tr.height / 3;
        }
      }
    });
  });

  const TreeNode: Component<{ uri: string }> = (nodeProps) => {
    const concept = () => props.scheme.concepts.get(nodeProps.uri);
    const hasKids = () => (concept()?.children.length ?? 0) > 0;
    const isOpen = () => expanded().has(nodeProps.uri);
    const isCurrent = () => props.currentUri === nodeProps.uri;

    return (
      <Show when={concept()}>
        {(c) => (
          <li>
            <div class="row">
              <Show when={hasKids()} fallback={<span class="leaf-spacer" aria-hidden="true" />}>
                <button
                  type="button"
                  class="tog"
                  aria-expanded={isOpen()}
                  aria-label={`Toggle ${conceptLabel(c(), props.lang)}`}
                  onClick={() => toggle(c().uri)}
                />
              </Show>
              <button
                type="button"
                class="node-btn"
                aria-current={isCurrent() ? 'page' : undefined}
                onClick={() => props.onSelectConcept(c().uri)}
              >
                <span class="code" title={c().notation ?? c().uid}>{treeConceptCode(c(), props.scheme.uri)}</span>
                <span class="name">{conceptLabel(c(), props.lang)}</span>
                <Show when={hasKids()}>
                  <span class="node-count">{c().topicCount}</span>
                </Show>
              </button>
            </div>
            <Show when={hasKids() && isOpen()}>
              <ol>
                <For each={c().children}>
                  {(kidUri) => <TreeNode uri={kidUri} />}
                </For>
              </ol>
            </Show>
          </li>
        )}
      </Show>
    );
  };

  return (
    <nav class="tree" aria-label="All classes" ref={treeRef}>
      <ol class="lvl1">
        <For each={props.scheme.topConcepts}>
          {(topUri) => <TreeNode uri={topUri} />}
        </For>
      </ol>
    </nav>
  );
};
