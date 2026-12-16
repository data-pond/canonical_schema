import { For, Show, createEffect, createMemo, createSignal, type Component } from 'solid-js';
import type { Quad } from 'n3';
import {
  conceptLabel,
  conceptToTurtle,
  pickText,
  shortConceptCode,
  type BridgeRelation,
  type SkosConcept,
  type SkosScheme,
} from '../lib/skosParser';
import { summarizeBridgedSystems, type ResolvedBridge } from '../lib/bridges';
import { formatLangLabel, textDirForLang } from '../lib/languages';
import { TranslationBar, type ComparisonProps } from './TranslationBar';

export interface ConceptPanelProps extends ComparisonProps {
  scheme: SkosScheme;
  concept: SkosConcept;
  lang: string;
  quads: Quad[];
  sourceUrl: string;
  bridges: ResolvedBridge[];
  onSelectConcept: (uri: string | undefined) => void;
  onJumpToBridge: (bridge: ResolvedBridge) => void;
}

const REL_COLOR: Record<BridgeRelation, { fill: string; stroke: string; text: string }> = {
  equivalent: { fill: '#ede9fe', stroke: '#7c3aed', text: '#5b21b6' },
  parentOf: { fill: '#e3f1e8', stroke: '#15803d', text: '#15803d' },
  childOf: { fill: '#f8ecd6', stroke: '#8a4b08', text: '#8a4b08' },
};

const clipText = (s: string, max = 30) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

