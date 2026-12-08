// Holowniki: ukrywanie wygaszonych i ciągnięcie na linie przy nabrzeżu (2026-12-08). Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node tug-pull.mjs
// Sprawdza: duszka (holownik czeka na burcie od wody, nie między burtą a kei), pchanie do kei, ciągnięcie od kei (ta sama burta, mnożnik siły 0,85), powrót do pchania po oddaleniu
// (histereza 33/45 m, obejście statku w ok. 3 s), wygaszenie przy prędkości (ukryty w 2D, bez strzałki), brak miejsca (holownik wyłączony, siła zanika), tryb w interfejsie
// (data-mode, opisy), cofanie czasu z holownikami, zapis do powtórki (kanały) i widok 3D z liną i ukrytymi holownikami. Zrzuty do katalogu z OUT=…
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg, extra = '') => { n++; console.log((c ? 'OK   ' : 'FAIL ') + msg + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const NOISE = /GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i;
const errs = (logs) => logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !NOISE.test(l));

// Wyjście z portu ćwiczebnego: burta lewa 2,5 m od nabrzeża (nabrzeże po lewej, woda po prawej)
const load = (page, ship) => page.evaluate((ship) => {
  const K = window.__kap, A = K.app;
  K.Career.cheat = true; K.NPC.density = 0; A.tvHold = false;
  A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship;
  K.setPort('cw'); A.scen = 3; K.loadScenario(); A.paused = false; A.timeScale = 1; A.windSpd = 0;
}, ship);
const zoom = (page, pxm) => page.evaluate((pxm) => { const K = window.__kap; K.view.fitShip = false; K.zoomBy(K.dpr / pxm / K.view.zoom); K.app.follow = true; }, pxm);   // pxm: metrów na piksel CSS
const run = (page, secs) => page.evaluate((secs) => { const K = window.__kap, A = K.app; for (let i = 0; i < Math.round(secs * 10) && !A.contact; i++) K.advance(0.1); return !A.contact; }, secs);
const tvs = (page) => page.evaluate(() => { const K = window.__kap, A = K.app, g = A.ship.spec.tug; return { n: g.n, tv: A.s.tv.map((t) => ({ mode: t.mode, st: +t.st.toFixed(3), stT: t.stT, pf: +t.pf.toFixed(3), pfT: t.pfT, vis: +t.vis.toFixed(3), gh: +t.gh.toFixed(3), off: t.off, rP: Math.round(t.rP), rS: Math.round(t.rS) })), t: +A.s.t.toFixed(2), F: A.s.tugF.map((f) => Math.round(f)), k: K.makeCtl().tugs.map((q) => q.k), gap: (() => { const q = K.quayState(A.s, A.ship); return q ? +q.gap.toFixed(1) : null; })() }; });
const setTug = (page, p) => page.evaluate((p) => { const K = window.__kap; K.setTug('bow', p); K.setTug('stern', p); }, p);
// odstęp burty od nabrzeża zmieniony na g [m] (przesunięcie po normalnej do nabrzeża)
const moveGap = (page, g) => page.evaluate((g) => { const K = window.__kap, A = K.app, q = K.quayState(A.s, A.ship), d = g - q.gap; A.s.x += q.q.w[0] * d; A.s.y += q.q.w[1] * d; }, g);
const palette = (page) => page.evaluate(() => { const v = getComputedStyle(document.documentElement).getPropertyValue('--assist').trim(), x = parseInt(v.slice(1), 16); return [x >> 16, (x >> 8) & 255, x & 255]; });
// Punkt w układzie statku → piksel CSS
const cssAt = (page, bx, by) => page.evaluate(([bx, by]) => { const K = window.__kap, s = K.app.s, px = K.view.px, sn = Math.sin(s.psi), cs = Math.cos(s.psi), x = bx, y = by; return K.worldToCss(s.y + x * sn + y * cs, -(s.x + x * cs - y * sn)); }, [bx, by]);
// czy w sąsiedztwie 7×7 jest piksel w kolorze pomocy bocznej
const hasAssist = async (page, pt, pal) => {
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([shot, pt, pal]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
    const d = c.getImageData(Math.round(pt[0]) - 3, Math.round(pt[1]) - 3, 7, 7).data; let hit = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - pal[0]) + Math.abs(d[i + 1] - pal[1]) + Math.abs(d[i + 2] - pal[2]) < 90) hit++;
    return hit;
  }, [shot, pt, pal]);
};

