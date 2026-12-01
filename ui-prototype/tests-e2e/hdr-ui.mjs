// Nagłówek w rozgrywce (na misji) a w treningu: w treningu listy statku, załadowania i scenariusza, w rozgrywce zwykła etykieta statku,
// ikona statku (cała zamalowana = załadowany, sam kontur = balast) i ikony rodzaju misji (symbol portu + strzałka od niego = wyjście z portu,
// strzałka do niego = dokowanie, tor między brzegami ze strzałką = przejście toru). Komputer, telefon pion 360×654 i poziom 704×285.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node hdr-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const A = (page, fn, arg) => page.evaluate(fn, arg);
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const startJob = (page, key) => page.evaluate((key) => {
  const k = window.__kap; k.Career.cheat = true;
  const e = k.CAT.get(key), j = k.J.makeJob(e, k.JOB_CTX, Math.random);
  return k.startJob(j);
}, key);
// geometria ikony misji: środki kotwicy i strzałki w układzie ekranu
const icon = (page) => A(page, () => {
  const sv = document.querySelector('#roScen svg'); if (!sv) return null;
  const an = sv.querySelector('.anch'), paths = [...sv.querySelectorAll('path')], arrow = paths.find((p) => p.getAttribute('stroke-width') === '2.2');
  const c = (e) => { const b = e.getBoundingClientRect(); return b.x + b.width / 2; };
  return { anchor: an ? c(an) : null, arrow: arrow ? c(arrow) : null, banks: paths.filter((p) => p.getAttribute('opacity')).length, w: sv.getBoundingClientRect().width };
});
const hdrState = (page) => A(page, () => {
  const vis = (q) => { const e = document.querySelector(q); return !!e && e.offsetParent !== null; };
  return {
    mission: document.documentElement.dataset.mission, selShip: vis('#selShip'), selLoad: vis('#selLoad'), selScen: vis('#selScen'), roShip: vis('#roShip'), roLoad: vis('#roLoad'), roScen: vis('#roScen'),
    ship: document.querySelector('#roShip').textContent, cap: document.querySelector('#capScen').textContent,
    laden: document.querySelectorAll('#roLoad path[fill="currentColor"]').length, outline: document.querySelectorAll('#roLoad path[stroke-width="1.7"]').length,
    loadLabel: document.querySelector('#roLoad').getAttribute('aria-label'), scenLabel: document.querySelector('#roScen').getAttribute('aria-label'), loadTitle: document.querySelector('#roLoad').title,
  };
});

