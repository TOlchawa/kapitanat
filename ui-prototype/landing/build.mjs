// Strona startowa gry (landing): składa landing/dist/index.html + dist/assets/* z szablonu index.template.html.
// Dane (sylwetki statków, lądy świata, szlaki rejsów, porty) bierze z modułów gry, więc strona pokazuje to samo, co gra.
// Użycie (z folderu ui-prototype/landing):  node build.mjs            → ../site/start/ ; przycisk START prowadzi do gra/
//                                         GAME_URL=https://memoritta.com/gry/kapitanat/ node build.mjs   → inny adres gry (np. do podglądu)
// Jeśli wcześniej zbudowano grę (node ../build.mjs && node ../make-site.mjs → ../site/index.html), jej kopia trafia do start/gra/index.html:
// cały folder start/ to gotowe drzewo do wdrożenia (strona startowa w index.html, gra w gra/index.html).
import fs from 'fs';
import path from 'path';
import os from 'os';
import { pathToFileURL, fileURLToPath } from 'url';
import { runtimeSource } from '../i18n/dict.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const proto = path.join(here, '..');
const GAME_URL = process.env.GAME_URL || 'gra/';
const OUT = process.env.OUT_DIR || path.join(proto, 'site', 'start');      // site/ jest w .gitignore

// --- moduły gry (art.mjs nie eksportuje SHIPS_ART, więc dopisujemy eksport do tymczasowej kopii) ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-'));
const artSrc = fs.readFileSync(path.join(proto, 'art.mjs'), 'utf8');
fs.writeFileSync(path.join(tmp, 'art.mjs'), artSrc + '\nexport { SHIPS_ART };\n');
const Art = await import(pathToFileURL(path.join(tmp, 'art.mjs')).href);
const V = await import(pathToFileURL(path.join(proto, 'voyages.mjs')).href);
const P = await import(pathToFileURL(path.join(proto, 'prestige.mjs')).href);
const ports = JSON.parse(fs.readFileSync(path.join(proto, 'world/ports.json'), 'utf8'));
const land = JSON.parse(fs.readFileSync(path.join(proto, 'world/world-land.json'), 'utf8'));
const portMap = new Map(ports.map((p) => [p.id, p]));

// --- 1. drabina statków: sylwetki w skali (kadłub z kodu rysunku, długość z modelu gry) ---
const SHIPS = [
  ['motorowka', 'Motorówka', 8.5], ['kuterek', 'Mały kuter rybacki', 12], ['holownik', 'Holownik portowy', 28], ['kuter', 'Duży kuter rybacki', 25],
  ['barka', 'Barka rzeczna', 85], ['coaster', 'Kabotażowiec', 90], ['feeder', 'Feeder 1000 TEU', 150], ['pctc', 'Samochodowiec PCTC', 200], ['heavylift', 'Statek ciężarowy typu Vanguard', 275], ['lngm', 'Gazowiec LNG typu Moss', 290],
  ['panamax', 'Kontenerowiec Panamax', 294], ['lngq', 'Gazowiec LNG typu Q-Flex', 315], ['vlcc', 'Tankowiec VLCC', 330], ['carrier', 'Lotniskowiec', 333], ['carrierw', 'Lotniskowiec szerokokadłubowy', 333], ['ulcc', 'Supertankowiec ULCC', 380], ['ulcv', 'Kontenerowiec ULCV', 400],
];
const K_PX = 1.9;     // px na metr długości statku
const ladder = SHIPS.map(([key, name, L]) => {
  const inner = Art.SHIPS_ART[key]();
  const m = /^[^]*?<clipPath/.exec(inner) ? inner.match(/<polygon points="([^"]+)"/) : null;     // pierwszy wielokąt = kadłub (clipPath)
  const xs = m ? m[1].split(' ').map((p) => +p.split(',')[0]) : [10, 390];
  const span = Math.max(...xs) - Math.min(...xs);
  const w = Math.max(14, L * K_PX * 400 / span), h = w * 88 / 400;
  return '<figure class="ship" style="--w:' + w.toFixed(1) + 'px"><svg viewBox="0 0 400 88" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" role="img" aria-label="' + name + '">' + inner + '</svg>'
    + '<figcaption><b>' + name + '</b><span translate="no" data-len="' + L + '">' + (L % 1 ? String(L).replace('.', ',') : L) + ' m</span></figcaption></figure>';     // długość wpisuje skrypt strony (zapis liczby zależy od języka)
}).join('\n');

// --- 2. lądy świata jako ścieżka SVG (równoleżnikowo, 1000 px = 360°), uproszczona Douglasem–Peuckerem ---
const SC = 1000 / 360, LAT_TOP = 78, LAT_BOT = -58, VH = (LAT_TOP - LAT_BOT) * SC;
const proj = (lat, lon) => [(lon + 180) * SC, (LAT_TOP - lat) * SC];
function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const sq = (a, b, c) => { const dx = c[0] - b[0], dy = c[1] - b[1], d = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((a[0] - b[0]) * dx + (a[1] - b[1]) * dy) / d)); const ex = b[0] + t * dx - a[0], ey = b[1] + t * dy - a[1]; return ex * ex + ey * ey; };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [i, j] = st.pop(); let md = 0, mi = -1; for (let k = i + 1; k < j; k++) { const d = sq(pts[k], pts[i], pts[j]); if (d > md) { md = d; mi = k; } } if (md > eps * eps && mi > 0) { keep[mi] = 1; st.push([i, mi], [mi, j]); } }
  return pts.filter((_, i) => keep[i]);
}
let landPath = '';
for (const ring of land.rings) {
  const pts = []; for (let i = 0; i + 1 < ring.length; i += 2) pts.push(proj(ring[i + 1] / land.u, ring[i] / land.u));
  if (pts.every((p) => p[1] > VH + 4)) continue;                       // Antarktyda i spółka poza kadrem
  const s = dp(pts, 0.6); if (s.length < 3) continue;
  landPath += 'M' + s.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}
