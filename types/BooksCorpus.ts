/*
 * D-Open Code Sovereign Licence 1.1 · © 2026 Antoine LUCAS · SPDX-License-Identifier: LicenseRef-DOCSL-1.1
 * Non-commercial use of unmodified copies only. By using this file you accept the Licence, incl. USD 50M liquidated damages (s 16.4).
 * Full text: https://registry.worldbibliotech.com/licence and the LICENSE file · Contact: admin@pondenterprise.com
 */

export type BooksCorpusSchemaId = 'https://schemas.dsafe.ai/BooksCorpus/1.0';

export interface BooksCorpusFileRef {
  file: string;
  byteLength: number;
  sha256?: string;
  arweaveTxId?: string | null;
}

export interface BooksCorpusSystemRequirement {
  system: string;
  required: boolean;
  topicsReferenced: number;
  contentSha256?: string | null;
  arweaveTxId?: string | null;
}

export interface BooksCorpusTierSet {
  slim: BooksCorpusFileRef[];
  extended: BooksCorpusFileRef[];
  prov: BooksCorpusFileRef[];
  'ai-for-D-safe': BooksCorpusFileRef[];
  search?: BooksCorpusFileRef[];
}

/**
 * Separate schema for a Books & Authors corpus (no Tag definitions):
 * carries Book (0), Person (1), BookTagRelations (<lang>_BOOKTAG_0.bin),
 * and the list of required classification systems used to classify those books.
 */
export interface BooksCorpusSchema {
  $schema: BooksCorpusSchemaId;
  kind: 'BOOKS';
  schemaVersion: number;
  layoutHash: string;
  publishId: string;
  versionId: string;
  generatedAt: string;
  languages: string[];
  classificationSystems: BooksCorpusSystemRequirement[];
  objects: {
    '0': { recordCount: number; tiers: BooksCorpusTierSet };
    '1': { recordCount: number; tiers: BooksCorpusTierSet };
  };
  bookTagRelations: Record<string, BooksCorpusFileRef>;
}
