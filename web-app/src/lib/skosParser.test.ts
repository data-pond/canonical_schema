import { describe, expect, it } from 'vitest';
import { conceptToTurtle, mergeTranslationQuads, parseSkosText, type SkosScheme } from './skosParser';
import { buildBridgeIndex, summarizeBridgedSystems } from './bridges';

const DDC_SAMPLE = `
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .
@prefix dct: <http://purl.org/dc/terms/> .

<https://w3id.org/worldbibliotech/schemes/ddc/> a skos:ConceptScheme ;
    dct:title "Dewey Decimal Classification"@en ;
    skos:hasTopConcept <https://w3id.org/worldbibliotech/schemes/ddc/500> .

<https://w3id.org/worldbibliotech/schemes/ddc/500> a skos:Concept ;
    skos:inScheme <https://w3id.org/worldbibliotech/schemes/ddc/> ;
    skos:notation "500" ;
    skos:prefLabel "Science"@en ;
    skos:topConceptOf <https://w3id.org/worldbibliotech/schemes/ddc/> ;
    skos:narrower <https://w3id.org/worldbibliotech/schemes/ddc/510> .

<https://w3id.org/worldbibliotech/schemes/ddc/510> a skos:Concept ;
    skos:inScheme <https://w3id.org/worldbibliotech/schemes/ddc/> ;
    skos:notation "510" ;
    skos:prefLabel "Mathematics"@en ;
    skos:definition "Study of quantity, structure, space, and change."@en ;
    skos:broader <https://w3id.org/worldbibliotech/schemes/ddc/500> .
`;

const CLC_SAMPLE = `
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .
@prefix dct: <http://purl.org/dc/terms/> .

<https://w3id.org/worldbibliotech/schemes/clc/> a skos:ConceptScheme ;
    dct:title "Chinese Library Classification"@en ;
    skos:hasTopConcept <https://w3id.org/worldbibliotech/schemes/clc/O> .

<https://w3id.org/worldbibliotech/schemes/clc/O> a skos:Concept ;
    skos:inScheme <https://w3id.org/worldbibliotech/schemes/clc/> ;
    skos:notation "O" ;
    skos:prefLabel "数理科学和化学"@zh ;
    skos:prefLabel "Mathematics, Physics and Chemistry"@en ;
    skos:topConceptOf <https://w3id.org/worldbibliotech/schemes/clc/> ;
    skos:narrower <https://w3id.org/worldbibliotech/schemes/clc/O1> .

<https://w3id.org/worldbibliotech/schemes/clc/O1> a skos:Concept ;
    skos:inScheme <https://w3id.org/worldbibliotech/schemes/clc/> ;
    skos:notation "O1" ;
    skos:prefLabel "数学"@zh ;
    skos:prefLabel "Mathematics"@en ;
    skos:broader <https://w3id.org/worldbibliotech/schemes/clc/O> .
`;

const LINKSET_SAMPLE = `
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .

<https://w3id.org/worldbibliotech/schemes/ddc/500>
    skos:broadMatch <https://w3id.org/worldbibliotech/schemes/clc/O> ; # wire:1->2 conf=0.82 reason="DDC Science is narrower than CLC O"
    skos:narrowMatch <https://w3id.org/worldbibliotech/schemes/udc/51> . # wire:1->3 conf=0.79

<https://w3id.org/worldbibliotech/schemes/ddc/510>
    skos:exactMatch <https://w3id.org/worldbibliotech/schemes/clc/O1> . # wire:4->5 conf=0.96
`;

