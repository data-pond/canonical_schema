export function fold(text: string): string;
export function splitHighlight(text: string, query: string): Array<{ text: string; hit: boolean }>;
export function snippetOf(definition: string, query: string): string;
