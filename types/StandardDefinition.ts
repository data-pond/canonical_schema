/*
 * D-Open Code Sovereign Licence 1.1 · © 2026 Antoine LUCAS · SPDX-License-Identifier: LicenseRef-DOCSL-1.1
 * Non-commercial use of unmodified copies only. By using this file you accept the Licence, incl. USD 50M liquidated damages (s 16.4).
 * Full text: https://registry.worldbibliotech.com/licence and the LICENSE file · Contact: admin@pondenterprise.com
 */

export interface StandardProp {
  name: string;
  type: 'string' | 'uint32' | 'uint64';
  nullable?: boolean;
  normalize: string;
  display?: string;
  checkDigit?: {
    algorithm: string;
    position: 'last' | 'embedded';
  };
  pattern?: string;
  description?: string;
}

export interface FieldMapping {
  source: string;
  target: string;
  overwrite: 'always' | 'if-empty' | 'never';
}

export interface ExternalApiEntry {
  id: string;
  name: string;
  kind: 'lookup' | 'search';
  maxResults?: number;
  requiresApiKey?: boolean;
  rateLimit: { requests: number; windowSeconds: number } | null;
  fieldMapping: FieldMapping[];
}

export type RevisionCycle = 'annual' | 'triennial' | 'decennial' | 'irregular' | 'continuous' | 'frozen';
export type StandardStatus = 'active' | 'deprecated' | `superseded-by:${string}`;

export interface StandardDefinition {
  $schema: string;
  id: string;
  version: string;
  label: string;
  description?: string;
  governingBody: string;
  isoReference?: string | null;
  revisionCycle: RevisionCycle;
  status: StandardStatus;
  props: StandardProp[];
  pk?: string;
  uriScheme?: string | null;
  linkedDataUri?: string | null;
  externalApis?: ExternalApiEntry[];
  translations?: Record<string, { props?: Record<string, string> }>;
}
