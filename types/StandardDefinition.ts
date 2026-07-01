/*
 * /*
 *    * Copyright (c) 2026 DataPond D-Library Pty Ltd. ("The Sanctuary")
 *    * Non-Profit Public Library — The World Library
 *    * 
 *    * D-SAFE Certification issued by POND Enterprise.
 *    * Published under the D-Open Code Sovereign Licence v1.0 framework
 *    * DataPond D-Library All exclusive Right reserved on modifiying the code - CC Attribution to data pond, Non modifiable, Non Commercial.   
 *    * https://registry.world.bibliotech.com/licence
 *    * Source code donated to DataPond D-Library by it's author: data pond.
 *    
 *    * 
 *    * Technical Guardian ("The Shield"): Pond Enterprise Pty Ltd. (ACN 694 747 987)
 *    * All liability claims about D-SAFE certification issues coming from the published D-Safe direction must be addressed with Pond Enterprise Pty Ltd.
 *    * Code Modification automatically voids the certified liability protection provided by Pond Enterprise.
 *    
 *    */
 */
 */
 */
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
