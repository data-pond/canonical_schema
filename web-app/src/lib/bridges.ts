import type { BridgeRelation, SkosConcept, SkosMappingTriple, SkosScheme } from './skosParser';
import { conceptLabel } from './skosParser';

export interface TaxonomySystemMeta {
  id: string;
  name: string;
  schemeUri: string | null;
}

export interface ResolvedBridge {
  id: string;
  sourceSystemId: string;
  sourceSystemName: string;
  sourceUri: string;
  sourceCode: string;
  sourceLabel: string;
  targetSystemId: string;
  targetSystemName: string;
  targetUri: string;
  targetCode: string;
  targetLabel: string;
  relation: BridgeRelation;
  confidence: number;
  reason?: string;
  inferredReciprocal: boolean;
}

export interface BridgedSystemSummary {
  systemId: string;
  systemName: string;
  total: number;
  equivalent: number;
  parentOf: number;
  childOf: number;
}

export interface BridgeIndex {
  /** Outgoing bridges keyed by source concept URI */
  bySourceUri: Map<string, ResolvedBridge[]>;
  /** All resolved directed bridges keyed by source system ID */
  bySourceSystem: Map<string, ResolvedBridge[]>;
}

const INVERSE_RELATION: Record<BridgeRelation, BridgeRelation> = {
  equivalent: 'equivalent',
  parentOf: 'childOf',
  childOf: 'parentOf',
};

const W3ID_PREFIX = 'https://w3id.org/worldbibliotech/schemes/';

export function inferSystemFromUri(
  uri: string,
  systems: readonly TaxonomySystemMeta[],
  conceptSchemeMap: ReadonlyMap<string, string>,
): { systemId: string; systemName: string } {
  const byConcept = conceptSchemeMap.get(uri);
  if (byConcept) {
    const sys = systems.find((s) => s.id === byConcept);
    return { systemId: byConcept, systemName: sys?.name ?? byConcept.toUpperCase() };
  }

  for (const sys of systems) {
    if (sys.schemeUri && uri.startsWith(sys.schemeUri)) {
      return { systemId: sys.id, systemName: sys.name };
    }
  }

  if (uri.startsWith(W3ID_PREFIX)) {
    const rest = uri.slice(W3ID_PREFIX.length);
    const id = rest.split('/')[0];
    if (id) {
      const sys = systems.find((s) => s.id === id);
      return { systemId: id, systemName: sys?.name ?? id.toUpperCase() };
    }
  }

  try {
    const u = new URL(uri);
    const hostKey = u.hostname.replace(/^www\./, '');
    return { systemId: hostKey, systemName: hostKey };
  } catch {
    return { systemId: 'external', systemName: 'External' };
  }
}

function fallbackConceptDisplay(uri: string): { code: string; label: string } {
  const tail = uri.replace(/\/$/, '').split(/[#/]/).pop() || uri;
  let decoded = tail;
  try {
    decoded = decodeURIComponent(tail);
  } catch {
    // Keep raw tail
  }
  return { code: decoded, label: decoded };
}

export function buildBridgeIndex(
  mappings: readonly SkosMappingTriple[],
  schemesBySystem: ReadonlyMap<string, SkosScheme>,
  systems: readonly TaxonomySystemMeta[],
  lang: string,
): BridgeIndex {
  const conceptByUri = new Map<string, { concept: SkosConcept; systemId: string }>();
  const conceptSchemeMap = new Map<string, string>();
  for (const [systemId, scheme] of schemesBySystem) {
    for (const [uri, concept] of scheme.concepts) {
      conceptByUri.set(uri, { concept, systemId });
      conceptSchemeMap.set(uri, systemId);
    }
  }

  const describeConcept = (uri: string) => {
    const sys = inferSystemFromUri(uri, systems, conceptSchemeMap);
    const hit = conceptByUri.get(uri);
    if (hit) {
      return {
        ...sys,
        code: hit.concept.notation ?? hit.concept.uid,
        label: conceptLabel(hit.concept, lang),
      };
    }
    const fb = fallbackConceptDisplay(uri);
    return { ...sys, code: fb.code, label: fb.label };
  };

  const dedup = new Map<string, ResolvedBridge>();
  const addEdge = (
    srcUri: string,
    dstUri: string,
    relation: BridgeRelation,
    confidence: number,
    inferredReciprocal: boolean,
    reason?: string,
  ) => {
    if (srcUri === dstUri) return;
    const key = `${srcUri}::${dstUri}::${relation}`;
    const existing = dedup.get(key);
    if (existing) {
      if (existing.inferredReciprocal && !inferredReciprocal) {
        existing.inferredReciprocal = false;
        existing.confidence = confidence;
        if (reason) existing.reason = reason;
      }
      return;
    }
    const src = describeConcept(srcUri);
    const dst = describeConcept(dstUri);
    if (src.systemId === dst.systemId) return;

    dedup.set(key, {
      id: key,
      sourceSystemId: src.systemId,
      sourceSystemName: src.systemName,
      sourceUri: srcUri,
      sourceCode: src.code,
      sourceLabel: src.label,
      targetSystemId: dst.systemId,
      targetSystemName: dst.systemName,
      targetUri: dstUri,
      targetCode: dst.code,
      targetLabel: dst.label,
      relation,
      confidence,
      ...(reason ? { reason } : {}),
      inferredReciprocal,
    });
  };

  for (const m of mappings) {
    addEdge(m.sourceUri, m.targetUri, m.relation, m.confidence, false, m.reason);
    addEdge(m.targetUri, m.sourceUri, INVERSE_RELATION[m.relation], m.confidence, true, m.reason);
  }

  const bySourceUri = new Map<string, ResolvedBridge[]>();
  const bySourceSystem = new Map<string, ResolvedBridge[]>();

  for (const bridge of dedup.values()) {
    const uList = bySourceUri.get(bridge.sourceUri) ?? [];
    uList.push(bridge);
    bySourceUri.set(bridge.sourceUri, uList);

    const sList = bySourceSystem.get(bridge.sourceSystemId) ?? [];
    sList.push(bridge);
    bySourceSystem.set(bridge.sourceSystemId, sList);
  }

  const sortBridges = (list: ResolvedBridge[]) =>
    list.sort(
      (a, b) =>
        a.targetSystemName.localeCompare(b.targetSystemName) ||
        a.relation.localeCompare(b.relation) ||
        b.confidence - a.confidence ||
        a.targetCode.localeCompare(b.targetCode, undefined, { numeric: true }),
    );

  for (const list of bySourceUri.values()) sortBridges(list);
  for (const list of bySourceSystem.values()) sortBridges(list);

  return { bySourceUri, bySourceSystem };
}

export function summarizeBridgedSystems(bridges: readonly ResolvedBridge[]): BridgedSystemSummary[] {
  const byTarget = new Map<string, BridgedSystemSummary>();
  for (const b of bridges) {
    let entry = byTarget.get(b.targetSystemId);
    if (!entry) {
      entry = {
        systemId: b.targetSystemId,
        systemName: b.targetSystemName,
        total: 0,
        equivalent: 0,
        parentOf: 0,
        childOf: 0,
      };
      byTarget.set(b.targetSystemId, entry);
    }
    entry.total += 1;
    entry[b.relation] += 1;
  }
  return [...byTarget.values()].sort((a, b) => b.total - a.total || a.systemName.localeCompare(b.systemName));
}
