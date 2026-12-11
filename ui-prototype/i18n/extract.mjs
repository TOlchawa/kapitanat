// Wyciąga z kodu i danych wszystkie teksty do tłumaczenia i uzupełnia i18n/strings.json (klucz = polski tekst).
// Użycie (z folderu ui-prototype, po `node build.mjs`):
//   node i18n/extract.mjs            raport: ile kluczy, ile bez tłumaczenia (zapisuje i18n/missing.json)
//   node i18n/extract.mjs --write    dopisuje nowe klucze do i18n/strings.json (puste tłumaczenia), oznacza nieużywane
// Skąd klucze:
//   1. wywołania __('…') w template.html i modułach (AST, pierwszy argument będący napisem),
//   2. statyczny HTML gry (przebieg kapDom w trybie zbierania: Playwright otwiera zbudowaną grę),
//   3. dane po polsku: porty (world/ports.json), nazwy statków (sim.mjs), dane misji i rejsów zapisywane kanonicznie po polsku,
//   4. strona startowa (landing/index.template.html + dane budowane w landing/build.mjs), jeśli istnieje landing/i18n-keys.json.
// Flagi `u` we wpisach: g = gra, l = strona startowa (landing). Wpis ma en/fr/de; „=” znaczy „tak samo jak klucz” (nazwy własne itp.).
import fs from 'fs';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const require = createRequire('/opt/node-tools/node_modules/');
const acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MASTER = path.join(ROOT, 'i18n/strings.json');
const WRITE = process.argv.includes('--write');

const keys = new Map();       // klucz -> { u: Set, src: Set }
const add = (k, u, src) => {
  if (typeof k !== 'string' || !/\p{L}/u.test(k)) return;     // bez liter (same liczby, znaki) nie ma czego tłumaczyć
  if (!keys.has(k)) keys.set(k, { u: new Set(), src: new Set() });
  const e = keys.get(k); e.u.add(u); e.src.add(src);
};

/* ---- 1. __('…') w kodzie ---- */
const codeFiles = ['template.html', 'unlocks.mjs', 'prestige.mjs', 'voyages.mjs', 'missions.mjs', 'export.mjs', 'art.mjs', 'tugs.mjs', 'replay.mjs', 'replay3d.mjs'];
for (const f of codeFiles) {
  const p = path.join(ROOT, f); if (!fs.existsSync(p)) continue;
  const src = fs.readFileSync(p, 'utf8'), blocks = [];
  if (f.endsWith('.html')) { const re = /<script>([\s\S]*?)<\/script>/g; let m; while ((m = re.exec(src))) blocks.push(m[1]); } else blocks.push(src);
  for (const b of blocks) {
    const text = b.replace(/\/\*@@\w+@@\*\//g, (m, off) => (/=\s*$/.test(b.slice(Math.max(0, off - 3), off)) ? 'null' + ' '.repeat(m.length - 4) : ' '.repeat(m.length)));
    const ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: f.endsWith('.mjs') ? 'module' : 'script', allowReturnOutsideFunction: true });
    walk.simple(ast, { CallExpression(n) {
      if (n.callee.type === 'Identifier' && n.callee.name === '__' && n.arguments[0] && n.arguments[0].type === 'Literal' && typeof n.arguments[0].value === 'string') add(n.arguments[0].value, 'g', f);
    } });
  }
}

