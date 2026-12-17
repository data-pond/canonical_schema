import { For, Show, createSignal, type Component } from 'solid-js';
import { CORPUS_LANGUAGES, type LanguageInfo } from '../lib/languages';
import { countryName, languageName, type BrowserLocale } from '../lib/locale';
import type { WelcomeStrings } from '../lib/welcomeStrings';

interface LanguageGridProps {
  languages: readonly LanguageInfo[];
  /** Language the second line of each button is written in. */
  lang: string;
  picked: readonly string[];
  onPick: (lang: string) => void;
}

const LanguageGrid: Component<LanguageGridProps> = (props) => (
  <ul class="language-grid">
    <For each={props.languages}>
      {(l) => {
        // Browsers return the bare code for languages they have no name for (Ge'ez in Thai).
        const translated = () => {
          const name = languageName(l.bcp47, props.lang);
          return name === l.bcp47 ? l.name : name;
        };
        return (
          <li>
            <button
              type="button"
              class="choice"
              aria-pressed={props.picked.includes(l.bcp47)}
              onClick={() => props.onPick(l.bcp47)}
            >
              <span class="choice-name" lang={l.bcp47}>{l.nativeName}</span>
              <Show when={translated() !== l.nativeName}>
                <span class="choice-note">{translated()}</span>
              </Show>
            </button>
          </li>
        );
      }}
    </For>
  </ul>
);

/** Detected language first, then the browser's own, then the usual order. */
function byLikelihood(detected: BrowserLocale): LanguageInfo[] {
  const rank = (l: LanguageInfo) =>
    l.bcp47 === detected.siteLang ? 0 : l.bcp47 === detected.browserLang ? 1 : 2;
  return [...CORPUS_LANGUAGES].sort((a, b) => rank(a) - rank(b));
}

export const FavouriteLanguageStep: Component<{
  text: WelcomeStrings;
  lang: string;
  detected: BrowserLocale;
  /** Empty until the visitor has answered. */
  favourite: string;
  onPick: (lang: string) => void;
}> = (props) => (
  <section class="welcome-step">
    <Show when={props.detected.country}>
      {(code) => (
        <p class="welcome-country">
          {props.text.country}: <strong>{countryName(code(), props.lang)}</strong>
        </p>
      )}
    </Show>
    <LanguageGrid
      languages={byLikelihood(props.detected)}
      lang={props.lang}
      picked={[props.favourite]}
      onPick={props.onPick}
    />
  </section>
);

export const LanguageCountStep: Component<{
  text: WelcomeStrings;
  lang: string;
  detected: BrowserLocale;
  /** Languages answered before, favourite included; empty when not answered yet. */
  languages: readonly string[];
  onAnswer: (languages: string[]) => void;
}> = (props) => {
  const [others, setOthers] = createSignal(props.languages.filter((l) => l !== props.lang));
  const [several, setSeveral] = createSignal(others().length > 0);
  const toggle = (lang: string) =>
    setOthers((prev) => (prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]));

  return (
    <section class="welcome-step">
      <div class="count-choices">
        <button
          type="button"
          class="choice"
          aria-pressed={!several() && props.languages.length > 0}
          onClick={() => props.onAnswer([props.lang])}
        >
          <span class="choice-name">{props.text.one}</span>
        </button>
        <button type="button" class="choice" aria-pressed={several()} onClick={() => setSeveral(true)}>
          <span class="choice-name">{props.text.several}</span>
        </button>
      </div>
      <Show when={several()}>
        <p class="welcome-intro">{props.text.others}</p>
        <LanguageGrid
          languages={byLikelihood(props.detected).filter((l) => l.bcp47 !== props.lang)}
          lang={props.lang}
          picked={others()}
          onPick={toggle}
        />
        <div class="welcome-next">
          <button
            type="button"
            class="primary-btn"
            disabled={others().length === 0}
            onClick={() => props.onAnswer([props.lang, ...others()])}
          >
            {props.text.next}
          </button>
        </div>
      </Show>
    </section>
  );
};