/* ================= komputer 1440×900 ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false });
  await A(page, () => { window.__kap.Career.cheat = true; window.__kap.closeWorld(); });
  await page.waitForTimeout(500);
  let h = await hdrState(page);
  ok(h.mission === 'off' && h.selShip && h.selLoad && h.selScen && !h.roShip && !h.roLoad && !h.roScen, 'trening: są trzy listy, a etykiety i ikony ukryte', JSON.stringify(h));
  ok(h.cap === 'Scenariusz', 'trening: podpis nad listą to „Scenariusz”');

  // --- wyjście z portu, statek w balaście ---
  ok(await startJob(page, 'rtm|exit|feeder|ballast'), 'misja: wyjście feederem w balaście przyjęta');
  await page.waitForTimeout(800);
  h = await hdrState(page);
  ok(h.mission === 'on' && !h.selShip && !h.selLoad && !h.selScen && h.roShip && h.roLoad && h.roScen, 'rozgrywka: listy zniknęły, zostały etykieta i ikony', JSON.stringify(h));
  ok(h.ship === 'Feeder 1000 TEU', 'rozgrywka: etykieta statku to nazwa rodzaju statku (' + h.ship + ')');
  ok(h.laden === 0 && h.outline === 1, 'balast: ikona statku to sam kontur (bez wypełnienia), ' + h.outline + ' obrys', JSON.stringify([h.laden, h.outline]));
  ok(/balaś/i.test(h.loadLabel) && h.loadTitle === h.loadLabel, 'balast: opis ikony (podpowiedź i czytnik ekranu): ' + h.loadLabel);
  ok(h.cap === 'Misja', 'rozgrywka: podpis nad ikonami misji to „Misja”');
  let ic = await icon(page);
  ok(ic && ic.anchor != null && ic.arrow != null && ic.anchor < ic.arrow - 8, 'wyjście z portu: strzałka odchodzi od symbolu portu (kotwica po lewej, strzałka po prawej)', JSON.stringify(ic));
  ok(/Wyjście z portu/.test(h.scenLabel) && /Rotterdam/.test(h.scenLabel), 'wyjście: opis ikony: ' + h.scenLabel);
  await page.screenshot({ path: 'h_exit_ballast.png', clip: { x: 0, y: 0, width: 1440, height: 120 } });

  // --- dokowanie, statek załadowany ---
  ok(await startJob(page, 'rtm|entry|pctc|laden'), 'misja: wejście i dobicie PCTC załadowanym przyjęte');
  await page.waitForTimeout(800);
  h = await hdrState(page); ic = await icon(page);
  ok(h.laden === 2 && h.outline === 0 && h.ship === 'PCTC 6 500 aut', 'załadowany: ikona statku cała zamalowana z ładunkiem na pokładzie (' + h.laden + ' wypełnione)', JSON.stringify(h));
  ok(/Załadowany/.test(h.loadLabel), 'załadowany: opis ikony: ' + h.loadLabel);
  ok(ic && ic.anchor != null && ic.arrow != null && ic.anchor > ic.arrow + 8, 'dokowanie: strzałka dochodzi do symbolu portu (strzałka po lewej, kotwica po prawej)', JSON.stringify(ic));
  ok(/Dokowanie/.test(h.scenLabel), 'dokowanie: opis ikony: ' + h.scenLabel);
  await page.screenshot({ path: 'h_dock_laden.png', clip: { x: 0, y: 0, width: 1440, height: 120 } });

  // --- przejście toru ---
  ok(await startJob(page, 'rtm|transit|feeder|laden'), 'misja: przejście toru przyjęte');
  await page.waitForTimeout(800);
  h = await hdrState(page); ic = await icon(page);
  ok(ic && ic.anchor == null && ic.arrow != null && ic.banks >= 1, 'przejście toru: bez kotwicy, strzałka między dwoma brzegami', JSON.stringify(ic));
  ok(/Przejście toru/.test(h.scenLabel), 'przejście toru: opis ikony: ' + h.scenLabel);
  await page.screenshot({ path: 'h_transit.png', clip: { x: 0, y: 0, width: 1440, height: 120 } });

  // --- wszystkie dozwolone misje: ikona i etykieta zgadzają się z manewrem (próbkowanie) ---
  const bad2 = [];
  const keys = await A(page, () => { const k = window.__kap, out = {}; for (const e of k.ENTRIES) if (k.jobValid({ key: e.key })) { const t = e.type + e.ld; if (!out[t]) out[t] = []; out[t].push(e.key); } return Object.values(out).map((a) => a[Math.floor(a.length / 2)]); });
  for (const key of keys) {
    await startJob(page, key);
    const r = await A(page, () => { const k = window.__kap, a = k.app, e = k.CAT.get(a.job.key), sv = document.querySelector('#roScen svg');
      return { type: e.type, ld: a.loading, name: document.querySelector('#roShip').textContent === k.SHIP_LIST.find(([x]) => x === a.shipKey)[1], laden: document.querySelectorAll('#roLoad path[fill="currentColor"]').length, anchor: !!sv.querySelector('.anch'), banks: [...sv.querySelectorAll('path')].filter((p) => p.getAttribute('opacity')).length }; });
    const exp = { dock: [true, 0], exit: [true, 0], transit: [false, 1] }[r.type];
    if (!(r.name && (r.ld === 'laden' ? r.laden === 2 : r.laden === 0) && r.anchor === exp[0] && r.banks === exp[1])) bad2.push(key + ' ' + JSON.stringify(r));
  }
  ok(bad2.length === 0 && keys.length >= 6, `próbka ${keys.length} misji (rodzaj manewru × załadowanie): ikony i etykieta zgadzają się z manewrem`, bad2.slice(0, 3).join(' | '));

  // --- powrót do treningu ---
  await A(page, () => window.__kap.abandonJob()); await page.waitForTimeout(300);
  h = await hdrState(page);
  ok(h.mission === 'off' && h.selShip && h.selLoad && h.selScen && !h.roShip && !h.roLoad && !h.roScen && h.cap === 'Scenariusz', 'rezygnacja z misji: wracają trzy listy', JSON.stringify(h));
  await startJob(page, 'rtm|exit|feeder|ballast'); await page.waitForTimeout(300);
  await A(page, () => { window.__kap.setPort('cw'); window.__kap.app.scen = 0; window.__kap.loadScenario(); }); await page.waitForTimeout(300);
  h = await hdrState(page);
  ok(h.mission === 'off' && h.selShip && !h.roLoad, 'port ćwiczebny (trening) po misji: znów listy', JSON.stringify(h));
  ok(logs.filter((l) => !noise(l)).length === 0, 'komputer: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon: pion 360×654 i poziom 704×285 ================= */