describe('skosParser & bridge index', () => {
  it('parses ConceptScheme hierarchy, notations, labels, and definitions', async () => {
    const parsed = parseSkosText(DDC_SAMPLE, 'ddc-derived.ttl');
    expect(parsed.schemes).toHaveLength(1);
    const ddc = parsed.schemes[0];
    expect(ddc.concepts.size).toBe(2);
    expect(ddc.topConcepts).toEqual(['https://w3id.org/worldbibliotech/schemes/ddc/500']);
    const math = ddc.concepts.get('https://w3id.org/worldbibliotech/schemes/ddc/510')!;
    expect(math.notation).toBe('510');
    expect(math.prefLabels.en).toBe('Mathematics');
    expect(math.definitions.en).toContain('quantity');
    expect(math.depth).toBe(1);

    const ttl = await conceptToTurtle(math.uri, ddc.uri, parsed.quads);
    expect(ttl).toContain('skos:notation "510"');
  });

  it('parses linkset mapping predicates + comments and derives reciprocal bridges', () => {
    const ddc = parseSkosText(DDC_SAMPLE, 'ddc.ttl').schemes[0];
    const clc = parseSkosText(CLC_SAMPLE, 'clc.ttl').schemes[0];
    const linkset = parseSkosText(LINKSET_SAMPLE, 'ddc-clc.ttl');

    expect(linkset.schemes).toHaveLength(0);
    expect(linkset.mappings).toHaveLength(3);
    expect(linkset.mappings[0]).toMatchObject({
      relation: 'childOf',
      confidence: 0.82,
      reason: 'DDC Science is narrower than CLC O',
      wireRef: '1->2',
    });
    expect(linkset.mappings[1]).toMatchObject({
      relation: 'parentOf',
      confidence: 0.79,
    });
    expect(linkset.mappings[2]).toMatchObject({
      relation: 'equivalent',
      confidence: 0.96,
    });

    const schemes = new Map<string, SkosScheme>([
      ['ddc', ddc],
      ['clc', clc],
    ]);
    const systems = [
      { id: 'ddc', name: 'Dewey Decimal Classification', schemeUri: ddc.uri },
      { id: 'clc', name: 'Chinese Library Classification', schemeUri: clc.uri },
      { id: 'udc', name: 'Universal Decimal Classification', schemeUri: 'https://w3id.org/worldbibliotech/schemes/udc/' },
    ];

    const index = buildBridgeIndex(linkset.mappings, schemes, systems, 'en');

    const ddcBridges = index.bySourceSystem.get('ddc')!;
    expect(ddcBridges).toHaveLength(3);
    const ddcSummary = summarizeBridgedSystems(ddcBridges);
    expect(ddcSummary).toEqual([
      { systemId: 'clc', systemName: 'Chinese Library Classification', total: 2, equivalent: 1, parentOf: 0, childOf: 1 },
      { systemId: 'udc', systemName: 'Universal Decimal Classification', total: 1, equivalent: 0, parentOf: 1, childOf: 0 },
    ]);

    // Reciprocal on CLC O should be parentOf DDC 500
    const clcOBridges = index.bySourceUri.get('https://w3id.org/worldbibliotech/schemes/clc/O')!;
    expect(clcOBridges).toHaveLength(1);
    expect(clcOBridges[0]).toMatchObject({
      relation: 'parentOf',
      targetSystemId: 'ddc',
      targetCode: '500',
      targetLabel: 'Science',
      inferredReciprocal: true,
    });
  });

  it('merges SKOS translation overlays onto an existing scheme', () => {
    const ddc = parseSkosText(DDC_SAMPLE, 'ddc.ttl').schemes[0];
    const translation = parseSkosText(`
      @prefix skos: <http://www.w3.org/2004/02/skos/core#> .
      <https://w3id.org/worldbibliotech/schemes/ddc/510> a skos:Concept ;
          skos:prefLabel "Mathématiques"@fr ;
          skos:definition "Étude des quantités et des structures."@fr .
    `, 'fra.ttl');

    mergeTranslationQuads(ddc, translation.quads);
    const math = ddc.concepts.get('https://w3id.org/worldbibliotech/schemes/ddc/510')!;
    expect(math.prefLabels.fr).toBe('Mathématiques');
    expect(math.definitions.fr).toContain('quantités');
    expect(ddc.languages).toContain('fr');
  });
});
