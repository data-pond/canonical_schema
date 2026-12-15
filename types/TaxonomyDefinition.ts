/*
 * D-Open Code Sovereign Licence 1.1 · © 2026 Antoine LUCAS · SPDX-License-Identifier: LicenseRef-DOCSL-1.1
 * Non-commercial use of unmodified copies only. By using this file you accept the Licence, incl. USD 50M liquidated damages (s 16.4).
 * Full text: https://registry.worldbibliotech.com/licence and the LICENSE file · Contact: admin@pondenterprise.com
 */

export type TaxonomyOrigin = 'official' | 'derived' | 'imported' | 'origin';
export type TaxonomyStatus = 'active' | 'withdrawn';

export interface TaxonomyVersionEntry {
  path: string;
  mediaType: string;
  sha256: string;
  bytes: number;
  conceptCount?: number;
  origin: 'official' | 'derived' | 'imported';
  versionLabel?: string | null;
  originalName?: string | null;
  addedAt: string;
  arweaveTxId?: string | null;
  publishedAt?: string | null;
}

/**
 * One version of a system's TAG_ONLY topic corpus (taxonomies/tags_<id>/), TaxonomyDefinition 1.1.
 * A books corpus pins it by contentSha256; loaders fetch it from Arweave (arweaveTxId).
 */
export interface TaxonomyTagCorpusEntry {
  path: string;
  contentSha256: string;
  tagCount: number;
  languages: number;
  createdAt: string;
  sourcePointerArweaveTxId?: string | null;
  arweaveTxId?: string | null;
  /** SHA-256 of `<key>.mapping.json` (Array<[originalId, wireId]>). */
  mappingSha256?: string | null;
  /** Arweave transaction of `<key>.mapping.json`, once uploaded & anchored in AddressRegistry. */
  mappingArweaveTxId?: string | null;
}

export interface TaxonomyDefinition {
  $schema: string;
  id: string;
  name: string;
  description?: string;
  schemeUri?: string | null;
  uriScheme?: string | null;
  linkedDataUri?: string | null;
  governingBody?: string | null;
  rightsHolder?: string | null;
  licence?: string | null;
  language?: string | null;
  origin: TaxonomyOrigin;
  status: TaxonomyStatus;
  source?: string | null;
  versions?: TaxonomyVersionEntry[];
  /** 1.1: versions of this system's TAG_ONLY topic corpus, oldest first. */
  tagCorpora?: TaxonomyTagCorpusEntry[];
}