export const ConceptPanel: Component<ConceptPanelProps> = (props) => {
  const [selectedBridgeSystem, setSelectedBridgeSystem] = createSignal<string>('all');
  const [turtleOpen, setTurtleOpen] = createSignal(false);
  const [turtleText, setTurtleText] = createSignal('');

  createEffect(() => {
    props.concept.uri;
    setSelectedBridgeSystem('all');
    setTurtleOpen(false);
    setTurtleText('');
  });

  const trail = createMemo(() => {
    const out: SkosConcept[] = [];
    const seen = new Set<string>([props.concept.uri]);
    let cur: SkosConcept | undefined = props.concept;
    while (cur && cur.parents.length > 0) {
      const pUri: string | undefined = cur.parents.find((p) => !seen.has(p) && props.scheme.concepts.has(p));
      if (!pUri) break;
      seen.add(pUri);
      const parent: SkosConcept = props.scheme.concepts.get(pUri)!;
      out.unshift(parent);
      cur = parent;
    }
    return out;
  });

  const siblings = createMemo(() => {
    const c = props.concept;
    if (c.children.length > 0 || c.parents.length === 0) return [] as SkosConcept[];
    const parent = props.scheme.concepts.get(c.parents[0]);
    if (!parent) return [] as SkosConcept[];
    return parent.children
      .filter((u) => u !== c.uri)
      .map((u) => props.scheme.concepts.get(u))
      .filter((x): x is SkosConcept => Boolean(x));
  });

  const bridgedSystems = createMemo(() => summarizeBridgedSystems(props.bridges));
  const visibleBridges = createMemo(() => {
    const filter = selectedBridgeSystem();
    if (filter === 'all') return props.bridges;
    return props.bridges.filter((b) => b.targetSystemId === filter);
  });

  const label = () => conceptLabel(props.concept, props.lang);
  const enLabel = () => pickText(props.concept.prefLabels, 'en');
  const definition = () => pickText(props.concept.definitions, props.lang);
  const altList = () =>
    props.concept.altLabels[props.lang] ??
    props.concept.altLabels.en ??
    props.concept.altLabels[''] ??
    [];
  const notes = () =>
    props.concept.editorialNotes[props.lang] ??
    props.concept.editorialNotes.en ??
    props.concept.editorialNotes[''] ??
    [];

  const depthLabel = () => {
    const d = props.concept.depth ?? 0;
    if (d === 0) return 'Class';
    if (props.concept.children.length === 0) return `Topic · level ${d + 1}`;
    return `Subclass · level ${d + 1}`;
  };

  const toggleTurtle = async () => {
    if (turtleOpen()) {
      setTurtleOpen(false);
      return;
    }
    const text = await conceptToTurtle(props.concept.uri, props.scheme.uri, props.quads);
    setTurtleText(text);
    setTurtleOpen(true);
  };

  const svgHeight = () => {
    const count = Math.min(visibleBridges().length, 10);
    return Math.max(150, count * 42 + 28);
  };

  return (
    <article class="concept" dir={textDirForLang(props.lang)}>
      <nav class="crumbs" aria-label="Breadcrumb">
        <button type="button" onClick={() => props.onSelectConcept(undefined)}>
          All classes
        </button>
        <For each={trail()}>
          {(p) => (
            <>
              <span aria-hidden="true">›</span>
              <button type="button" onClick={() => props.onSelectConcept(p.uri)}>
                {shortConceptCode(p)} {conceptLabel(p, props.lang)}
              </button>
            </>
          )}
        </For>
      </nav>

      <p class="kicker">{depthLabel()}</p>
      <h1>
        <Show when={props.concept.notation || props.concept.uid}>
          <span class="code">{props.concept.notation ?? props.concept.uid}</span>
        </Show>
        {label()}
      </h1>

      <Show when={props.lang !== 'en' && enLabel() && enLabel() !== label()}>
        <p class="original" lang="en">
          <span>English</span> {enLabel()}
        </p>
      </Show>

      <TranslationBar activeLang={props.lang} comparisonLang={props.comparisonLang}
        comparisonOptions={props.comparisonOptions} onCompare={props.onCompare} />

      <Show when={props.comparisonLang} fallback={<>

        <Show when={altList().length > 0}>
          <div class="alt-labels" aria-label="Alternative labels">
            <For each={altList()}>
              {(alt) => <span class="alt-chip">{alt}</span>}
            </For>
          </div>
        </Show>

        <Show
          when={definition()}
          fallback={<p class="missing">No definition recorded for this entry yet.</p>}
        >
          {(def) => <p class="def">{def()}</p>}
        </Show>

        <For each={notes()}>
          {(note) => <p class="note">{note}</p>}
        </For>
      </>}>
        <div class="language-comparison">
          <For each={[props.lang, props.comparisonLang]}>
            {(lang) => (
              <section dir={textDirForLang(lang)} aria-label={formatLangLabel(lang)}>
                <p class="kicker">{formatLangLabel(lang)}</p>
                <Show when={props.concept.prefLabels[lang]} fallback={<p class="missing">No label in this language.</p>}>
                  {(text) => <h2 lang={lang}>{text()}</h2>}
                </Show>
                <div class="alt-labels">
                  <For each={props.concept.altLabels[lang]}>
                    {(alt) => <span lang={lang} class="alt-chip">{alt}</span>}
                  </For>
                </div>
                <Show when={props.concept.definitions[lang]} fallback={<p class="missing">No definition in this language.</p>}>
                  {(text) => <p lang={lang} class="def">{text()}</p>}
                </Show>
                <For each={props.concept.editorialNotes[lang]}>
                  {(note) => <p lang={lang} class="note">{note}</p>}
                </For>
              </section>
            )}
          </For>
        </div>
      </Show>

      <Show when={props.concept.children.length > 0}>
        <ol class="children">
          <For each={props.concept.children}>
            {(kidUri) => {
              const kid = () => props.scheme.concepts.get(kidUri);
              return (
                <Show when={kid()}>
                  {(k) => (
                    <li>
                      <button type="button" onClick={() => props.onSelectConcept(k().uri)}>
                        <span class="code">{shortConceptCode(k())}</span>
                        <span class="name">{conceptLabel(k(), props.lang)}</span>
                        <span class="count">
                          {k().children.length > 0 ? `${k().topicCount.toLocaleString()} topics` : ''}
                        </span>
                      </button>
                    </li>
                  )}
                </Show>
              );
            }}
          </For>
        </ol>
      </Show>

      <Show when={siblings().length > 0}>
        <div class="siblings">
          <p class="kicker">
            Also in {shortConceptCode(props.scheme.concepts.get(props.concept.parents[0])!)}{' '}
            {conceptLabel(props.scheme.concepts.get(props.concept.parents[0])!, props.lang)}
          </p>
          <ol>
            <For each={siblings()}>
              {(sib) => (
                <li>
                  <button type="button" onClick={() => props.onSelectConcept(sib.uri)}>
                    <span class="code">{shortConceptCode(sib)}</span> {conceptLabel(sib, props.lang)}
                  </button>
                </li>
              )}
            </For>
          </ol>
        </div>
      </Show>

      <div class="bridges-box">
        <div class="bridges-header">
          <div>
            <p class="kicker">Cross-classification Bridges</p>
            <h2 style={{ margin: '0', 'font-size': '22px' }}>
              Bridged classifications ({bridgedSystems().length}) · {props.bridges.length} link{props.bridges.length === 1 ? '' : 's'}
            </h2>
          </div>
        </div>

        <Show
          when={props.bridges.length > 0}
          fallback={
            <p class="missing" style={{ 'margin-bottom': '0' }}>
              No cross-classification bridges recorded for this concept in the currently loaded SKOS / Linkset files.
            </p>
          }
        >
          <div class="bridges-system-pills" role="group" aria-label="Filter by bridged classification">
            <button
              type="button"
              class="bridge-sys-pill"
              aria-pressed={selectedBridgeSystem() === 'all'}
              onClick={() => setSelectedBridgeSystem('all')}
            >
              All ({props.bridges.length})
            </button>
            <For each={bridgedSystems()}>
              {(sys) => (
                <button
                  type="button"
                  class="bridge-sys-pill"
                  aria-pressed={selectedBridgeSystem() === sys.systemId}
                  onClick={() => setSelectedBridgeSystem(sys.systemId)}
                >
                  <span>{sys.systemName}</span>
                  <strong>({sys.total})</strong>
                </button>
              )}
            </For>
          </div>

          <div class="bridge-svg-wrap" aria-label="Concept bridge diagram">
            <svg viewBox={`0 0 680 ${svgHeight()}`} role="img">
              {/* Source node on the left */}
              <g transform={`translate(16, ${svgHeight() / 2 - 26})`}>
                <rect
                  width="190"
                  height="52"
                  rx="6"
                  fill="#ede9fe"
                  stroke="#7c3aed"
                  stroke-width="1.5"
                />
                <text x="12" y="20" font-family="ui-monospace, monospace" font-size="11" fill="#6d28d9">
                  {shortConceptCode(props.concept)}
                </text>
                <text x="12" y="38" font-family="Lora, Georgia, serif" font-size="13" font-weight="600" fill="#1e1c24">
                  {clipText(label(), 22)}
                </text>
              </g>

              {/* Edges and target nodes */}
              <For each={visibleBridges().slice(0, 10)}>
                {(b, idx) => {
                  const total = Math.min(visibleBridges().length, 10);
                  const step = (svgHeight() - 24) / Math.max(total, 1);
                  const cy = 12 + step * idx() + step / 2;
                  const sy = svgHeight() / 2;
                  const colors = REL_COLOR[b.relation];
                  const midX = 290;
                  return (
                    <g>
                      <path
                        d={`M 206 ${sy} C ${midX - 30} ${sy}, ${midX - 30} ${cy}, 386 ${cy}`}
                        fill="none"
                        stroke={colors.stroke}
                        stroke-width="1.6"
                      />
                      <rect
                        x="252"
                        y={cy - 10}
                        width="86"
                        height="20"
                        rx="10"
                        fill={colors.fill}
                        stroke={colors.stroke}
                        stroke-width="1"
                      />
                      <text
                        x="295"
                        y={cy + 3.5}
                        text-anchor="middle"
                        font-family="ui-monospace, monospace"
                        font-size="10.5"
                        font-weight="600"
                        fill={colors.text}
                      >
                        {b.relation}
                      </text>
                      <g
                        style={{ cursor: 'pointer' }}
                        onClick={() => props.onJumpToBridge(b)}
                      >
                        <rect
                          x="386"
                          y={cy - 17}
                          width="278"
                          height="34"
                          rx="5"
                          fill="#ffffff"
                          stroke="rgba(30,28,36,0.18)"
                        />
                        <text x="396" y={cy - 2} font-family="ui-monospace, monospace" font-size="10" fill="#6d28d9">
                          {b.targetSystemId.toUpperCase()} · {clipText(b.targetCode, 14)}
                        </text>
                        <text x="396" y={cy + 12} font-family="Lora, Georgia, serif" font-size="12" fill="#1e1c24">
                          {clipText(b.targetLabel, 30)}
                        </text>
                      </g>
                    </g>
                  );
                }}
              </For>
            </svg>
          </div>

          <ul class="bridge-list">
            <For each={visibleBridges()}>
              {(b) => (
                <li class="bridge-item">
                  <span class={`rel-badge rel-${b.relation}`}>{b.relation}</span>
                  <span class="bridge-sys-tag" title={b.targetSystemId}>
                    {b.targetSystemName}
                  </span>
                  <button
                    type="button"
                    class="bridge-jump"
                    onClick={() => props.onJumpToBridge(b)}
                    title={`Open ${b.targetSystemName} (${b.targetCode})`}
                  >
                    <span class="code">{b.targetCode}</span>{' '}
                    <span>{b.targetLabel}</span>
                  </button>
                  <span class="bridge-conf">
                    {Math.round(b.confidence * 100)}%
                    {b.inferredReciprocal ? ' · reciprocal' : ''}
                  </span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>

      <dl class="ids">
        <div>
          <dt>Permanent address</dt>
          <dd>
            <a class="uri" href={props.concept.uri} target="_blank" rel="noopener">
              <code>{props.concept.uri}</code>
            </a>
          </dd>
        </div>
        <Show when={props.concept.parents.length > 1}>
          <div>
            <dt>All broader concepts</dt>
            <dd>
              <For each={props.concept.parents}>
                {(pUri, idx) => {
                  const p = () => props.scheme.concepts.get(pUri);
                  return (
                    <>
                      <Show when={idx() > 0}> · </Show>
                      <Show when={p()} fallback={<code>{pUri}</code>}>
                        {(parent) => (
                          <button
                            type="button"
                            class="inline-link-btn"
                            onClick={() => props.onSelectConcept(parent().uri)}
                          >
                            {shortConceptCode(parent())} {conceptLabel(parent(), props.lang)}
                          </button>
                        )}
                      </Show>
                    </>
                  );
                }}
              </For>
            </dd>
          </div>
        </Show>
        <div>
          <dt>SKOS</dt>
          <dd>
            <button type="button" class="inline-link-btn" onClick={toggleTurtle}>
              {turtleOpen() ? 'Hide Turtle' : 'This entry as Turtle'}
            </button>
            {' · '}
            <a href={props.sourceUrl} target="_blank" rel="noopener">
              Source SKOS file
            </a>
          </dd>
          <Show when={turtleOpen()}>
            <pre class="turtle-preview">{turtleText()}</pre>
          </Show>
        </div>
      </dl>
    </article>
  );
};
