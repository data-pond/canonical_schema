import { For, Show, createMemo, createSignal, type Component } from 'solid-js';
import type { BridgeRelation } from '../lib/skosParser';
import { summarizeBridgedSystems, type ResolvedBridge } from '../lib/bridges';

export interface BridgesViewProps {
  systemId: string;
  systemName: string;
  bridges: ResolvedBridge[];
  initialTargetSystem?: string;
  onSelectSourceConcept: (uri: string) => void;
  onJumpToTarget: (bridge: ResolvedBridge) => void;
}

const clip = (s: string, max = 24) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

export const BridgesView: Component<BridgesViewProps> = (props) => {
  const [targetFilter, setTargetFilter] = createSignal<string>(props.initialTargetSystem || 'all');
  const [relFilter, setRelFilter] = createSignal<'all' | BridgeRelation>('all');
  const [searchText, setSearchText] = createSignal('');

  const systems = createMemo(() => summarizeBridgedSystems(props.bridges));

  const filtered = createMemo(() => {
    const tgt = targetFilter();
    const rel = relFilter();
    const q = searchText().trim().toLowerCase();
    return props.bridges.filter((b) => {
      if (tgt !== 'all' && b.targetSystemId !== tgt) return false;
      if (rel !== 'all' && b.relation !== rel) return false;
      if (!q) return true;
      return (
        b.sourceCode.toLowerCase().includes(q) ||
        b.sourceLabel.toLowerCase().includes(q) ||
        b.targetCode.toLowerCase().includes(q) ||
        b.targetLabel.toLowerCase().includes(q) ||
        b.targetSystemName.toLowerCase().includes(q)
      );
    });
  });

  // Hub-and-spoke SVG positions around central active classification
  const graphNodes = createMemo(() => {
    const list = systems();
    const cx = 340;
    const cy = 155;
    const rx = 225;
    const ry = 108;
    return list.map((sys, idx) => {
      const angle = (Math.PI * 2 * idx) / Math.max(list.length, 1) - Math.PI / 2;
      return {
        sys,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  });

  return (
    <div class="bridges-view">
      <div>
        <p class="kicker">Cross-classification SKOS Linksets</p>
        <h1 style={{ margin: '0 0 8px' }}>
          Bridges from {props.systemName}
        </h1>
        <p class="how" style={{ margin: '0' }}>
          Visualizing <strong>{props.bridges.length}</strong> semantic bridge{props.bridges.length === 1 ? '' : 's'} across{' '}
          <strong>{systems().length}</strong> bridged classification{systems().length === 1 ? '' : 's'} (
          <code>equivalent</code>, <code>parentOf</code>, <code>childOf</code>).
        </p>
      </div>

      <Show
        when={systems().length > 0}
        fallback={
          <div class="draft">
            No SKOS Linksets are loaded for <strong>{props.systemName}</strong> yet. When linkset{' '}
            <code>.ttl</code> files (with <code>skos:exactMatch</code>, <code>skos:closeMatch</code>,{' '}
            <code>skos:narrowMatch</code>, <code>skos:broadMatch</code>) are published on Arweave or under{' '}
            <code>packages/canonical-schemas/taxonomies/bridges/</code>, or loaded manually via <strong>Load Arweave / SKOS</strong>,
            all bridged classifications and relationships will appear here.
          </div>
        }
      >
        <div class="bridge-svg-wrap" aria-label="Classification bridge network">
          <svg viewBox="0 0 680 310" role="img">
            <For each={graphNodes()}>
              {(node) => {
                const isSelected = () => targetFilter() === node.sys.systemId;
                const strokeColor = () => (isSelected() ? '#7c3aed' : 'rgba(124, 58, 237, 0.35)');
                const mx = (340 + node.x) / 2;
                const my = (155 + node.y) / 2;
                return (
                  <g>
                    <line
                      x1="340"
                      y1="155"
                      x2={node.x}
                      y2={node.y}
                      stroke={strokeColor()}
                      stroke-width={isSelected() ? 2.5 : 1.5}
                    />
                    <rect
                      x={mx - 18}
                      y={my - 10}
                      width="36"
                      height="20"
                      rx="10"
                      fill="#ffffff"
                      stroke={strokeColor()}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      text-anchor="middle"
                      font-family="ui-monospace, monospace"
                      font-size="10.5"
                      fill="#5b21b6"
                    >
                      {node.sys.total}
                    </text>
                    <g
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        setTargetFilter((cur) => (cur === node.sys.systemId ? 'all' : node.sys.systemId))
                      }
                    >
                      <rect
                        x={node.x - 76}
                        y={node.y - 24}
                        width="152"
                        height="48"
                        rx="6"
                        fill={isSelected() ? '#ede9fe' : '#ffffff'}
                        stroke={isSelected() ? '#7c3aed' : 'rgba(30,28,36,0.22)'}
                        stroke-width={isSelected() ? 1.8 : 1}
                      />
                      <text
                        x={node.x}
                        y={node.y - 4}
                        text-anchor="middle"
                        font-family="ui-monospace, monospace"
                        font-size="10.5"
                        font-weight="600"
                        fill="#6d28d9"
                      >
                        {node.sys.systemId.toUpperCase()}
                      </text>
                      <text
                        x={node.x}
                        y={node.y + 12}
                        text-anchor="middle"
                        font-family="Lora, Georgia, serif"
                        font-size="11.5"
                        fill="#1e1c24"
                      >
                        {clip(node.sys.systemName, 20)}
                      </text>
                    </g>
                  </g>
                );
              }}
            </For>

            {/* Center hub node */}
            <g transform="translate(258, 125)">
              <rect
                width="164"
                height="60"
                rx="8"
                fill="#7c3aed"
                stroke="#5b21b6"
                stroke-width="1.5"
              />
              <text
                x="82"
                y="24"
                text-anchor="middle"
                font-family="ui-monospace, monospace"
                font-size="11"
                fill="#ddd6fe"
              >
                {props.systemId.toUpperCase()}
              </text>
              <text
                x="82"
                y="43"
                text-anchor="middle"
                font-family="Cormorant Garamond, Georgia, serif"
                font-size="15"
                font-weight="600"
                fill="#ffffff"
              >
                {clip(props.systemName, 19)}
              </text>
            </g>
          </svg>
        </div>

        <div>
          <p class="kicker">Bridged classification names</p>
          <div class="bridges-summary-grid">
            <For each={systems()}>
              {(sys) => (
                <button
                  type="button"
                  class="bridges-summary-card"
                  aria-pressed={targetFilter() === sys.systemId}
                  onClick={() =>
                    setTargetFilter((cur) => (cur === sys.systemId ? 'all' : sys.systemId))
                  }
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
        </div>

        <div class="bridges-filter-bar">
          <input
            type="search"
            value={searchText()}
            onInput={(e) => setSearchText(e.currentTarget.value)}
            placeholder="Filter bridges by code, concept label, or system…"
            aria-label="Filter bridges"
          />
          <select
            class="lang-select"
            value={targetFilter()}
            onChange={(e) => setTargetFilter(e.currentTarget.value)}
            aria-label="Filter by target classification"
          >
            <option value="all">All bridged classifications ({systems().length})</option>
            <For each={systems()}>
              {(sys) => (
                <option value={sys.systemId}>
                  {sys.systemName} ({sys.total})
                </option>
              )}
            </For>
          </select>
          <select
            class="lang-select"
            value={relFilter()}
            onChange={(e) => setRelFilter(e.currentTarget.value as 'all' | BridgeRelation)}
            aria-label="Filter by relationship"
          >
            <option value="all">All relationships</option>
            <option value="equivalent">equivalent</option>
            <option value="parentOf">parentOf</option>
            <option value="childOf">childOf</option>
          </select>
        </div>

        <div class="bridges-table-wrap">
          <table class="bridges-table">
            <thead>
              <tr>
                <th>{props.systemId.toUpperCase()} Concept</th>
                <th>Relationship</th>
                <th>Bridged Classification</th>
                <th>Target Concept</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              <For each={filtered()}>
                {(b) => (
                  <tr>
                    <td>
                      <button
                        type="button"
                        class="bridge-jump"
                        onClick={() => props.onSelectSourceConcept(b.sourceUri)}
                      >
                        <span class="code">{b.sourceCode}</span> {b.sourceLabel}
                      </button>
                    </td>
                    <td>
                      <span class={`rel-badge rel-${b.relation}`}>{b.relation}</span>
                    </td>
                    <td>
                      <span class="bridge-sys-tag">{b.targetSystemName}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="bridge-jump"
                        onClick={() => props.onJumpToTarget(b)}
                      >
                        <span class="code">{b.targetCode}</span> {b.targetLabel}
                      </button>
                    </td>
                    <td class="bridge-conf">
                      {Math.round(b.confidence * 100)}%
                      {b.inferredReciprocal ? ' (reciprocal)' : ''}
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>
    </div>
  );
};
