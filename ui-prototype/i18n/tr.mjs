// Pomocnik do tłumaczenia: wypisuje klucze z numerami i wczytuje tłumaczenia z pliku tekstowego (po numerze, bez przepisywania polskiego klucza).
//   node i18n/tr.mjs list [od] [do]     wypisuje wpisy bez kompletu tłumaczeń (numer, flagi, klucz); od/do = zakres numerów
//   node i18n/tr.mjs apply plik.txt     wczytuje bloki:  #numer  /  en: …  /  fr: …  /  de: …   (puste linie dowolnie, „=” = jak klucz)
//   node i18n/tr.mjs check              sprawdza spójność wszystkich tłumaczeń (znaczniki, {n}, spacje na brzegach, polskie resztki)
// Sprawdzenia przy `apply` i `check`: te same {n} co w kluczu, ta sama kolejność znaczników HTML (nazwy), te same spacje na początku i końcu.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MASTER = path.join(ROOT, 'i18n/strings.json');
const master = JSON.parse(fs.readFileSync(MASTER, 'utf8'));
const keys = Object.keys(master);
const LANGS = ['en', 'fr', 'de'];

const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join('');
const tags = (s) => (s.match(/<\/?[a-zA-Z][a-zA-Z0-9]*/g) || []).join('');
const PLCHARS = /[ąćęłńśźżĄĆĘŁŃŚŹŻ]/;      // bez ó (jest też w hiszpańskim); nazwy własne z polskimi literami są dozwolone
const PL_PROPER = /Gdańsk|Gdańska|Władysław|Łódź|Poznań|Kraków|Wrocław|Szczecin/g;
export const problems = (k, v, lang) => {
  const out = [];
  if (v === '=') return out;
  if (ph(k) !== ph(v)) out.push('różne {n}: ' + ph(k) + ' ≠ ' + ph(v));
  if (tags(k) !== tags(v)) out.push('różne znaczniki: ' + tags(k) + ' ≠ ' + tags(v));
  if (k.match(/^\s*/)[0] !== v.match(/^\s*/)[0]) out.push('inne spacje na początku');
  if (k.match(/\s*$/)[0] !== v.match(/\s*$/)[0]) out.push('inne spacje na końcu');
  if (lang !== 'pl' && PLCHARS.test(v.replace(/<[^>]*>/g, '').replace(PL_PROPER, ''))) out.push('polskie znaki w tłumaczeniu');
  return out;
};

const cmd = process.argv[2];
if (cmd === 'list') {
  const from = +(process.argv[3] || 0), to = +(process.argv[4] || keys.length);
  for (let i = from; i < Math.min(to, keys.length); i++) {
    const e = master[keys[i]];
    if (LANGS.every((l) => e[l])) continue;
    console.log('#' + i + (e.u ? ' [' + e.u + ']' : '') + '  ' + keys[i]);
  }
} else if (cmd === 'apply') {
  const txt = fs.readFileSync(process.argv[3], 'utf8').split('\n');
  let cur = null, n = 0, bad = 0, off = 0;
  const done = new Set();
  const flush = () => {
    if (cur == null) return;
    const k = keys[cur.i];
    if (!k) { console.error('brak klucza o numerze', cur.i); bad++; return; }
    for (const l of LANGS) {
      const v = cur[l];
      if (v == null) { console.error('#' + cur.i + ': brak ' + l); bad++; continue; }
      const pr = problems(k, v, l);
      if (pr.length) { console.error('#' + cur.i + ' ' + l + ': ' + pr.join('; ') + '\n   klucz: ' + k.slice(0, 120) + '\n   ' + l + ': ' + v.slice(0, 120)); bad++; continue; }
      master[k][l] = v;
    }
    done.add(cur.i); n++;
  };
  for (const line of txt) {
    let m;
    if ((m = /^@offset (-?\d+)\s*$/.exec(line))) { flush(); cur = null; off = +m[1]; }      // przesunięcie numeracji (gdy lista się zmieniła)
    else if ((m = /^#(\d+)\s*$/.exec(line))) { flush(); cur = { i: +m[1] + off }; }
    else if (cur && (m = /^(en|fr|de): ?(.*)$/.exec(line))) cur[m[1]] = m[2];
  }
  flush();
  fs.writeFileSync(MASTER, JSON.stringify(master, null, 1) + '\n');
  console.log('wczytano', n, 'wpisów,', bad, 'problemów (wpisy z problemem w danym języku pozostały puste)');
} else if (cmd === 'check') {
  let bad = 0, empty = 0;
  for (const k of keys) {
    const e = master[k]; if (e.old) continue;
    for (const l of LANGS) {
      if (!e[l]) { empty++; continue; }
      const pr = problems(k, e[l], l);
      if (pr.length) { bad++; console.log(l + ' | ' + pr.join('; ') + ' | ' + k.slice(0, 90)); }
    }
  }
  console.log('wpisów:', keys.length, '| pustych tłumaczeń:', empty, '| problemów:', bad);
  process.exit(bad || empty ? 1 : 0);
} else console.log('użycie: node i18n/tr.mjs list|apply|check');
