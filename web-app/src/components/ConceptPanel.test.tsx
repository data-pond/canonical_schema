import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { expect, it } from 'vitest';
import { parseSkosText } from '../lib/skosParser';
import { ConceptPanel } from './ConceptPanel';

it('compares exact-language text and restores the ordinary view when cleared', () => {
  const { schemes: [scheme], quads } = parseSkosText(`
    @prefix skos: <http://www.w3.org/2004/02/skos/core#> .
    <urn:scheme> a skos:ConceptScheme .
    <urn:topic> a skos:Concept ; skos:inScheme <urn:scheme> ;
      skos:prefLabel "History"@en, "تاريخ"@ar ; skos:definition "The past"@en .
  `, 'sample.ttl');
  const [comparison, setComparison] = createSignal('');
  const host = document.createElement('div');
  const dispose = render(() => (
    <ConceptPanel scheme={scheme} concept={scheme.concepts.get('urn:topic')!}
      quads={quads} sourceUrl="sample.ttl" bridges={[]} lang="en"
      comparisonOptions={['ar']} comparisonLang={comparison()} onCompare={setComparison}
      onSelectConcept={() => {}} onJumpToBridge={() => {}} />
  ), host);
  try {
    const select = host.querySelector('select')!;
    select.value = 'ar';
    select.dispatchEvent(new Event('change'));
    const arabic = host.querySelector('.language-comparison [dir="rtl"]');
    expect(arabic?.textContent).toContain('تاريخ');
    expect(arabic?.textContent).toContain('No definition in this language.');
    expect(arabic?.textContent).not.toContain('The past');
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(host.querySelector('.language-comparison')).toBeNull();
    expect(host.querySelector('.def')?.textContent).toBe('The past');
  } finally {
    dispose();
  }
});
