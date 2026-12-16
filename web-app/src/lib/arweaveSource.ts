export interface TaxonomyManifestEntry {
  id: string;
  name: string;
  description: string | null;
  schemeUri: string | null;
  uriScheme: string | null;
  linkedDataUri: string | null;
  governingBody: string | null;
  rightsHolder: string | null;
  licence: string | null;
  language: string | null;
  origin: string;
  status: string;
  skosPath: string | null;
  localUrl: string | null;
  arweaveTxId: string | null;
  sha256: string | null;
  bytes: number | null;
  conceptCount: number | null;
  translations: Array<{
    lang: string;
    localUrl: string;
    arweaveTxId: string | null;
  }>;
}

export interface LinksetManifestEntry {
  id: string;
  fileName: string;
  sourceSystem: string | null;
  targetSystem: string | null;
  localUrl: string;
  arweaveTxId: string | null;
  sha256: string;
  bytes: number;
}

export interface SkosManifest {
  generatedAt: string;
  taxonomies: TaxonomyManifestEntry[];
  linksets: LinksetManifestEntry[];
}

export interface LoadedTextResource {
  text: string;
  sourceUrl: string;
  originKind: 'arweave' | 'local' | 'remote';
  swCached: boolean;
  bytes: number;
}

export interface SwCacheStats {
  supported: boolean;
  registered: boolean;
  arweaveCount: number;
  skosCount: number;
  cachedUrls: string[];
}

const ARWEAVE_GATEWAYS = [
  'https://arweave.net',
  'https://ar-io.dev',
  'https://permagate.io',
];

export function isArweaveTxId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{43}$/.test(value.trim());
}

export function resolveInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (isArweaveTxId(trimmed)) {
    return `${ARWEAVE_GATEWAYS[0]}/${trimmed}`;
  }
  return trimmed;
}

export async function fetchSkosManifest(refresh = false): Promise<SkosManifest> {
  const manifestPath = `${import.meta.env.BASE_URL}skos-manifest.json`;
  const url = refresh ? `${manifestPath}?refresh=1` : manifestPath;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load SKOS manifest (${res.status})`);
  return (await res.json()) as SkosManifest;
}

export async function fetchSkosTextWithFallback(opts: {
  arweaveTxId?: string | null;
  localUrl?: string | null;
  customUrl?: string | null;
  refresh?: boolean;
}): Promise<LoadedTextResource> {
  const candidates: Array<{ url: string; kind: 'arweave' | 'local' | 'remote' }> = [];

  if (opts.customUrl) {
    const resolved = resolveInputUrl(opts.customUrl);
    const isAr = resolved.includes('arweave.net/') || resolved.includes('ar-io.dev/') || resolved.includes('permagate.io/');
    candidates.push({ url: resolved, kind: isAr ? 'arweave' : 'remote' });
  } else {
    if (opts.arweaveTxId) {
      for (const gw of ARWEAVE_GATEWAYS) {
        candidates.push({ url: `${gw}/${opts.arweaveTxId}`, kind: 'arweave' });
      }
    }
    if (opts.localUrl) {
      candidates.push({ url: opts.localUrl, kind: 'local' });
    }
  }

  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      const fetchUrl = opts.refresh
        ? `${candidate.url}${candidate.url.includes('?') ? '&' : '?'}refresh=1`
        : candidate.url;
      const res = await fetch(fetchUrl, { cache: opts.refresh ? 'reload' : 'default' });
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status} fetching ${candidate.url}`);
        continue;
      }
      const text = await res.text();
      return {
        text,
        sourceUrl: candidate.url,
        originKind: candidate.kind,
        swCached: res.headers.get('X-SW-Cache') === 'HIT',
        bytes: new TextEncoder().encode(text).byteLength,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('No SKOS source URL available for this classification.');
}

export async function registerSkosServiceWorker(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    return true;
  } catch {
    return false;
  }
}

function messageSw<T>(payload: unknown): Promise<T | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      resolve(null);
      return;
    }
    const ctrl = navigator.serviceWorker.controller;
    if (!ctrl) {
      resolve(null);
      return;
    }
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve(null), 1500);
    channel.port1.onmessage = (ev) => {
      window.clearTimeout(timer);
      resolve(ev.data as T);
    };
    ctrl.postMessage(payload, [channel.port2]);
  });
}

export async function getSwCacheStats(): Promise<SwCacheStats> {
  const supported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  if (!supported) {
    return { supported: false, registered: false, arweaveCount: 0, skosCount: 0, cachedUrls: [] };
  }
  const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
  const registered = regs.length > 0;
  const reply = await messageSw<{ arweaveCount: number; skosCount: number; cachedUrls: string[] }>({
    type: 'GET_CACHE_STATS',
  });
  return {
    supported,
    registered,
    arweaveCount: reply?.arweaveCount ?? 0,
    skosCount: reply?.skosCount ?? 0,
    cachedUrls: reply?.cachedUrls ?? [],
  };
}

export async function clearSwCaches(): Promise<boolean> {
  const res = await messageSw<{ cleared?: boolean }>({ type: 'CLEAR_CACHE' });
  return Boolean(res?.cleared);
}
