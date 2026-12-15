import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import solidPlugin from 'vite-plugin-solid';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../..');
const CANONICAL_TAXONOMIES_DIR = path.join(REPO_ROOT, 'packages/canonical-schemas/taxonomies');
const POND_TAXONOMY_TTL = path.join(REPO_ROOT, 'packages/regenerative-taxonomy/generated/taxonomy.ttl');

interface TaxonomyManifestEntry {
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

interface LinksetManifestEntry {
  id: string;
  fileName: string;
  sourceSystem: string | null;
  targetSystem: string | null;
  localUrl: string;
  arweaveTxId: string | null;
  sha256: string;
  bytes: number;
}

interface SkosManifest {
  generatedAt: string;
  taxonomies: TaxonomyManifestEntry[];
  linksets: LinksetManifestEntry[];
}

function sha256File(filePath: string): { sha256: string; bytes: number } {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    bytes: buf.byteLength,
  };
}

function findFirstSkosInDir(dir: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir)
    .filter((f) => /\.(ttl|turtle|rdf|nt|nq|trig)$/i.test(f))
    .sort();
  return files.length ? path.join(dir, files[0]) : null;
}

function buildSkosManifest(): SkosManifest {
  const taxonomies: TaxonomyManifestEntry[] = [];

  if (fs.existsSync(CANONICAL_TAXONOMIES_DIR)) {
    const files = fs.readdirSync(CANONICAL_TAXONOMIES_DIR)
      .filter((f) => f.endsWith('.json') && !f.endsWith('.mapping.json'))
      .sort();

    for (const file of files) {
      const def = JSON.parse(fs.readFileSync(path.join(CANONICAL_TAXONOMIES_DIR, file), 'utf8'));
      const latestVersion = Array.isArray(def.versions) && def.versions.length > 0
        ? def.versions[def.versions.length - 1]
        : null;

      let skosPath: string | null = latestVersion?.path ?? null;
      let localUrl: string | null = skosPath ? `/skos-sources/${skosPath.replace(/^\/+/, '')}` : null;
      let sha256: string | null = latestVersion?.sha256 ?? null;
      let bytes: number | null = latestVersion?.bytes ?? null;

      // Fallback: check packages/canonical-schemas/taxonomies/files/<id>/ when versions[] is empty (e.g. origin)
      if (!localUrl) {
        const localFile = findFirstSkosInDir(path.join(CANONICAL_TAXONOMIES_DIR, 'files', def.id));
        if (localFile) {
          const rel = path.relative(CANONICAL_TAXONOMIES_DIR, localFile).replace(/\\/g, '/');
          skosPath = rel;
          localUrl = `/skos-sources/${rel}`;
          const info = sha256File(localFile);
          sha256 = info.sha256;
          bytes = info.bytes;
        }
      } else {
        const absFile = path.join(CANONICAL_TAXONOMIES_DIR, skosPath!);
        if (!fs.existsSync(absFile)) {
          localUrl = null;
        }
      }

      // Discover translation overlay files in packages/canonical-schemas/taxonomies/translations/<id>/<lang>.ttl
      const translationsDir = path.join(CANONICAL_TAXONOMIES_DIR, 'translations', def.id);
      const translations: TaxonomyManifestEntry['translations'] = [];
      if (fs.existsSync(translationsDir)) {
        for (const tFile of fs.readdirSync(translationsDir).filter((f) => f.endsWith('.ttl')).sort()) {
          const lang = tFile.replace(/\.ttl$/, '');
          const rel = `translations/${def.id}/${tFile}`;
          translations.push({
            lang,
            localUrl: `/skos-sources/${rel}`,
            arweaveTxId: null,
          });
        }
      }

      taxonomies.push({
        id: def.id,
        name: def.name,
        description: def.description ?? null,
        schemeUri: def.schemeUri ?? null,
        uriScheme: def.uriScheme ?? null,
        linkedDataUri: def.linkedDataUri ?? null,
        governingBody: def.governingBody ?? null,
        rightsHolder: def.rightsHolder ?? null,
        licence: def.licence ?? null,
        language: def.language ?? null,
        origin: def.origin,
        status: def.status,
        skosPath,
        localUrl,
        arweaveTxId: latestVersion?.arweaveTxId ?? null,
        sha256,
        bytes,
        conceptCount: latestVersion?.conceptCount ?? null,
        translations,
      });
    }
  }

  // Include Regenerative Knowledge Taxonomy (pond) if generated file exists and not already in taxonomies/*.json
  if (!taxonomies.some((t) => t.id === 'pond') && fs.existsSync(POND_TAXONOMY_TTL)) {
    const info = sha256File(POND_TAXONOMY_TTL);
    taxonomies.push({
      id: 'pond',
      name: 'Regenerative Knowledge Taxonomy',
      description: 'Open classification for eco-regeneration and community governance (published on pondenterprise.com).',
      schemeUri: 'https://w3id.org/worldbibliotech/schemes/pond/',
      uriScheme: 'POND:{{originalId}}',
      linkedDataUri: null,
      governingBody: 'World Library',
      rightsHolder: 'World Library',
      licence: 'https://creativecommons.org/publicdomain/zero/1.0/',
      language: 'en',
      origin: 'official',
      status: 'active',
      skosPath: 'pond/taxonomy.ttl',
      localUrl: '/skos-sources/pond/taxonomy.ttl',
      arweaveTxId: null,
      sha256: info.sha256,
      bytes: info.bytes,
      conceptCount: null,
      translations: [],
    });
  }

  // Sort: origin first, pond second, then active with SKOS files, then alphabetical
  taxonomies.sort((a, b) => {
    if (a.id === 'origin') return -1;
    if (b.id === 'origin') return 1;
    if (a.id === 'pond') return -1;
    if (b.id === 'pond') return 1;
    const aHas = a.localUrl || a.arweaveTxId ? 0 : 1;
    const bHas = b.localUrl || b.arweaveTxId ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    return a.id.localeCompare(b.id);
  });

  // Discover SKOS Linksets in packages/canonical-schemas/taxonomies/bridges/*.ttl
  const linksets: LinksetManifestEntry[] = [];
  const bridgesDir = path.join(CANONICAL_TAXONOMIES_DIR, 'bridges');
  if (fs.existsSync(bridgesDir)) {
    for (const file of fs.readdirSync(bridgesDir).filter((f) => /\.(ttl|turtle|nt)$/i.test(f)).sort()) {
      const fullPath = path.join(bridgesDir, file);
      const info = sha256File(fullPath);
      const stem = file.replace(/\.(ttl|turtle|nt)$/i, '');
      const parts = stem.split('-');
      linksets.push({
        id: stem,
        fileName: file,
        sourceSystem: parts.length >= 2 ? parts[0] : null,
        targetSystem: parts.length >= 2 ? parts.slice(1).join('-') : null,
        localUrl: `/skos-sources/bridges/${file}`,
        arweaveTxId: null,
        sha256: info.sha256,
        bytes: info.bytes,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    taxonomies,
    linksets,
  };
}

function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.ttl' || ext === '.turtle' || ext === '.n3') return 'text/turtle; charset=utf-8';
  if (ext === '.rdf' || ext === '.xml') return 'application/rdf+xml; charset=utf-8';
  if (ext === '.nt') return 'application/n-triples; charset=utf-8';
  if (ext === '.json') return 'application/json; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function copyDirRecursive(srcDir: string, dstDir: string) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyDirRecursive(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

function skosAssetsPlugin(): Plugin {
  let outDir = path.resolve(HERE, 'dist');

  return {
    name: 'canonical-schemas-skos-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/skos-manifest.json', (_req, res) => {
        const manifest = buildSkosManifest();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(JSON.stringify(manifest, null, 2));
      });

      server.middlewares.use('/skos-sources', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        if (!rel) return next();

        if (rel === 'pond/taxonomy.ttl' && fs.existsSync(POND_TAXONOMY_TTL)) {
          res.setHeader('Content-Type', 'text/turtle; charset=utf-8');
          res.end(fs.readFileSync(POND_TAXONOMY_TTL));
          return;
        }

        const resolved = path.resolve(CANONICAL_TAXONOMIES_DIR, rel);
        if (!resolved.startsWith(CANONICAL_TAXONOMIES_DIR + path.sep) || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        res.setHeader('Content-Type', contentTypeFor(resolved));
        res.end(fs.readFileSync(resolved));
      });
    },
    closeBundle() {
      const manifest = buildSkosManifest();
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'skos-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

      for (const sub of ['files', 'bridges', 'translations']) {
        copyDirRecursive(path.join(CANONICAL_TAXONOMIES_DIR, sub), path.join(outDir, 'skos-sources', sub));
      }
      if (fs.existsSync(POND_TAXONOMY_TTL)) {
        const pondDir = path.join(outDir, 'skos-sources/pond');
        fs.mkdirSync(pondDir, { recursive: true });
        fs.copyFileSync(POND_TAXONOMY_TTL, path.join(pondDir, 'taxonomy.ttl'));
      }
    },
  };
}

export default defineConfig({
  plugins: [solidPlugin(), skosAssetsPlugin()],
  server: {
    port: 4330,
    strictPort: true,
  },
  preview: {
    port: 4330,
    strictPort: true,
  },
  build: {
    target: 'esnext',
  },
  resolve: {
    alias: {
      // n3's prebuilt ESM browser bundle avoids Node stream polyfills in Vite.
      n3: path.resolve(HERE, 'node_modules/n3/browser/n3.esm.min.js'),
    },
  },
});
