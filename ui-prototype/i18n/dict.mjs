// Słownik tłumaczeń dla build.mjs gry i strony startowej. Źródło: i18n/strings.json
// { "klucz po polsku": { "en": "...", "fr": "...", "de": "...", "u": "gl" } }  (u: g = gra, l = strona startowa; "=" znaczy: tak samo jak klucz)
import fs from 'fs';
const dir = new URL('.', import.meta.url);
export const readMaster = () => {
  const f = new URL('./strings.json', dir);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
};
export const LANGS = ['en', 'fr', 'de'];
// Zwraca { klucz: [en, fr, de] } dla wpisów oznaczonych flagą (g albo l), tylko takich, które mają jakiekolwiek tłumaczenie.
export const compile = (flag) => {
  const m = readMaster(), out = {};
  for (const [k, v] of Object.entries(m)) {
    if (!(v.u || '').includes(flag)) continue;
    const row = LANGS.map((l) => v[l] || '');
    if (row.some(Boolean)) out[k] = row;
  }
  return out;
};
export const runtimeSource = (flag) => {
  const rt = fs.readFileSync(new URL('./runtime.js', dir), 'utf8');
  return rt.replace('/*@@DICT@@*/ {}', () => JSON.stringify(compile(flag)));
};
