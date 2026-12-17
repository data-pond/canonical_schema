import { expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { CORPUS_LANGUAGES } from './languages';
import { resolveLocale } from './locale';
import { welcomeStrings } from './welcomeStrings';

it.each([
  // languages, time zone, country, language
  [['en-US', 'en'], 'Asia/Bangkok', 'TH', 'th'],
  [['en-TH'], 'UTC', 'TH', 'th'],
  [['fr-CA'], 'America/Toronto', 'CA', 'fr'],
  [['es-CA'], 'America/Toronto', 'CA', 'en'],
  [['fr'], 'Europe/Paris', 'FR', 'fr'],
  [['zh-Hant-TW'], 'Asia/Taipei', 'TW', 'zh'],
  [['en-US'], 'Asia/Saigon', 'VN', 'vi'],
  [['it-CH'], 'Europe/Zurich', 'CH', 'it'],
  // Greek is not carried: no country rule, so the browser's next language decides.
  [['el-GR', 'fr'], 'Europe/Athens', null, 'fr'],
  [['el-GR'], 'Europe/Athens', null, 'en'],
  [['not a locale'], '', null, 'en'],
  [[], '', null, 'en'],
])('%j in %s starts in the right language', (languages, timeZone, country, siteLang) => {
  expect(resolveLocale(languages, timeZone)).toMatchObject({ country, siteLang });
});

it('keeps the browser language available when the country chose another', () => {
  expect(resolveLocale(['en-US'], 'Asia/Bangkok').browserLang).toBe('en');
});

it('lists each time zone once, and only languages the explorer carries', () => {
  const carried = new Set(CORPUS_LANGUAGES.map((l) => l.bcp47));
  const zones = Object.values(COUNTRIES).flatMap((c) => c.zones.split(' '));
  expect(new Set(zones).size).toBe(zones.length);
  for (const { languages } of Object.values(COUNTRIES)) {
    for (const lang of languages.split(' ')) expect(carried).toContain(lang);
  }
});

it('has welcome text with both links for every country language', () => {
  for (const { languages } of Object.values(COUNTRIES)) {
    for (const lang of languages.split(' ')) {
      const strings = welcomeStrings(lang);
      expect(strings.lang).toBe(lang);
      expect(strings.text.frameworkBody).toContain('{package}');
      expect(strings.text.frameworkBody).toContain('{site}');
    }
  }
});
