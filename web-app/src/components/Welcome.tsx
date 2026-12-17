import { For, Show, createMemo, createSignal, type Component, type JSX } from 'solid-js';
import type { TaxonomyManifestEntry } from '../lib/arweaveSource';
import { formatShortLangName, textDirForLang } from '../lib/languages';
import type { BrowserLocale } from '../lib/locale';
import { conceptLabel, pickText, type SkosScheme } from '../lib/skosParser';
import { welcomeStrings } from '../lib/welcomeStrings';
import { FavouriteLanguageStep, LanguageCountStep } from './WelcomeLanguages';

const SCHEMA_URL = `${import.meta.env.BASE_URL}TaxonomyDefinition/1.1.json`;
const NPM_URL = 'https://www.npmjs.com/package/@the_library/public';
const FRAMEWORK_URL = 'https://datapond.earth';
const SAMPLE_TOPICS = 4;

export interface WelcomeProps {
  systems: TaxonomyManifestEntry[];
  /** Schemes already parsed; cards gain sample subjects as they arrive. */
  schemes: Map<string, SkosScheme>;
  lang: string;
  detected: BrowserLocale;
  /** Languages the visitor reads, favourite first; empty when not answered yet. */
  languages: readonly string[];
  favourite: string;
  onLang: (lang: string) => void;
  onLanguages: (languages: string[]) => void;
  onChoose: (systemId: string) => void;
}

/** The first subjects of a scheme, looking inside a lone root. */
function sampleTopics(scheme: SkosScheme | undefined, lang: string): string[] {
  if (!scheme) return [];
  let uris = scheme.topConcepts;
  if (uris.length === 1) uris = scheme.concepts.get(uris[0])?.children ?? [];
  return uris
    .slice(0, SAMPLE_TOPICS)
    .flatMap((uri) => scheme.concepts.get(uri) ?? [])
    .map((c) => conceptLabel(c, lang));
}

/** Fill {name} placeholders with elements. */
function fill(template: string, parts: Record<string, () => JSX.Element>): JSX.Element {
  return template.split(/(\{\w+\})/).map((piece) => parts[piece.slice(1, -1)]?.() ?? piece);
}

export const Welcome: Component<WelcomeProps> = (props) => {
  const strings = createMemo(() => welcomeStrings(props.lang));
  const t = () => strings().text;
  const available = () => props.systems.filter((s) => s.arweaveTxId || s.localUrl);
  const isDerived = (id: string) =>
    props.schemes.get(id)?.schemeNotes.some((note) => note.startsWith('DERIVED, NOT OFFICIAL')) ?? false;
  const derivedCodes = () => available().filter((s) => isDerived(s.id)).map((s) => s.id.toUpperCase());
  const nf = createMemo(() => new Intl.NumberFormat(props.lang));

  // A returning visitor has answered already: open on the systems and the news.
  const [step, setStep] = createSignal<1 | 2 | 3>(props.languages.length > 0 ? 3 : 1);
  // The favourite can change later in the explorer's toolbar, so it always leads here.
  const languagesRead = () => [props.lang, ...props.languages.filter((l) => l !== props.lang)];
  const heading = () => [t().langTitle, t().countTitle, t().title][step() - 1];
  let headingRef: HTMLHeadingElement | undefined;
  const goTo = (next: 1 | 2 | 3) => {
    setStep(next);
    window.scrollTo(0, 0);
    headingRef?.focus();
  };

  return (
    <div class="welcome" lang={strings().lang} dir={textDirForLang(strings().lang)}>
      <header class="welcome-head">
        <div class="welcome-bar">
          <Show when={step() === 2}>
            <button type="button" class="ghost-btn" onClick={() => goTo(1)}>{t().back}</button>
          </Show>
          <Show when={step() === 3}>
            <span>
              {t().language}: <strong>{languagesRead().map(formatShortLangName).join(' · ')}</strong>
            </span>
            <button type="button" class="ghost-btn" onClick={() => goTo(1)}>{t().change}</button>
          </Show>
          <span class="welcome-progress" dir="ltr">{step()} / 3</span>
        </div>
        <Show when={step() === 1}>
          <p class="welcome-hello">{t().welcome}</p>
        </Show>
        <h1 ref={headingRef} tabindex="-1">{heading()}</h1>
        <Show when={step() !== 2}>
          <p class="welcome-intro">{step() === 1 ? t().langIntro : t().intro}</p>
        </Show>
      </header>

      <Show when={step() === 1}>
        <FavouriteLanguageStep
          text={t()}
          lang={props.lang}
          detected={props.detected}
          favourite={props.languages.length > 0 ? props.lang : ''}
          onPick={(lang) => {
            props.onLang(lang);
            goTo(2);
          }}
        />
      </Show>
      <Show when={step() === 2}>
        <LanguageCountStep
          text={t()}
          lang={props.lang}
          detected={props.detected}
          languages={props.languages}
          onAnswer={(languages) => {
            props.onLanguages(languages);
            goTo(3);
          }}
        />
      </Show>
      <Show when={step() === 3}>
        <div class="welcome-body">
          <section aria-label={t().title}>
            <ul class="system-cards">
              <For each={available()}>
                {(system) => {
                  const scheme = () => props.schemes.get(system.id);
                  const topics = () => sampleTopics(scheme(), props.lang);
                  const isFavourite = () => system.id === props.favourite;
                  return (
                    <li>
                      <button
                        type="button"
                        class="system-card"
                        classList={{ 'is-favourite': isFavourite() }}
                        onClick={() => props.onChoose(system.id)}
                      >
                        <span class="system-code" dir="ltr">{system.id.toUpperCase()}</span>
                        <span class="system-name">{pickText(scheme()?.titles, props.lang) ?? system.name}</span>
                        <span class="system-topics">{topics().join(' · ')}</span>
                        <span class="system-facts">
                          <Show when={scheme()?.concepts.size ?? system.conceptCount}>
                            {(n) => <span>{t().subjects}: {nf().format(n())}</span>}
                          </Show>
                          <Show when={scheme()?.languages.length}>
                            {(n) => <span>{t().languages}: {nf().format(n())}</span>}
                          </Show>
                        </span>
                        <span class="system-go">{isFavourite() ? `★ ${t().favourite}` : t().explore}</span>
                      </button>
                    </li>
                  );
                }}
              </For>
            </ul>
            <Show when={derivedCodes().length > 0}>
              <p class="welcome-derived">
                {t().derived} <span dir="ltr">{derivedCodes().join(', ')}</span>
              </p>
            </Show>
          </section>

          <section class="news" aria-labelledby="news-title">
            <h2 id="news-title">{t().news}</h2>
            <article>
              <h3>{t().explorerTitle}</h3>
              <p>{t().explorerBody}</p>
              <p class="news-links">
                <a href={SCHEMA_URL}>{t().explorerLink}</a>
              </p>
            </article>
            <article>
              <h3>{t().frameworkTitle}</h3>
              <p>
                {fill(t().frameworkBody, {
                  package: () => <a href={NPM_URL} dir="ltr">@the_library/public</a>,
                  site: () => <a href={FRAMEWORK_URL} dir="ltr">datapond.earth</a>,
                })}
              </p>
            </article>
          </section>
        </div>
      </Show>
    </div>
  );
};
