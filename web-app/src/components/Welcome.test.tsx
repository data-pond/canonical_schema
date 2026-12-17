import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { expect, it, vi } from 'vitest';
import type { TaxonomyManifestEntry } from '../lib/arweaveSource';
import { resolveLocale } from '../lib/locale';
import { parseSkosText } from '../lib/skosParser';
import { Welcome } from './Welcome';

const entry = (id: string, localUrl: string | null) =>
  ({ id, name: `${id} name`, localUrl, arweaveTxId: null, conceptCount: 2 }) as TaxonomyManifestEntry;

it('offers published systems, follows the language and reports the choice', () => {
  const { schemes: [scheme] } = parseSkosText(`
    @prefix skos: <http://www.w3.org/2004/02/skos/core#> .
    <urn:scheme> a skos:ConceptScheme ; skos:editorialNote "DERIVED, NOT OFFICIAL: a copy."@en .
    <urn:topic> a skos:Concept ; skos:topConceptOf <urn:scheme> ; skos:inScheme <urn:scheme> ;
      skos:prefLabel "Religion"@en, "ศาสนา"@th .
  `, 'sample.ttl');
  const [lang, setLang] = createSignal('th');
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
      onLang={setLang}
      onChoose={onChoose}
    />
  ), host);
  try {
    const cards = [...host.querySelectorAll<HTMLButtonElement>('.system-card')];
    expect(cards.map((c) => c.querySelector('.system-code')?.textContent)).toEqual(['AAA', 'BBB']);
    expect(cards[1].classList).toContain('is-favourite');
    expect(host.querySelector('.welcome')?.getAttribute('lang')).toBe('th');
    expect(host.querySelector('.welcome-derived')?.textContent).toContain('AAA');
    expect(host.querySelector('.welcome-derived')?.textContent).not.toContain('BBB');

    host.querySelector<HTMLButtonElement>('.welcome-locale button')!.click();
    expect(lang()).toBe('en');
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
