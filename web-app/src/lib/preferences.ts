/** The visitor's own choices, kept in this browser only. */
const KEYS = {
  lang: 'canonical-schemas.lang',
  /** Languages the visitor reads, favourite first, comma-separated. */
  languages: 'canonical-schemas.languages',
  system: 'canonical-schemas.favourite-system',
} as const;

export type Preference = keyof typeof KEYS;

export function readPreference(name: Preference): string {
  try {
    return window.localStorage.getItem(KEYS[name]) ?? '';
  } catch {
    return '';
  }
}

export function savePreference(name: Preference, value: string): void {
  try {
    window.localStorage.setItem(KEYS[name], value);
  } catch {
    // Storage can be blocked: the choice then lasts for this visit only.
  }
}
