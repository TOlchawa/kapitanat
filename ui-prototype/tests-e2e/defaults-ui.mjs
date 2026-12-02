// Domyślny widok nowego zadania (2026-12-02): widok z mostka (dziób u góry), kadr oddalony tak, żeby było widać port (cel zadania), tempo czasu ×1.
// Sprawdza: stan i kamerę Phasera zaraz po starcie zadania (misja i port z mapy świata, „Od nowa”), zoom na wszystkich portach i scenariuszach
// (cel w kadrze albo zoom na granicy: najmniejszy zoom gry lub najmniejszy statek na ekranie; nigdy bliżej niż dawny kadr), tempo ×1 po ×5/×10,
// pamięć: tylko świadomy wybór (kompas, V) zostaje na kolejne zadania, a chwilowe wyjście (H, przycisk kamery, minimapa) i stary klucz `kap.headup` nie.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node defaults-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const ready = (page) => page.waitForFunction(() => window.__kap && !window.__kap.view.fitShip, null, { timeout: 8000 });
const startPort = async (page, ship, port, si, ld = 'ballast') => {
  await page.evaluate(([ship, port, si, ld]) => { const K = window.__kap, A = K.app; A.shipKey = ship; A.loading = ld; document.querySelector('#selShip').value = ship; K.startPort(port, si); }, [ship, port, si, ld]);
  await ready(page); await page.waitForTimeout(120);
};
const startJob = async (page, key) => {
  const r = await page.evaluate((key) => { const k = window.__kap; k.Career.cheat = true; const e = k.CAT.get(key), j = k.J.makeJob(e, k.JOB_CTX, Math.random); return k.startJob(j); }, key);
  await ready(page); await page.waitForTimeout(120); return r;
};
// Co widzi kamera i co pokazują przyciski
const probe = (page) => page.evaluate(() => {
  const K = window.__kap, A = K.app, v = K.view, cam = K.cam, d = K.dpr, w = cam.width, h = cam.height;
  const c = cam.getWorldPoint(w / 2 + v.ox, h / 2 + v.oy), c2 = cam.getWorldPoint(w / 2 + v.ox, h / 2 + v.oy - 100 * d);
  const ship = [A.s.y, -A.s.x], up = [c2.x - c.x, c2.y - c.y], ul = Math.hypot(up[0], up[1]) || 1, hd = [Math.sin(A.s.psi), -Math.cos(A.s.psi)];
  const pressed = [...document.querySelectorAll('#segSpeed button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => +b.dataset.k);
  return { headUp: A.headUp, hu: v.hu, follow: A.follow, dot: (up[0] * hd[0] + up[1] * hd[1]) / ul, dCenter: Math.hypot(c.x - ship[0], c.y - ship[1]) * v.zoom / d, ts: A.timeScale, pressed, compass: document.querySelector('#compass').getAttribute('aria-pressed'), pref: localStorage.getItem('kap.headup2'), old: localStorage.getItem('kap.headup') };
});
// Kadr startowy względem celu zadania: odległości celów od statku w pikselach CSS, połowa wolnego obszaru, granice zoomu, dawny kadr
const frame = (page) => page.evaluate(() => {
  const K = window.__kap, A = K.app, v = K.view, s = A.s, d = K.dpr, m = A.mission, pts = [], [fw, fh] = v.free, z = v.zoom / d;
  if (m && m.type === 'gate') pts.push(...m.gate); else if (m && m.type === 'berth' && K.port.berths[m.berth]) pts.push(K.port.berths[m.berth].a, K.port.berths[m.berth].b);
  const z0 = v.zoom; K.zoomBy(1e-6); const zmin = v.zoom / d; v.zoom = z0;               // najmniejszy zoom, jaki dopuszcza gra
  const L = A.ship.L, f = 0.2 + 0.1 * Math.max(0, Math.min(1, (60 - L) / 50)), old = Math.min(fw, fh) * f / L * (L > 300 ? 1.15 : 1);
  return { z, zmin, shipPx: L * z, oldZ: old, half: Math.min(fw, fh) / 2, reach: pts.length ? Math.max(...pts.map(([n, e]) => Math.hypot(n - s.x, e - s.y))) * z : 0, none: !pts.length, L, free: [fw, fh] };
});
const open1 = (o) => open({ scheme: 'light', ship: 'kuter', load: 'laden', unlock: true, headUp: true, ...o });

/* ================= pulpit 1440×900 ================= */
{
  const { browser, page, logs } = await open1({ w: 1440, h: 900, dsf: 1 });
  // 1. start zadania z mapy świata: widok z mostka, tempo ×1 mimo ×10
  await page.evaluate(() => { document.querySelector('#segSpeed button[data-k="10"]').click(); });
  ok((await probe(page)).ts === 10, 'przygotowanie: tempo ustawione na ×10');
  await startPort(page, 'pctc', 'gdy', 0);
  let r = await probe(page);
  ok(r.headUp === true && r.hu === 1 && r.follow === true, 'nowe zadanie: domyślnie widok z mostka, bez płynnego obrotu (hu = 1)', JSON.stringify(r));
  ok(r.dot > 0.99999 && r.dCenter < 0.5, 'dziób u góry ekranu, statek w środku wolnego obszaru (cos ' + r.dot.toFixed(6) + ', ' + r.dCenter.toFixed(2) + ' px)', JSON.stringify(r));
  ok(r.compass === 'true', 'kompas pokazuje włączony widok z mostka (aria-pressed=true)');
  ok(r.ts === 1 && r.pressed.length === 1 && r.pressed[0] === 1, 'nowe zadanie startuje w tempie ×1 (przycisk ×1 wciśnięty, reszta nie)', JSON.stringify(r));
  ok(r.pref === null, 'domyślny widok nie zapisuje się jako wybór gracza (brak klucza kap.headup2)', JSON.stringify(r));
  let f = await frame(page);
  ok(f.reach <= f.half + 1 && f.z <= f.oldZ + 1e-9, 'port jest w kadrze: cel ' + f.reach.toFixed(0) + ' px od statku, połowa kadru ' + f.half.toFixed(0) + ' px; zoom ' + f.z.toFixed(3) + ' px/m (dawny kadr ' + f.oldZ.toFixed(3) + ')', JSON.stringify(f));
  await page.screenshot({ path: 'd_desk_gdy.png' });

  // 2. „Od nowa” w tempie ×5 wraca do ×1, widok z mostka zostaje
  await page.evaluate(() => { document.querySelector('#segSpeed button[data-k="5"]').click(); });
  ok((await probe(page)).ts === 5, 'przygotowanie: tempo ×5');
  await page.click('#btnReset'); await ready(page); await page.waitForTimeout(150);
  r = await probe(page);
  ok(r.ts === 1 && r.pressed[0] === 1 && r.headUp && r.hu === 1, '„Od nowa” zaczyna zadanie w tempie ×1 i w widoku z mostka', JSON.stringify(r));

  // 3. misja z tablicy: to samo
  await page.evaluate(() => { document.querySelector('#segSpeed button[data-k="2"]').click(); });
  ok(await startJob(page, 'rtm|exit|feeder|ballast'), 'misja (wyjście z Rotterdamu feederem) przyjęta');
  r = await probe(page); f = await frame(page);
  ok(r.headUp && r.hu === 1 && r.ts === 1 && r.dot > 0.99999, 'misja: widok z mostka i tempo ×1', JSON.stringify(r));
  ok(!f.none && (f.reach <= f.half + 1 || f.z <= f.zmin * 1.01 || f.shipPx <= 4.05), 'misja wyjścia: brama wyjścia w kadrze albo zoom na granicy (cel ' + f.reach.toFixed(0) + ' px, połowa ' + f.half.toFixed(0) + ' px, zoom ' + f.z.toFixed(3) + ', min ' + f.zmin.toFixed(3) + ')', JSON.stringify(f));
  await page.screenshot({ path: 'd_desk_misja.png' });

  // 4. pamięć wyboru: chwilowe wyjście nie zostaje, świadome tak
  await page.keyboard.press('h'); await page.waitForFunction(() => window.__kap.view.hu === 0, null, { timeout: 8000 });
  r = await probe(page);
  ok(r.headUp === false && r.pref === null, 'H (cały port) kończy widok z mostka, ale nie zapisuje wyboru', JSON.stringify(r));
  await startPort(page, 'pctc', 'rtm', 0);
  r = await probe(page);
  ok(r.headUp === true && r.hu === 1 && r.follow === true, 'następne zadanie po chwilowym wyjściu znów zaczyna z mostka', JSON.stringify(r));
  await page.click('#btnFollow');                                         // wyłączenie kamery za statkiem
  r = await probe(page);
  ok(r.headUp === false && r.pref === null, 'przycisk kamery kończy widok z mostka bez zapisu wyboru', JSON.stringify(r));
  await startPort(page, 'pctc', 'rtm', 1);
  ok((await probe(page)).headUp === true, 'po przycisku kamery następne zadanie znów z mostka');
  await page.click('#compass'); await page.waitForFunction(() => window.__kap.view.hu === 0, null, { timeout: 8000 });   // świadomy wybór: północ u góry
  r = await probe(page);
  ok(r.headUp === false && r.pref === 'off', 'kliknięcie kompasu wyłącza widok i zapisuje wybór „off”', JSON.stringify(r));
  await startPort(page, 'pctc', 'gdy', 1);
  r = await probe(page);
  ok(r.headUp === false && r.hu === 0 && r.follow === true && Math.abs(r.dot) < 1.0001, 'świadomy wybór „północ u góry” zostaje na następnym zadaniu', JSON.stringify(r));
  f = await frame(page);
  ok(f.reach <= f.half + 1 || f.z <= f.zmin * 1.01 || f.shipPx <= 4.05, 'bez widoku z mostka kadr startowy też obejmuje port (cel ' + f.reach.toFixed(0) + ' px, połowa ' + f.half.toFixed(0) + ' px)', JSON.stringify(f));
  await page.keyboard.press('v'); await page.waitForFunction(() => window.__kap.view.hu === 1, null, { timeout: 8000 });
  r = await probe(page);
  ok(r.headUp === true && r.pref === 'on', 'klawisz V włącza widok z mostka i zapisuje „on”', JSON.stringify(r));
  await startPort(page, 'pctc', 'gdy', 0);
  ok((await probe(page)).headUp === true, 'świadomy wybór „on” zostaje na następnym zadaniu');

  // 5. odświeżenie: stary klucz kap.headup=off (zapisywany także przy chwilowych wyjściach) jest ignorowany, nowy działa
  await page.evaluate(() => { localStorage.removeItem('kap.headup2'); localStorage.setItem('kap.headup', 'off'); });
  await page.reload();
  await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  await page.evaluate(() => { window.__kap.Career.cheat = true; window.__kap.closeWorld(); });
  await page.waitForTimeout(1200);
  r = await probe(page);
  ok(r.headUp === true && r.hu === 1 && r.old === 'off' && r.pref === null, 'po odświeżeniu stary klucz kap.headup=off nie wyłącza widoku z mostka', JSON.stringify(r));
  ok(logs.filter((l) => !noise(l)).length === 0, 'pulpit: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= zoom na portach: wszystkie porty × scenariusze, pulpit i telefon ================= */
for (const [name, o] of [['pulpit 1440×900', { w: 1440, h: 900 }], ['telefon 360×654', { w: 360, h: 654, ctxOptions: { hasTouch: true, isMobile: true } }]]) {
  const { browser, page, logs } = await open1({ dsf: 1, ...o });
  const list = await page.evaluate(() => window.__kap.PORTS.flatMap((P) => P.scen.map((sc, i) => [P.id, i, sc.id])));
  let seen = 0, inView = 0, pinned = 0, wrong = [], tight = 0; const by = { pctc: [0, 0], kuter: [0, 0] };
  for (const ship of ['pctc', 'kuter']) for (const [id, i, sid] of list) {
    await startPort(page, ship, id, i, 'ballast');
    const f = await frame(page), r = await probe(page);
    seen++;
    const atMin = f.z <= f.zmin * 1.01, atFloor = f.shipPx <= 4.05, vis = f.none || f.reach <= f.half + 1;
    by[ship][1]++; if (vis) { inView++; by[ship][0]++; } else if (atMin || atFloor) pinned++; else wrong.push(ship + ' ' + id + '/' + sid + ' cel ' + f.reach.toFixed(0) + ' px > ' + f.half.toFixed(0));
    if (f.z > f.oldZ + 1e-9) wrong.push(ship + ' ' + id + '/' + sid + ' zoom ' + f.z.toFixed(3) + ' bliżej niż dawny ' + f.oldZ.toFixed(3));
    if (!(r.headUp && r.hu === 1 && r.dot > 0.99999 && r.ts === 1)) wrong.push(ship + ' ' + id + '/' + sid + ' widok/tempo ' + JSON.stringify(r));
    if (f.half < 40) tight++;
  }
  ok(wrong.length === 0, name + ': ' + seen + ' startów (PCTC i kuter): cel w kadrze w ' + inView + ', zoom na granicy w ' + pinned + ', nigdy bliżej niż dawny kadr, zawsze z mostka i ×1' + (tight ? ' (' + tight + ' z wąskim wolnym obszarem)' : ''), wrong.slice(0, 6).join(' | '));
  console.log('     ' + name + ': cel w kadrze: PCTC ' + by.pctc[0] + '/' + by.pctc[1] + ', kuter ' + by.kuter[0] + '/' + by.kuter[1]);
  ok(logs.filter((l) => !noise(l)).length === 0, name + ': brak błędów w konsoli', logs.filter((l) => !noise(l)).slice(0, 3).join(' | '));
  await browser.close();
}

/* ================= telefon w pionie 360×654 i w poziomie 704×285: zrzuty i układ ================= */
for (const [name, w, h] of [['pion', 360, 654], ['poziom', 704, 285]]) {
  const { browser, page, logs } = await open1({ w, h, dsf: 1, ctxOptions: { hasTouch: true, isMobile: true } });
  await page.evaluate(() => { document.querySelector('#segSpeed button[data-k="10"]').click(); });
  await startPort(page, 'pctc', 'rtm', 0, 'laden');
  const r = await probe(page), f = await frame(page);
  ok(r.headUp && r.hu === 1 && r.dot > 0.99999 && r.dCenter < 0.5 && r.ts === 1, 'telefon ' + name + ': widok z mostka, statek w środku wolnego obszaru, tempo ×1', JSON.stringify(r));
  ok(f.reach <= f.half + 1 || f.z <= f.zmin * 1.01 || f.shipPx <= 4.05, 'telefon ' + name + ': port w kadrze albo zoom na granicy (cel ' + f.reach.toFixed(0) + ' px, połowa kadru ' + f.half.toFixed(0) + ' px, statek ' + f.shipPx.toFixed(1) + ' px)', JSON.stringify(f));
  await page.screenshot({ path: 'd_phone_' + name + '.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon ' + name + ': brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