/* ================= komputer 1440×900, statek z holownikami ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'pctc', load: 'laden' });
  const pal = await palette(page);
  await load(page, 'pctc'); await zoom(page, 0.8); await page.waitForTimeout(700);
  let r = await tvs(page);
  const gi = r.tv.map((_, i) => i).filter((i) => (i === 0 ? r.n >= 2 : r.n >= 1));      // dziób tylko przy ≥ 2 holownikach, rufa zawsze, gdy są holowniki
  ok(r.n >= 2 && r.gap !== null && r.gap < 6, 'PCTC ma holowniki (' + r.n + ') i stoi przy nabrzeżu (' + r.gap + ' m)', JSON.stringify(r));
  ok(r.tv.every((t) => t.mode === null && t.stT === 1 && t.gh > 0.9 && t.vis === 0), 'czekający holownik (duszek) stoi na burcie od wody, nie między burtą a nabrzeżem', JSON.stringify(r.tv));
  ok(r.tv.every((t) => t.rP < 12 && t.rS >= 60), 'pomiar: z lewej nabrzeże tuż przy burcie, z prawej woda', JSON.stringify(r.tv));

  // ---- siła od nabrzeża (w prawo): ciągnięcie z burty od wody
  await setTug(page, 0.5); await run(page, 0.4);
  r = await tvs(page);
  ok(gi.every((i) => r.tv[i].mode === 'pull' && r.tv[i].stT === 1 && r.tv[i].pfT === 1), 'siła od kei: ciągnięcie z prawej burty (od wody)', JSON.stringify(r.tv));
  ok(r.k.every((k) => Math.abs(k - 0.85) < 1e-9), 'mnożnik siły ciągnięcia 0,85 trafia do fizyki', JSON.stringify(r.k));
  await run(page, 5); r = await tvs(page);
  ok(gi.every((i) => r.tv[i].vis > 0.99 && r.tv[i].pf > 0.99 && r.tv[i].st > 0.99), 'po kilku sekundach holownik stoi na swoim miejscu w pełni widoczny, obrócony do ciągnięcia', JSON.stringify(r.tv));
  await page.waitForTimeout(300);
  // piksele: środek ciągnącego holownika (39 m od burty) i środek liny (12,5 m za burtą) mają kolor pomocy bocznej
  const geo = await page.evaluate(() => { const K = window.__kap, A = K.app, sh = A.ship; return { x: (A.ship.spec.tug.n >= 2 ? 0.38 : -0.38) * sh.L, hw: K.tvHw(sh, A.ship.spec.tug.n >= 2 ? 0 : 1), px: K.view.px }; });
  const tugC = await cssAt(page, geo.x, geo.hw + 39), lineC = await cssAt(page, geo.x, geo.hw + 14);
  ok((await hasAssist(page, tugC, pal)) >= 3, 'rysunek 2D: ciągnący holownik widoczny 39 m od burty (' + tugC.map(Math.round) + ')');
  ok((await hasAssist(page, lineC, pal)) >= 1, 'rysunek 2D: lina holownicza między burtą a holownikiem (' + lineC.map(Math.round) + ')');
  const quaySide = await cssAt(page, geo.x, -(geo.hw + 14.5));
  ok((await hasAssist(page, quaySide, pal)) === 0, 'rysunek 2D: między burtą a nabrzeżem nie ma holownika');
  await page.screenshot({ path: OUT + '/tug-1-ciagnie.png' });
  const ui = await page.evaluate(() => ({ row: document.querySelector('#tgStern').dataset.mode, panel: document.querySelector('#fStern').dataset.mode, aria: document.querySelector('#aSternM').getAttribute('aria-label'), title: document.querySelector('#aSternM').title }));
  ok(ui.row === 'pull' && ui.panel === 'pull' && /na linie/.test(ui.aria) && /85 %/.test(ui.title), 'interfejs: rząd i panel w trybie „na linie”, opis mówi dlaczego', JSON.stringify(ui));

  // ---- siła do nabrzeża (w lewo): pchanie z tej samej burty, holownik się obraca
  await setTug(page, -0.5); await run(page, 0.4);
  r = await tvs(page);
  ok(gi.every((i) => r.tv[i].mode === 'push' && r.tv[i].stT === 1 && r.tv[i].pfT === 0) && r.k.every((k) => k === 1), 'siła do kei: pchanie z prawej burty (ta sama burta co ciągnięcie), mnożnik 1', JSON.stringify(r));
  await run(page, 3); r = await tvs(page);
  ok(gi.every((i) => r.tv[i].pf < 0.01 && r.tv[i].st > 0.99), 'po obrocie holownik pcha dziobem do burty', JSON.stringify(r.tv));
  const ui2 = await page.evaluate(() => ({ row: document.querySelector('#tgStern').dataset.mode }));
  ok(ui2.row === '', 'interfejs: znaczek trybu znika przy pchaniu', JSON.stringify(ui2));
  await page.screenshot({ path: OUT + '/tug-2-pcha.png' });

  // ---- oddalanie od nabrzeża: ciągnięcie trwa do 45 m, potem holownik obchodzi statek i pcha od strony kei
  await setTug(page, 0.5); await run(page, 1); await run(page, 5);
  r = await tvs(page); ok(gi.every((i) => r.tv[i].mode === 'pull'), 'znowu ciągnie od kei', JSON.stringify(r.tv));
  await moveGap(page, 38); await run(page, 0.4); r = await tvs(page);
  ok(gi.every((i) => r.tv[i].mode === 'pull' && r.tv[i].rP >= 34 && r.tv[i].rP < 45), 'statek ok. 40 m od kei (pomiar ' + gi.map((i) => r.tv[i].rP) + ' m): ciągnięcie trwa dzięki histerezie, bo próg powrotu to 45 m', JSON.stringify(r.tv));
  await moveGap(page, 50); await run(page, 0.4); r = await tvs(page);   // pomiar ok. 53 m
  ok(gi.every((i) => r.tv[i].mode === 'push' && r.tv[i].stT === -1), 'statek 50 m od kei: wraca do pchania, holownik idzie na burtę od nabrzeża', JSON.stringify(r.tv));
  const t0 = r.t; await run(page, 1.2); r = await tvs(page);
  ok(gi.every((i) => Math.abs(r.tv[i].st) < 0.5 && r.tv[i].vis > 0.9), 'w trakcie obchodzenia (ok. 1,6 s) holownik jest za dziobem/rufą, nadal widoczny', JSON.stringify(r.tv));
  await page.screenshot({ path: OUT + '/tug-3-obchodzi.png' });
  await run(page, 3); r = await tvs(page);
  ok(gi.every((i) => Math.abs(r.tv[i].st + 1) < 0.01 && r.tv[i].pf < 0.01), 'po ok. 3 s stoi po drugiej burcie i pcha', JSON.stringify(r.tv));
  ok(r.t - t0 >= 4 && r.t - t0 < 5, 'czas całego obejścia ok. 3 s po decyzji');

  // ---- mnożnik siły: ten sam statek, siła od kei (ciągnięcie) i do kei (pchanie), po 6 s
  const force = async (p) => { await load(page, 'pctc'); await setTug(page, p); await run(page, 6); const q = await tvs(page); return { F: q.F, k: q.k }; };
  const fp = await force(0.5), fq = await force(-0.5);
  const ratios = fp.F.map((f, i) => Math.abs(f) / Math.abs(fq.F[i]));
  ok(ratios.every((x) => Math.abs(x - 0.85) < 0.02), 'siła ciągnięcia = 85 % siły pchania (stosunki ' + ratios.map((x) => x.toFixed(3)) + ')', JSON.stringify([fp, fq]));
  ok(fp.F.every((f) => f > 0) && fq.F.every((f) => f < 0), 'kierunek siły taki, jak wybrano (prawo +, lewo −)');

  // ---- wygaszenie przy prędkości: holownik znika (też strzałka), po zwolnieniu wraca
  await load(page, 'pctc'); await zoom(page, 0.8); await moveGap(page, 80); await setTug(page, 0.5); await run(page, 3); await page.waitForTimeout(700);
  r = await tvs(page); ok(gi.every((i) => r.tv[i].mode === 'push' && r.tv[i].vis > 0.99), 'daleko od kei i wolno: holownik widoczny', JSON.stringify(r.tv));
  const geo2 = await page.evaluate(() => { const K = window.__kap, A = K.app, sh = A.ship; return { x: (A.ship.spec.tug.n >= 2 ? 0.38 : -0.38) * sh.L, hw: K.tvHw(sh, A.ship.spec.tug.n >= 2 ? 0 : 1) }; });
  const tugP = await cssAt(page, geo2.x, -(geo2.hw + 14.5));
  await page.waitForTimeout(300);
  ok((await hasAssist(page, tugP, pal)) >= 3, 'rysunek 2D: pchający holownik stoi z lewej burty (' + tugP.map(Math.round) + ')');
  await page.evaluate(() => { const A = window.__kap.app; A.s.u = 6.2 * 0.514444; });
  for (let i = 0; i < 8; i++) { await page.evaluate(() => { const A = window.__kap.app; A.s.u = 6.2 * 0.514444; A.s.v = 0; window.__kap.advance(0.1); }); }
  r = await tvs(page);
  ok(gi.every((i) => r.tv[i].off && r.tv[i].vis < 0.2), 'przy 6,2 w. holownik jest wygaszony i znika', JSON.stringify(r.tv));
  for (let i = 0; i < 12; i++) await page.evaluate(() => { const A = window.__kap.app; A.s.u = 6.2 * 0.514444; A.s.v = 0; window.__kap.advance(0.1); });
  await page.waitForTimeout(200);
  r = await tvs(page); ok(gi.every((i) => r.tv[i].vis === 0 && r.tv[i].gh === 0), 'po chwili całkiem ukryty (bez duszka)', JSON.stringify(r.tv));
  ok((await hasAssist(page, await cssAt(page, geo2.x, -(geo2.hw + 14.5)), pal)) === 0, 'rysunek 2D: po wygaszeniu w tym miejscu nie ma holownika');
  await page.screenshot({ path: OUT + '/tug-4-wygaszony.png' });
  await page.evaluate(() => { const A = window.__kap.app; A.s.u = 0; A.s.v = 0; });
  await run(page, 2); r = await tvs(page);
  ok(gi.every((i) => !r.tv[i].off && r.tv[i].vis > 0.99), 'po zwolnieniu holownik wraca', JSON.stringify(r.tv));

  // ---- brak miejsca po obu burtach: wyłączony, siła zanika, przyciski dalej działają
  await load(page, 'pctc'); await moveGap(page, 80); await setTug(page, 0.5); await run(page, 20);
  const f0 = (await tvs(page)).F.map(Math.abs);
  await page.evaluate(() => { const K = window.__kap, A = K.app; A.tvHold = true; A.s.tv.forEach((t) => K.TG.tugDecide(t, 0.5, false, 10, 10)); });
  await run(page, 30); r = await tvs(page);
  ok(r.k.every((k) => k === 0) && r.tv.slice(...(r.n >= 2 ? [0, 2] : [1, 2])).every((t) => t.mode === 'none' && t.vis === 0), 'brak miejsca: tryb „none”, ukryty, mnożnik 0', JSON.stringify(r));
  ok(r.F.every((f, i) => Math.abs(f) < 0.15 * f0[i]) && f0.every((f) => f > 1e4), 'siła holowników zanika (' + f0 + ' → ' + r.F.map(Math.abs) + ')');
  const ui3 = await page.evaluate(() => ({ row: document.querySelector('#tgStern').dataset.mode, dis: document.querySelector('#aSternL').disabled, aria: document.querySelector('#aSternL').getAttribute('aria-label') }));
  ok(ui3.row === 'none' && ui3.dis === false && /po żadnej burcie/.test(ui3.aria), 'interfejs: tryb „brak miejsca”, przyciski nie są zablokowane (można zmienić stronę)', JSON.stringify(ui3));

  // ---- cofanie czasu przywraca stan holowników
  await load(page, 'pctc'); await setTug(page, 0.5); await run(page, 6);
  const before = await tvs(page);
  await run(page, 20); await page.evaluate(() => window.__kap.rewind(20));
  r = await tvs(page);
  ok(Math.abs(r.t - before.t) < 1.5 && gi.every((i) => r.tv[i].mode === before.tv[i].mode && Math.abs(r.tv[i].pf - before.tv[i].pf) < 0.02), 'cofnięcie czasu przywraca stan holowników (' + before.t + ' → ' + r.t + ')', JSON.stringify([before.tv, r.tv]));

  // ---- zapis do powtórki i widok 3D
  await load(page, 'pctc'); await setTug(page, 0.5); await run(page, 8);
  await page.evaluate(() => { const K = window.__kap, A = K.app; K.setTug('bow', 0); K.setTug('stern', 0); for (let i = 0; i < 40; i++) K.advance(0.1); K.rpFinish('Test holowników'); });
  const rec = await page.evaluate(() => { const K = window.__kap, R = K.RP, rec = K.app.rec, out = {}; const a = R.poseAt(rec, 6, out), b = R.poseAt(rec, 0.1, {}); return { n: rec.n, ready: K.rpReady(), ln: a.tg.map((q) => +q.ln.toFixed(2)), vis: a.tg.map((q) => +q.vis.toFixed(2)), lat: a.tg.map((q) => Math.round(q.lat)), hd: a.tg.map((q) => +q.hd.toFixed(2)), ghostLn: b.tg.map((q) => q.ln), tb: +a.tb.toFixed(2) }; });
  ok(rec.ready && rec.tb === 0.5, 'powtórka gotowa, nastawa zapisana', JSON.stringify(rec));
  ok(rec.ln.slice(r.n >= 2 ? 0 : 1).every((v) => v > 0.9) && rec.vis.slice(r.n >= 2 ? 0 : 1).every((v) => v > 0.9), 'zapis: w 6. s ciągnący holownik widoczny i z liną', JSON.stringify(rec));
  ok(rec.lat.slice(r.n >= 2 ? 0 : 1).every((v) => v > 30) && rec.hd.slice(r.n >= 2 ? 0 : 1).every((v) => Math.abs(v - Math.PI / 2) < 0.1), 'zapis: holownik po prawej burcie, dziobem od statku', JSON.stringify(rec));
  ok(rec.ghostLn.every((v) => v === 0), 'zapis: na początku (nastawa 0) nie ma liny');
  await page.evaluate(() => window.__kap.openReplay());
  await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 30000 });
  await page.evaluate(() => { const K = window.__kap; K.RPL.playing = false; K.RPL.t = 6; K.RPL.dirty = true; });
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => !!window.__kap.RPL.ctl && window.__kap.RPL.open), 'powtórka 3D otwarta (ciągnący holownik z liną)');
  await page.screenshot({ path: OUT + '/tug-5-powtorka-ciagnie.png' });
  await page.evaluate(() => { const K = window.__kap; K.RPL.t = 0.5; K.RPL.dirty = true; });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/tug-6-powtorka-start.png' });
  ok(errs(logs).length === 0, 'komputer: brak błędów w konsoli', errs(logs).join(' | '));
  await browser.close();
}

console.log(bad ? '\n' + bad + ' z ' + n + ' sprawdzeń NIE przeszło' : '\nWszystko zaliczone (' + n + ' sprawdzeń)');
process.exit(bad ? 1 : 0);
