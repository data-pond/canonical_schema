export const LIBRARY_SOURCES_KEY: 'LIBRARY_SOURCES';

export interface LibrarySourcesDefinition {
  version: 1;
  sources: Array<{ collectionKey: string; name: string }>;
}

export function validateLibrarySourcesDefinition(raw: unknown):
  | { ok: true; value: LibrarySourcesDefinition }
  | { ok: false; error: string };
