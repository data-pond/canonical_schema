import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { expect, it, vi } from 'vitest';
import type { TaxonomyManifestEntry } from '../lib/arweaveSource';
import { resolveLocale } from '../lib/locale';
import { parseSkosText } from '../lib/skosParser';
import { Welcome } from './Welcome';

const entry = (id: string, localUrl: string | null) =>
  ({ id, name: `${id} name`, localUrl, arweaveTxId: null, conceptCount: 2 }) as TaxonomyManifestEntry;

it('asks for the favourite language, then the others, then the system', () => {
  const { schemes: [scheme] } = parseSkosText(`
    @prefix skos: <http://www.w3.org/2004/02/skos/core#> .
    <urn:scheme> a skos:ConceptScheme ; skos:editorialNote "DERIVED, NOT OFFICIAL: a copy."@en .
    <urn:topic> a skos:Concept ; skos:topConceptOf <urn:scheme> ; skos:inScheme <urn:scheme> ;
      skos:prefLabel "Religion"@en, "ศาสนา"@th .
  `, 'sample.ttl');
  const [lang, setLang] = createSignal('th');
  const [languages, setLanguages] = createSignal<string[]>([]);
  const onChoose = vi.fn();
  const host = document.createElement('div');
  document.body.append(host);
  const dispose = render(() => (
    <Welcome
      systems={[entry('aaa', '/a.ttl'), entry('bbb', '/b.ttl'), entry('ccc', null)]}
      schemes={new Map([['aaa', scheme]])}
      lang={lang()}
      detected={resolveLocale(['en-US'], 'Asia/Bangkok')}
      favourite="bbb"
      languages={languages()}
      onLang={setLang}
      onLanguages={setLanguages}
      onChoose={onChoose}
    />
  ), host);
  const choice = (name: string) =>
    [...host.querySelectorAll<HTMLButtonElement>('.choice')].find((b) => b.textContent?.includes(name))!;
  try {
    // Step 1: the detected language comes first, then the browser's own.
    const names = [...host.querySelectorAll('.choice-name')].map((n) => n.textContent);
    expect(names.slice(0, 2)).toEqual(['ไทย', 'English']);
    expect(host.querySelector('.system-card')).toBeNull();
    expect(choice('ግዕዝ').querySelector('.choice-note')?.textContent).not.toBe('gez');
    choice('ไทย').click();

    // Step 2: "two or more" needs at least one more language.
    choice('สองภาษาขึ้นไป').click();
    expect(choice('ไทย')).toBeUndefined();
    const next = host.querySelector<HTMLButtonElement>('.welcome-next button')!;
    expect(next.disabled).toBe(true);
    choice('Français').click();
    choice('English').click();
    next.click();
    expect(languages()).toEqual(['th', 'fr', 'en']);
    setLang('en');
    expect(host.querySelector('.welcome-bar strong')?.textContent).toBe('English · ไทย · Français');
    setLang('th');

    // Step 3: the systems and the news.
    const cards = [...host.querySelectorAll<HTMLButtonElement>('.system-card')];
    expect(cards.map((c) => c.querySelector('.system-code')?.textContent)).toEqual(['AAA', 'BBB']);
    expect(cards[1].classList).toContain('is-favourite');
    expect(host.querySelector('.welcome')?.getAttribute('lang')).toBe('th');
    expect(host.querySelector('.welcome-derived')?.textContent).toContain('AAA');
    expect(host.querySelector('.welcome-derived')?.textContent).not.toContain('BBB');

    host.querySelector<HTMLButtonElement>('.welcome-bar button')!.click();
    choice('English').click();
    expect(lang()).toBe('en');
    choice('One language').click();
    expect(languages()).toEqual(['en']);
    expect(host.querySelector('h1')?.textContent).toBe('Choose your favourite classification system');
    expect(host.querySelector('.news')?.textContent)
      .toContain('With @the_library/public on npm, one library can work with several classification systems. Presented by datapond.earth.');

    host.querySelector<HTMLButtonElement>('.system-card')!.click();
    expect(onChoose).toHaveBeenCalledWith('aaa');
  } finally {
    dispose();
    host.remove();
  }
});
