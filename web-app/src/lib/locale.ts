import { COUNTRIES } from './countries';
import { CORPUS_LANGUAGES, normalizeLangTag } from './languages';

const SUPPORTED = new Set(CORPUS_LANGUAGES.map((l) => l.bcp47));

export interface BrowserLocale {
  /** The browser's first preferred locale, as reported (e.g. "en-US"). */
  locale: string;
  /** The first preferred language the explorer carries, or "" when there is none. */
  browserLang: string;
  /** ISO 3166-1 code, only for a country whose home language the explorer carries. */
  country: string | null;
  /** The language the website should start in. */
  siteLang: string;
}

function parseLocale(tag: string): { lang: string; region: string | null } {
  try {
    const l = new Intl.Locale(tag);
    return { lang: normalizeLangTag(l.language), region: l.region ?? null };
  } catch {
    return { lang: '', region: null };
  }
}

function countryOfTimeZone(timeZone: string): string | null {
  if (!timeZone) return null;
  for (const [code, info] of Object.entries(COUNTRIES)) {
    if (info.zones.split(' ').includes(timeZone)) return code;
  }
  return null;
}

/**
 * Work out the country and starting language from what the browser reports.
 * Nothing is sent anywhere: there is no IP lookup.
 *
 * The time zone decides the country, because the region in a locale is often
 * only the browser's default ("en-US" outside the US). The region is the
 * fallback. A known country sets its home language, unless the browser already
 * uses another official language of that country (French in Canada).
 */
export function resolveLocale(languages: readonly string[], timeZone: string): BrowserLocale {
  const parsed = languages.map(parseLocale);
  const browserLang = parsed.find((p) => SUPPORTED.has(p.lang))?.lang ?? '';
  const region = parsed[0]?.region ?? null;
  const country = countryOfTimeZone(timeZone) ?? (region && COUNTRIES[region] ? region : null);

  let siteLang = browserLang || 'en';
  if (country) {
    const official = COUNTRIES[country].languages.split(' ');
    const firstLang = parsed[0]?.lang ?? '';
    siteLang = official.includes(firstLang) ? firstLang : official[0];
  }
  return { locale: languages[0] ?? '', browserLang, country, siteLang };
}

export function detectBrowserLocale(): BrowserLocale {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language ?? 'en'];
  let timeZone = '';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    // No time zone: the locale region still applies.
  }
  return resolveLocale(languages, timeZone);
}

function displayName(type: 'region' | 'language', code: string, lang: string): string {
  try {
    return new Intl.DisplayNames([lang, 'en'], { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const countryName = (code: string, lang: string) => displayName('region', code, lang);
export const languageName = (code: string, lang: string) => displayName('language', code, lang);