/* ---- 3. dane po polsku ---- */
const dataKeys = async () => {
  const ports = JSON.parse(fs.readFileSync(path.join(ROOT, 'world/ports.json'), 'utf8'));
  const OSM = 'Kontury z OpenStreetMap.';
  add(OSM, 'g', 'dane portów');
  const BERTH = /^(.*), nabrzeże (\S+)$/;
  for (const p of ports) {
    for (const f of ['name', 'country', 'kind', 'rec']) add(p[f], 'g', 'port.' + f);
    if (p.note) add((p.note.endsWith(OSM) ? p.note.slice(0, -OSM.length) : p.note).trim(), 'g', 'port.note');
    for (const b of p.berths) { const m = BERTH.exec(b.name); if (m) add(m[1], 'g', 'port.berth'); else if (!/^Nabrzeże \S+$/.test(b.name)) add(b.name, 'g', 'port.berth'); }
    for (const l of p.labels) add(l.text, 'g', 'port.label');
    for (const s of p.scen) { add(s.name, 'g', 'port.scen'); if (p.id === 'cw') add(s.hint, 'g', 'port.hint'); }
  }
  const sim = await import(pathToFileURL(path.join(ROOT, '../ship-sim-prototype/sim.mjs')).href).catch(() => null);
  if (sim && sim.SHIPS) for (const k of Object.keys(sim.SHIPS)) add(sim.SHIPS[k].name, 'g', 'statek');
  const M = await import(pathToFileURL(path.join(ROOT, 'missions.mjs')).href);
  for (const list of Object.values(M.CARGO)) for (const c of list) { add(c.n, 'g', 'ładunek'); add(c.u, 'g', 'jednostka'); }
  for (const l of Object.values(M.NEARBY)) for (const [n] of l) add(n, 'g', 'przystań');
  for (const l of Object.values(M.SITES)) for (const [n] of l) add(n, 'g', 'pole instalacji');
  for (const v of Object.values(M.LABEL_SITE)) add(v, 'g', 'etykieta misji');
  for (const r of Object.values(M.RIVERS)) { add(r.river, 'g', 'rzeka'); for (const [n] of r.ends) add(n, 'g', 'przystań rzeczna'); }
  for (const c of Object.values(M.CANAL)) add(c.name, 'g', 'kanał');
  for (const r of Object.values(M.LABEL)) for (const v of Object.values(r)) add(v, 'g', 'etykieta misji');
  for (const v of Object.values(M.TASK)) add(v, 'g', 'zadanie misji');
  add('przystań w okolicy', 'g', 'misje');
  const V = await import(pathToFileURL(path.join(ROOT, 'voyages.mjs')).href);
  for (const v of Object.values(V.TIER_NAME)) add(v, 'g', 'rodzaj rejsu');
  add(V.GULF, 'g', 'strefa piratów');
  for (const c of V.CANALS || []) add(c.name, 'g', 'kanał');
  for (const m of fs.readFileSync(path.join(ROOT, 'voyages.mjs'), 'utf8').matchAll(/zone: '([^']+)'/g)) add(m[1], 'g', 'strefa piratów');
};

/* ---- 2. statyczny HTML gry ---- */
const domKeys = async () => {
  const { chromium } = require('playwright');
  const wrapped = path.join(ROOT, 'tests-e2e/.extract-wrapped.html');
  const body = fs.readFileSync(path.join(ROOT, 'mostek.html'), 'utf8');
  fs.writeFileSync(wrapped, '<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>' + body + '</body></html>');
  const PH = path.join(ROOT, 'tests-e2e/node_modules/phaser/dist/phaser.min.js');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await browser.newContext({ locale: 'en-GB', viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { globalThis.__kapCollect = new Set(); });
    const page = await ctx.newPage();
    await page.route('**/*', (r) => { const u = r.request().url(); if (u.includes('cdn.jsdelivr.net/npm/phaser')) return r.fulfill({ path: PH, contentType: 'application/javascript' }); if (u.startsWith('file://')) return r.continue(); return r.abort(); });
    await page.goto('file://' + wrapped);
    await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 30000 });
    const list = await page.evaluate(() => [...globalThis.__kapCollect]);
    for (const k of list) add(k, 'g', 'html');
  } finally { await browser.close(); fs.rmSync(wrapped, { force: true }); }
};

/* ---- 4. strona startowa ---- */
const landingKeys = () => {
  const f = path.join(ROOT, 'landing/i18n-keys.json');
  if (!fs.existsSync(f)) return;
  for (const k of JSON.parse(fs.readFileSync(f, 'utf8'))) add(k, 'l', 'landing');
};

await dataKeys();
await domKeys();
landingKeys();

/* ---- scalanie z i18n/strings.json ---- */
const master = fs.existsSync(MASTER) ? JSON.parse(fs.readFileSync(MASTER, 'utf8')) : {};
let added = 0, missing = 0, obsolete = 0;
const next = {}, miss = {};
for (const [k, e] of keys) {
  const old = master[k] || {};
  const row = { en: old.en || '', fr: old.fr || '', de: old.de || '', u: [...e.u].sort().join('') };
  next[k] = row;
  if (!master[k]) added++;
  if (!row.en || !row.fr || !row.de) { missing++; miss[k] = [...e.src].join(','); }
}
for (const k of Object.keys(master)) if (!keys.has(k)) { obsolete++; if (WRITE && (master[k].en || master[k].fr || master[k].de)) next[k] = { ...master[k], u: '', old: true }; }
console.log('kluczy w kodzie/danych:', keys.size, '| nowych:', added, '| bez pełnego tłumaczenia:', missing, '| nieużywanych we wpisach:', obsolete);
fs.writeFileSync(path.join(ROOT, 'i18n/missing.json'), JSON.stringify(miss, null, 1));
if (WRITE) {
  // Kolejność: dotychczasowe wpisy zostają na swoich miejscach (numery w tr.mjs się nie przesuwają), nowe dochodzą na końcu w kolejności znalezienia.
  const ordered = {};
  for (const k of Object.keys(master)) if (next[k]) ordered[k] = next[k];
  for (const k of Object.keys(next)) if (!(k in ordered)) ordered[k] = next[k];
  fs.writeFileSync(MASTER, JSON.stringify(ordered, null, 1) + '\n');
  console.log('zapisano', MASTER);
}
