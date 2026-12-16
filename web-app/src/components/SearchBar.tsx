import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount, type Component } from 'solid-js';
import { conceptLabel, pickText, shortConceptCode, type SkosConcept, type SkosScheme } from '../lib/skosParser';
import { fold, snippetOf, splitHighlight } from '@the_library/canonical-schemas/taxonomy/search-text';

interface SearchHit {
  concept: SkosConcept;
  label: string;
  enLabel?: string;
  path: string;
  snippet: string;
  score: number;
}

export interface SearchBarProps {
  scheme: SkosScheme;
  lang: string;
  bridgeCount: number;
  bridgedSystemsCount: number;
  onSelectConcept: (uri: string) => void;
}

export const SearchBar: Component<SearchBarProps> = (props) => {
  const [query, setQuery] = createSignal('');
  const [open, setOpen] = createSignal(false);
  const [active, setActive] = createSignal(0);
  let inputRef: HTMLInputElement | undefined;
  let boxRef: HTMLDivElement | undefined;

  const foldedIndex = createMemo(() => {
    const lang = props.lang;
    const out = [];
    for (const c of props.scheme.concepts.values()) {
      const label = conceptLabel(c, lang);
      const en = pickText(c.prefLabels, 'en') ?? '';
      const def = pickText(c.definitions, lang) ?? '';
      const alts = Object.values(c.altLabels).flat().join(' ');
      out.push({
        c,
        label,
        en: en !== label ? en : '',
        def,
        fl: fold(label),
        fe: fold(en !== label ? en : ''),
        fa: fold(alts),
        fd: fold(def),
        fn: fold(c.notation ?? c.uid),
      });
    }
    return out;
  });

  const pathOf = (c: SkosConcept, lang: string): string => {
    const out: string[] = [];
    const seen = new Set<string>([c.uri]);
    let cur: SkosConcept | undefined = c;
    while (cur && cur.parents.length > 0) {
      const pUri: string | undefined = cur.parents.find((p) => !seen.has(p) && props.scheme.concepts.has(p));
      if (!pUri) break;
      seen.add(pUri);
      const parent: SkosConcept = props.scheme.concepts.get(pUri)!;
      out.unshift(conceptLabel(parent, lang));
      cur = parent;
    }
    return out.join(' › ');
  };

  const results = createMemo(() => {
    const q = query().trim();
    if (!q) return { total: 0, shown: [] as SearchHit[] };
    const whole = fold(q);
    const words = [...new Set(whole.split(/\s+/).filter(Boolean))];
    const lang = props.lang;
    const hits: SearchHit[] = [];

    for (const item of foldedIndex()) {
      let score = 0;
      if (item.fn) {
        if (item.fn === whole) score = 1000;
        else if (item.fn.startsWith(whole)) score = 900 - item.fn.length;
      }
      if (!score && words.length) {
        const all = (s: string) => Boolean(s) && (words.every((w) => s.includes(w)) || s.includes(whole));
        if (item.fl === whole) score = 800;
        else if (all(item.fl) && item.fl.startsWith(words[0])) score = 700;
        else if (all(item.fl)) score = 600;
        else if (all(item.fe) || all(item.fa)) score = 500;
        else if (all(`${item.fl} ${item.fe} ${item.fa} ${item.fd} ${item.fn}`)) score = 300;
        if (score) score -= (item.c.depth ?? 5) * 0.5;
      }
      if (score > 0) {
        hits.push({
          concept: item.c,
          label: item.label,
          enLabel: item.en || undefined,
          path: pathOf(item.c, lang),
          snippet: snippetOf(item.def, q),
          score,
        });
      }
    }
    hits.sort((a, b) => b.score - a.score || shortConceptCode(a.concept).localeCompare(shortConceptCode(b.concept), undefined, { numeric: true }));
    return { total: hits.length, shown: hits.slice(0, 40) };
  });

  createEffect(() => {
    props.scheme.uri;
    setQuery('');
    setOpen(false);
  });

  createEffect(() => {
    setActive(results().shown.length ? 0 : -1);
  });

  onMount(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef && !boxRef.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === '/' && el && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !el.isContentEditable) {
        e.preventDefault();
        inputRef?.focus();
        inputRef?.select();
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    onCleanup(() => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    });
  });

  const pickHit = (hit: SearchHit) => {
    setOpen(false);
    props.onSelectConcept(hit.concept.uri);
  };

  const renderMark = (text: string, q: string) => (
    <For each={splitHighlight(text, q)}>
      {(part) => (part.hit ? <mark>{part.text}</mark> : <>{part.text}</>)}
    </For>
  );

  return (
    <header class="bar">
      <div class="search" ref={boxRef}>
        <svg aria-hidden="true" viewBox="0 0 20 20" class="glass">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="M13 13l4.5 4.5" />
        </svg>
        <input
          ref={inputRef}
          id="tx-q"
          type="search"
          value={query()}
          placeholder="Search by code (03.02, 500) or name…"
          autocomplete="off"
          spellcheck={false}
          role="combobox"
          aria-label="Search the classification by code or name"
          aria-expanded={open()}
          aria-controls="tx-results"
          aria-autocomplete="list"
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            setOpen(Boolean(e.currentTarget.value.trim()));
          }}
          onFocus={() => {
            if (query().trim()) setOpen(true);
          }}
          onKeyDown={(e) => {
            const shown = results().shown;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (!open()) setOpen(true);
              else if (shown.length) setActive((i) => (i + 1) % shown.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              if (shown.length) setActive((i) => (i - 1 + shown.length) % shown.length);
            } else if (e.key === 'Enter' && open() && active() >= 0 && shown[active()]) {
              e.preventDefault();
              pickHit(shown[active()]);
            } else if (e.key === 'Escape') {
              if (open()) {
                e.preventDefault();
                setOpen(false);
              } else {
                setQuery('');
              }
            }
          }}
        />
        <kbd aria-hidden="true">/</kbd>

        <Show when={open() && query().trim()}>
          <ul id="tx-results" class="results" role="listbox" aria-label="Search results">
            <Show
              when={results().shown.length > 0}
              fallback={<li class="none" role="presentation">Nothing matches “{query()}”. Try a code or a single word.</li>}
            >
              <For each={results().shown}>
                {(hit, i) => (
                  <li
                    role="option"
                    aria-selected={i() === active()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickHit(hit)}
                  >
                    <span class="code">{shortConceptCode(hit.concept)}</span>
                    <span class="body">
                      <span class="name">{renderMark(hit.label, query())}</span>
                      <Show when={hit.enLabel}>
                        <span class="en" lang="en">{renderMark(hit.enLabel!, query())}</span>
                      </Show>
                      <Show when={hit.path}>
                        <span class="path">{hit.path}</span>
                      </Show>
                      <Show when={hit.snippet}>
                        <span class="snip">{renderMark(hit.snippet, query())}</span>
                      </Show>
                    </span>
                  </li>
                )}
              </For>
            </Show>
          </ul>
        </Show>
      </div>

      <p class="facts">
        <span><strong>{props.scheme.topConcepts.length.toLocaleString()}</strong> classes</span>
        <Show when={(props.scheme.levelCounts[1] ?? 0) > 0}>
          <span><strong>{props.scheme.levelCounts[1].toLocaleString()}</strong> subclasses</span>
        </Show>
        <span><strong>{props.scheme.concepts.size.toLocaleString()}</strong> concepts</span>
        <span><strong>{Math.max(1, props.scheme.languages.length)}</strong> langs</span>
        <span><strong>{props.bridgedSystemsCount}</strong> bridged ({props.bridgeCount})</span>
      </p>
    </header>
  );
};