for (const [w, hgt] of [[360, 654], [704, 285]]) {
  const T = `telefon ${w}×${hgt}`;
  const { browser, page, logs } = await open({ w, h: hgt, dsf: 2, scheme: 'dark', world: true, unlock: false, ctxOptions: { hasTouch: true, isMobile: true } });
  await A(page, () => { window.__kap.Career.cheat = true; window.__kap.closeWorld(); }); await page.waitForTimeout(500);
  let R = {}; for (const s of ['.hdr', '#selShip', '#selLoad', '#selScen']) R[s] = await rect(page, s);
  ok(R['#selShip'] && R['#selScen'] && R['#selScen'].r <= w, `${T}: trening: trzy listy w pasku`, JSON.stringify(R['#selScen']));
  for (const [key, nm] of [['rtm|entry|pctc|laden', 'dokowanie, PCTC załadowany'], ['rtm|exit|kuter|ballast', 'wyjście, kuter w balaście'], ['rtm|transit|feeder|laden', 'przejście toru']]) {
    if (!(await startJob(page, key))) { ok(false, `${T}: misja ${nm} nie ruszyła`); continue; }
    await page.waitForTimeout(700);
    R = {}; for (const s of ['.hdr', '#roShip', '#roLoad', '#roScen', '#btnWorld', '.hdr-time']) R[s] = await rect(page, s);
    const clip = await A(page, () => { const e = document.querySelector('#roShip'); return e.scrollWidth - e.clientWidth; });
    ok(R['#roShip'] && R['#roLoad'] && R['#roScen'] && !inter(R['#roShip'], R['#roLoad']) && !inter(R['#roLoad'], R['#roScen']) && !inter(R['#roShip'], R['#roScen']), `${T}: ${nm}: etykieta i dwie ikony stoją obok siebie, bez nakładania`, JSON.stringify(R));
    ok(R['#roScen'].r <= R['.hdr'].r + 1 && R['#roLoad'].x >= R['.hdr'].x && R['.hdr'].r <= w && R['.hdr'].b <= hgt * 0.6, `${T}: ${nm}: pasek mieści się w oknie (${Math.round(R['.hdr'].r)} px szer., ${Math.round(R['.hdr'].b)} px wys.)`);
    ok(clip <= 1, `${T}: ${nm}: nazwa statku nie jest ucięta`, 'ucięte o ' + clip + ' px');
    ok(R['#roLoad'].h >= 18 && R['#roScen'].h >= 18, `${T}: ${nm}: ikony mają ≥ 18 px wysokości`, JSON.stringify([R['#roLoad'].h, R['#roScen'].h]));
    await page.screenshot({ path: `h_${w}x${hgt}_${key.split('|')[1]}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(hgt, 130) } });
  }
  ok(logs.filter((l) => !noise(l)).length === 0, `${T}: brak błędów w konsoli`, logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