const lonOf = (x) => x; // (czytelność) współrzędne ścieżek są już w układzie viewBox

// --- 3. szlaki rejsów z grafu gry (lanePath), z kanałami jako prostym odcinkiem ---
const pj = (ll) => proj(ll[0], ll[1]).map((v) => +v.toFixed(1));
const smooth = (a) => a;     // polilinia wystarcza: węzły są gęste, a rysunek jest schematyczny
const route = (legs) => ({ pts: legs.flat().map(pj), km: Math.round(legs.reduce((s, l) => s + V.laneKm(l), 0)) });
const lp = (a, b) => V.lanePath(a, b, portMap);
const ROUTES = {
  suez: { title: 'Gdynia → Singapur', canal: { name: 'Kanał Sueski', len: 193, at: pj([30.5, 32.4]) }, ...route([lp('gdy', 'psd'), lp('suz', 'sin')]),
          ports: ['gdy', 'sin'], danger: [{ name: 'Zatoka Adeńska', at: pj([12.5, 48.0]), r: 20 }, { name: 'Cieśnina Malakka', at: pj([3.5, 100.5]), r: 11, side: 'left' }] },
  panama: { title: 'Nowy Jork → Los Angeles', canal: { name: 'Kanał Panamski', len: 82, at: pj([9.15, -79.7]) }, ...route([lp('nyc', 'cri'), lp('bal', 'lax')]),
          ports: ['nyc', 'lax'], danger: [] },
};
ROUTES.suez.km += 193; ROUTES.panama.km += 82;
const PORTS = Object.fromEntries(ports.filter((p) => p.id !== 'cw').map((p) => [p.id, { n: p.name.replace(/ \(.*\)/, ''), at: pj([p.lat, p.lon]) }]));

// --- 4. skład strony ---
let html = fs.readFileSync(path.join(here, 'index.template.html'), 'utf8');
const sub = { GAME_URL, LADDER: ladder, LAND_PATH: landPath, VIEW_H: VH.toFixed(1), ROUTES_JSON: JSON.stringify(ROUTES), PORTS_JSON: JSON.stringify(PORTS), RANKS_JSON: JSON.stringify(P.RANKS),
  N_PORTS: String(ports.filter((p) => p.id !== 'cw').length), N_SHIPS: String(SHIPS.length), I18N: runtimeSource('l') };
// I18N (słownik) wstawiamy na końcu i dopiero potem szukamy niepodstawionych znaczników
const { I18N, ...rest } = sub;
for (const [k, v] of Object.entries(rest)) html = html.split('{{' + k + '}}').join(v);
const left = html.match(/\{\{[A-Z_]+\}\}/g); if (left) throw new Error('niepodstawione znaczniki: ' + left.join(', '));
html = html.split('{{I18N}}').join(I18N);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
for (const f of fs.readdirSync(path.join(here, 'assets'))) fs.copyFileSync(path.join(here, 'assets', f), path.join(OUT, 'assets', f));
// Teksty z danych (nie ma ich w szablonie), które strona tłumaczy w skrypcie przez __(): dla landing/keys.mjs → i18n-keys.json
if (process.env.LANDING_KEYS_OUT) {
  const names = new Set();
  SHIPS.forEach(([, n]) => names.add(n));
  for (const r of Object.values(ROUTES)) { names.add(r.canal.name); (r.danger || []).forEach((d) => names.add(d.name)); r.ports.forEach((id) => names.add(PORTS[id].n)); }
  P.RANKS.forEach((n) => names.add(n));
  fs.writeFileSync(process.env.LANDING_KEYS_OUT, JSON.stringify([...names], null, 1));
}
const gameFile = path.join(proto, 'site', 'index.html');
if (!GAME_URL.startsWith('http') && fs.existsSync(gameFile)) { fs.mkdirSync(path.join(OUT, 'gra'), { recursive: true }); fs.copyFileSync(gameFile, path.join(OUT, 'gra', 'index.html')); }
fs.rmSync(tmp, { recursive: true, force: true });
const sz = (f) => fs.statSync(f).size;
console.log('zapisano', path.join(OUT, 'index.html'), (sz(path.join(OUT, 'index.html')) / 1024).toFixed(1) + ' KB; land', (landPath.length / 1024).toFixed(1), 'KB; statki', (ladder.length / 1024).toFixed(1), 'KB');
console.log('trasy km:', Object.entries(ROUTES).map(([k, r]) => k + '=' + r.km + ' (' + r.pts.length + ' pkt)').join(', '), '| START →', GAME_URL);
