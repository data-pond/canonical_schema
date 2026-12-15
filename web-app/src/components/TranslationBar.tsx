import { For, type Component } from 'solid-js';
import { CORPUS_LANGUAGES, formatLangLabel } from '../lib/languages';

export interface TranslationBarProps {
  activeLang: string;
}

/**
 * Side-by-side multilanguage comparison dropdown and translation voting controls.
 * Intentionally disabled for now as a UI placeholder / reminder for later implementation.
 */
export const TranslationBar: Component<TranslationBarProps> = (props) => {
  return (
    <section
      class="translation-bar"
      aria-label="Multilanguage side-by-side comparison and translation voting (coming soon)"
    >
      <div class="translation-bar-compare">
        <span class="translation-bar-label">
          Compare ({formatLangLabel(props.activeLang)}) side-by-side with
        </span>
        <select
          class="lang-select"
          disabled
          aria-disabled="true"
          title="Side-by-side multilanguage comparison is disabled for now — coming soon"
        >
          <option value="">Select second language…</option>
          <For each={CORPUS_LANGUAGES}>
            {(lang) => (
              <option value={lang.bcp47}>
                {lang.nativeName} — {lang.name} ({lang.bcp47})
              </option>
            )}
          </For>
        </select>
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
