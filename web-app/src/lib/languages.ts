export interface LanguageInfo {
  corpusCode: string;
  bcp47: string;
  name: string;
  nativeName: string;
  dir?: 'ltr' | 'rtl';
}

export const CORPUS_LANGUAGES: readonly LanguageInfo[] = [
  { corpusCode: 'eng', bcp47: 'en', name: 'English', nativeName: 'English' },
  { corpusCode: 'fra', bcp47: 'fr', name: 'French', nativeName: 'Français' },
  { corpusCode: 'spa', bcp47: 'es', name: 'Spanish', nativeName: 'Español' },
  { corpusCode: 'por', bcp47: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { corpusCode: 'deu', bcp47: 'de', name: 'German', nativeName: 'Deutsch' },
  { corpusCode: 'zho', bcp47: 'zh', name: 'Chinese', nativeName: '中文' },
  { corpusCode: 'ara', bcp47: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { corpusCode: 'rus', bcp47: 'ru', name: 'Russian', nativeName: 'Русский' },
  { corpusCode: 'jpn', bcp47: 'ja', name: 'Japanese', nativeName: '日本語' },
  { corpusCode: 'kor', bcp47: 'ko', name: 'Korean', nativeName: '한국어' },
  { corpusCode: 'hin', bcp47: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { corpusCode: 'ita', bcp47: 'it', name: 'Italian', nativeName: 'Italiano' },
  { corpusCode: 'nld', bcp47: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { corpusCode: 'pol', bcp47: 'pl', name: 'Polish', nativeName: 'Polski' },
  { corpusCode: 'swe', bcp47: 'sv', name: 'Swedish', nativeName: 'Svenska' },
  { corpusCode: 'tur', bcp47: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { corpusCode: 'vie', bcp47: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { corpusCode: 'ind', bcp47: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { corpusCode: 'tha', bcp47: 'th', name: 'Thai', nativeName: 'ไทย' },
  { corpusCode: 'fas', bcp47: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl' },
  { corpusCode: 'heb', bcp47: 'he', name: 'Hebrew', nativeName: 'עברית', dir: 'rtl' },
  { corpusCode: 'ukr', bcp47: 'uk', name: 'Ukrainian', nativeName: 'Українська' },
  { corpusCode: 'cat', bcp47: 'ca', name: 'Catalan', nativeName: 'Català' },
  { corpusCode: 'amh', bcp47: 'am', name: 'Amharic', nativeName: 'አማርኛ' },
  { corpusCode: 'gez', bcp47: 'gez', name: "Ge'ez", nativeName: 'ግዕዝ' },
  { corpusCode: 'tir', bcp47: 'ti', name: 'Tigrinya', nativeName: 'ትግርኛ' },
  { corpusCode: 'orm', bcp47: 'om', name: 'Oromo', nativeName: 'Afaan Oromoo' },
] as const;

const BY_TAG = new Map<string, LanguageInfo>();
for (const lang of CORPUS_LANGUAGES) {
  BY_TAG.set(lang.bcp47.toLowerCase(), lang);
  BY_TAG.set(lang.corpusCode.toLowerCase(), lang);
}

const intlDisplay = typeof Intl !== 'undefined' && 'DisplayNames' in Intl
  ? new Intl.DisplayNames(['en'], { type: 'language' })
  : null;

export function normalizeLangTag(tag: string): string {
  const clean = tag.trim().toLowerCase();
  if (!clean) return '';
  const hit = BY_TAG.get(clean);
  return hit ? hit.bcp47 : clean;
}

export function formatLangLabel(tag: string): string {
  if (!tag) return 'Default';
  const hit = BY_TAG.get(tag.toLowerCase());
  if (hit) {
    return hit.nativeName === hit.name ? hit.name : `${hit.nativeName} (${hit.name})`;
  }
  try {
    return intlDisplay?.of(tag) ?? tag;
  } catch {
    return tag;
  }
}

export function formatShortLangName(tag: string): string {
  if (!tag) return 'Default';
  const hit = BY_TAG.get(tag.toLowerCase());
  if (hit) return hit.nativeName;
  try {
    return intlDisplay?.of(tag) ?? tag;
  } catch {
    return tag;
  }
}

export function textDirForLang(tag: string): 'ltr' | 'rtl' {
  return BY_TAG.get(tag.toLowerCase())?.dir ?? 'ltr';
}
