// Składa world/real/fit.json z wyników tests-e2e/route-fit.mjs: dla każdego portu lista statków, które przeszły WSZYSTKIE jego scenariusze toru
// (wejście do końca osi, w kanałach także przejście toru) pilotem skryptowym. Port, który przeszły wszystkie statki, nie dostaje wpisu.
// Użycie: node world/make-fit.mjs world/real/fit_*.log
// Wyniki łączą się z istniejącym fit.json: statki obecne w podanych logach są liczone od nowa, pozostałe zostają (stare cztery klasy
// mają wyniki z wcześniejszych przebiegów; brak wpisu portu znaczy, że przeszły go wszystkie statki z listy OLD).
import fs from 'fs';
const FILE = new URL('./real/fit.json', import.meta.url);
const OLD = ['feeder', 'pctc', 'ulcv', 'vlcc'];
const NEW = ['motorowka', 'kuterek', 'holownik', 'barka', 'kuter', 'coaster', 'panamax', 'carrier', 'ulcc', 'carrierw', 'heavylift', 'lngm', 'lngq'];   // dwa ostatnie: 2026-12-11; heavylift ma tylko log wejścia pilota z holownikami (tests-e2e/route-fit.mjs ... entry assist), bo pływa wyłącznie w zadaniach wyjścia
const ALL = [...OLD, ...NEW];
const prev = (() => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } })();
const by = {};
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  if (!l.startsWith('{')) continue;
  const r = JSON.parse(l);
  ((by[r.id] ??= {})[r.ship] ??= []).push(r.ok || r.contact == null);   // przekroczony limit czasu pilota (4800 s) bez kontaktu to nie porażka toru, tylko wolny statek
}
const ids = new Set([...Object.keys(prev), ...Object.keys(by)]);
const fit = {};
for (const id of ids) {
  const old = prev[id] || OLD;                                   // brak wpisu = przeszły wszystkie stare klasy
  const ok = ALL.filter((s) => (by[id] && by[id][s]) ? by[id][s].every(Boolean) : (OLD.includes(s) ? old.includes(s) : false));
  if (ok.length < ALL.length) fit[id] = ok;
}
fs.writeFileSync(FILE, JSON.stringify(fit, null, 1) + '\n');
console.log(JSON.stringify(fit));
