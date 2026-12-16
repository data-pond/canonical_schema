import { For, type Component } from 'solid-js';
import { formatLangLabel } from '../lib/languages';

export interface TranslationBarProps extends ComparisonProps {
  activeLang: string;
}

export interface ComparisonProps {
  comparisonLang: string;
  comparisonOptions: string[];
  onCompare: (lang: string) => void;
}

export const ComparisonSelect: Component<ComparisonProps> = (props) => (
  <select
    class="lang-select"
    aria-label="Comparison language"
    disabled={!props.comparisonOptions.length}
    onChange={(event) => props.onCompare(event.currentTarget.value)}
  >
    <option value="" selected={!props.comparisonLang}>
      {props.comparisonOptions.length ? 'Select second language…' : 'No other languages available'}
    </option>
    <For each={props.comparisonOptions}>
      {(lang) => <option value={lang} selected={lang === props.comparisonLang}>{formatLangLabel(lang)}</option>}
    </For>
  </select>
);

export const TranslationBar: Component<TranslationBarProps> = (props) => {
  return (
    <section
      class="translation-bar"
      aria-label="Language comparison and translation voting"
    >
      <div class="translation-bar-compare">
        <span class="translation-bar-label">
          Compare ({formatLangLabel(props.activeLang)}) side-by-side with
        </span>
        <ComparisonSelect {...props} />
      </div>

      <div class="translation-bar-vote">
        <button
          type="button"
          class="vote-btn"
          disabled
          aria-disabled="true"
          title="Vote for this translation (disabled — coming soon)"
        >
          ▲ Vote for translation
        </button>
        <button
          type="button"
          class="vote-btn"
          disabled
          aria-disabled="true"
          title="Vote against this translation (disabled — coming soon)"
        >
          ▼ Vote against
        </button>
        <span class="soon-tag" title="Planned feature — disabled for now">
          Disabled · Later
        </span>
      </div>
    </section>
  );
};
