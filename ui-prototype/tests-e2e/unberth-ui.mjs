// Odbijanie od nabrzeża przy wietrze dociskającym: odbijacze (miękki kontakt), szpring dziobowy i rufowy, karta „Odbijanie”.
// Sprawdza model (kuter 25 m, port ćwiczebny, wiatr 8 m/s z południa dociska do kei), technikę z rzeczywistości (szpring dziobowy, rufa na 30°, wstecz, naprzód),
// liny, które nie pękają (założenie gry), cofanie czasu z linami, dziennik próby i układ karty na telefonie.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node unberth-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const text = (page, sel) => page.evaluate((sel) => (document.querySelector(sel) || {}).textContent || '', sel);
const click = async (page, sel) => { const r = await rect(page, sel); await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2); };

// Wyjście z portu: kuter burtą lewą przy kei (2,5 m), wiatr z południa; w opcjach siła wiatru
const exitScenario = (page, wind) => page.evaluate((wind) => {
  const K = window.__kap, A = K.app;
  A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter';
  K.setPort('cw'); A.scen = 3; K.loadScenario(); A.paused = false; A.timeScale = 1; A.windSpd = wind;
}, wind);
const run = (page, secs, stop) => page.evaluate(([secs, stop]) => {
  const K = window.__kap, A = K.app, f = stop ? new Function('K', 'A', 'q', 'return ' + stop) : null;
  for (let i = 0; i < secs * 10 && !A.contact; i++) { K.advance(0.1); if (f && f(K, A, K.quayState(A.s, A.ship))) break; }
  const q = K.quayState(A.s, A.ship);
  return { t: +A.s.t.toFixed(1), contact: A.contact ? A.contact.kind + ' ' + A.contact.vin.toFixed(2) : null, gap: q ? +q.gap.toFixed(2) : null, ang: q ? +q.ang.toFixed(1) : null, fender: q ? Math.round(q.fender) : 0, lines: A.lines.length, u: +A.s.u.toFixed(2), v: +A.s.v.toFixed(2) };
}, [secs, stop || null]);

/* ================= pulpit 1440×900 ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden' });
  await exitScenario(page, 8);
  await page.waitForTimeout(600);

  // 1) bez liny: wiatr dociska, odbijacze przyjmują burtę, próba trwa
  let r = await run(page, 60);
  ok(r.contact === null, 'wiatr 8 m/s dociska kuter do kei, a odbijacze nie kończą próby (bez kontaktu twardego)', JSON.stringify(r));
  ok(r.gap !== null && r.gap < 0.15 && r.gap > -0.5, 'burta stoi przy kei (odległość ' + r.gap + ' m)');
  ok(r.fender > 1000 && r.fender < 60000, 'odbijacze przenoszą siłę wiatru (' + r.fender + ' N, rząd kilku kN)');
  ok(Math.abs(r.u) < 0.1 && Math.abs(r.v) < 0.1, 'statek stoi dociśnięty (u ' + r.u + ', v ' + r.v + ' m/s)');
  const card = await rect(page, '#berth'), lb = await rect(page, '#linesBox');
  ok(!!card && !!lb, 'karta „Odbijanie” widoczna przy kei');
  ok(!(await rect(page, '#berthBody')), 'w zadaniu „wyjście” nie ma karty „Dobijanie”');
  ok((await text(page, '#lnHint')).includes('Wiatr dociska'), 'podpowiedź: wiatr dociska → szpring dziobowy', await text(page, '#lnHint'));
  ok((await text(page, '#lnWind')).startsWith('dociska'), 'wiersz „Wiatr na nabrzeże”: dociska', await text(page, '#lnWind'));
  await page.screenshot({ path: 'u_desk_pressed.png' });

  // 2) twardość kontaktu: lekkie dotknięcie jest miękkie, mocne i brzeg bez nabrzeża twarde, dobijanie zawsze twarde
  const h = await page.evaluate(() => {
    const K = window.__kap, A = K.app, hit = (o) => K.contactHard({ kind: 'quay', vin: 0.1, deep: 0.05, ...o });
    const a = { soft: hit({}), fast: hit({ vin: 0.6 }), deep: hit({ deep: 2 }), shore: hit({ kind: 'shore' }), none: K.contactHard(null) };
    A.mission = { type: 'berth', berth: 0 }; a.dock = hit({}); return a;
  });
  ok(h.soft === false && h.fast === true && h.deep === true && h.shore === true && h.none === true && h.dock === true, 'kontakt: nabrzeże lekko miękki; szybko, głęboko, brzeg i dobijanie twarde', JSON.stringify(h));

  // 3) technika: szpring dziobowy (przycisk), maszyna naprzód, ster do kei, rufa na 30°, puść, wstecz, naprzód
  await exitScenario(page, 8);
  await page.waitForTimeout(400);
  await run(page, 10);
  await click(page, '#lnBow'); await page.waitForTimeout(200);
  let st = await page.evaluate(() => ({ n: window.__kap.app.lines.length, kind: (window.__kap.app.lines[0] || {}).kind, pressed: document.querySelector('#lnBow').getAttribute('aria-pressed'), label: document.querySelector('#lnBow').textContent, off: document.querySelector('#lnOff').hidden }));
  ok(st.n === 1 && st.kind === 'bow' && st.pressed === 'true' && st.label.startsWith('Puść') && !st.off, 'przycisk „Szpring dziobowy” podaje linię (zmienia się w „Puść…”, pojawia się „Puść liny”)', JSON.stringify(st));
  ok((await text(page, '#lnHint')).includes('maszynę'), 'podpowiedź po podaniu liny: daj maszynę naprzód', await text(page, '#lnHint'));
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(-35); });
  r = await run(page, 120, 'q && q.ang >= 30');
  ok(r.contact === null && r.ang >= 30 && r.lines === 1, 'na szpringu rufa wychodzi o 30° bez kontaktu twardego (po ' + r.t + ' s, kąt ' + r.ang + '°)', JSON.stringify(r));
  ok((await text(page, '#lnHint')).includes('Rufa odeszła'), 'podpowiedź: rufa odeszła, puść liny i wstecz', await text(page, '#lnHint'));
  await page.screenshot({ path: 'u_desk_spring.png' });
  await click(page, '#lnOff'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.__kap.app.lines.length === 0), '„Puść liny” zdejmuje obie liny');
  await page.evaluate(() => { const K = window.__kap; K.setNu(-0.5); K.setRudder(0); });
  r = await run(page, 60, 'q && q.gap >= 3');
  ok(r.contact === null && r.gap >= 3, 'wstecz do 3 m od kei bez kontaktu twardego (' + r.t + ' s)', JSON.stringify(r));
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(0); });
  r = await run(page, 150, '!q');
  ok(r.contact === null && r.gap === null, 'naprzód i statek odchodzi od nabrzeża na wolną wodę (' + r.t + ' s)', JSON.stringify(r));
  const lg = await page.evaluate(() => window.__kap.app.run.log.filter((e) => e.d === 'lin').map((e) => e.v));
  ok(lg.length >= 2 && lg[0] === 1 && lg.includes(0), 'dziennik próby zapisuje podanie i puszczenie liny: ' + JSON.stringify(lg));

  // 4) szarpnięcie liną (statek z prędkością na linie): liny w grze nie pękają, lina zostaje, statek się zatrzymuje, nic nie wybucha
  await exitScenario(page, 8); await run(page, 5);
  await page.evaluate(() => { const K = window.__kap; K.attachLine('bow'); K.app.s.u = 2.5; });
  r = await run(page, 8);
  const br = await page.evaluate(() => { const A = window.__kap.app, K = window.__kap; const T = A.lines.length ? K.quayState(A.s, A.ship) : null; return { n: A.lines.length, msg: A.lineMsg && A.lineMsg.txt, u: A.s.u, fin: Number.isFinite(A.s.x) && Number.isFinite(A.s.u) && Math.abs(A.s.u) < 10 }; });
  ok(br.n === 1 && !/pękła/.test(br.msg || '') && br.fin, 'lina nie pęka przy szarpnięciu (założenie gry), statek stabilny', JSON.stringify(br));

  // 5) lina za daleko od nabrzeża
  await exitScenario(page, 0);
  const far = await page.evaluate(() => { const K = window.__kap, A = K.app; A.s.y += 0; A.s.x -= 60; const okAtt = K.attachLine('bow'); return { okAtt, n: A.lines.length, msg: A.lineMsg && A.lineMsg.txt }; });
  ok(far.okAtt === false && far.n === 0 && /Za daleko/.test(far.msg || ''), 'liny nie podasz z odległości większej niż zasięg rzutu cumy', JSON.stringify(far));
  // zasięg rzutu cumy zależy od statku: kuter 5 m (z limitów EAU/rzut ukośny), przy wietrze dociskającym bez skrócenia
  await exitScenario(page, 0);
  const rr = await page.evaluate(() => {
    const K = window.__kap, A = K.app, out = { reach: K.limOf(A.ship).reach };
    const at = (gap) => { A.lines = []; const st = K.quayState(A.s, A.ship), d = gap - st.gap; A.s.x += st.q.w[0] * d; A.s.y += st.q.w[1] * d; return K.attachLine('bow'); };
    out.in = at(4.5); out.out = at(5.6);
    return out;
  });
  ok(rr.reach === 5 && rr.in === true && rr.out === false, 'kuter: lina w zasięgu 5 m (4,5 m tak, 5,6 m nie)', JSON.stringify(rr));

  // 6) cofanie czasu przywraca liny
  await exitScenario(page, 8); await run(page, 5);
  await page.evaluate(() => { window.__kap.attachLine('bow'); });
  await run(page, 20);
  await page.evaluate(() => { window.__kap.releaseLine(); });
  await run(page, 6);
  const rw = await page.evaluate(() => { const K = window.__kap, A = K.app; const before = A.lines.length; K.rewind(10); return { before, after: A.lines.length, kind: (A.lines[0] || {}).kind }; });
  ok(rw.before === 0 && rw.after === 1 && rw.kind === 'bow', '„Cofnij 15 s” przywraca linę podaną wcześniej', JSON.stringify(rw));

  // 7) szpring rufowy i zmiana scenariusza zdejmuje liny
  await exitScenario(page, 8); await run(page, 5);
  await click(page, '#lnStern'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.__kap.app.lines.length === 1 && window.__kap.app.lines[0].kind === 'stern'), 'przycisk „Szpring rufowy” podaje linię rufową');
  ok((await text(page, '#lnHint')).includes('Szpring rufowy'), 'podpowiedź przy samym szpringu rufowym', await text(page, '#lnHint'));
  await exitScenario(page, 8);
  ok(await page.evaluate(() => window.__kap.app.lines.length === 0), 'nowe podejście („Od nowa”) zdejmuje liny');

  // 8) wydajność: predykcja przy dociśnięciu do kei
  await run(page, 40);
  const ms = await page.evaluate(() => { const K = window.__kap, t0 = performance.now(); for (let i = 0; i < 5; i++) K.predict(); return (performance.now() - t0) / 5; });
  ok(ms < 400, 'predykcja 90 s przy dociśnięciu do kei: ' + ms.toFixed(0) + ' ms (limit 400 ms)');
  ok(logs.filter((l) => !noise(l)).length === 0, 'pulpit: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon w pionie 390×844, tryb dotykowy ================= */
{
  const { browser, page, logs } = await open({ w: 390, h: 844, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await exitScenario(page, 8);
  await page.waitForTimeout(700);
  await run(page, 40);
  await page.waitForTimeout(500);
  const R = {}; for (const s of ['#berth', '#touch', '#hud', '#lnBow', '#lnStern']) R[s] = await rect(page, s);
  ok(!!R['#berth'] && !!R['#lnBow'], 'telefon: karta „Odbijanie” i przyciski szpringów widoczne');
  ok(R['#berth'].x >= 0 && R['#berth'].r <= 390 && R['#berth'].b <= 844, 'telefon: karta mieści się na ekranie', JSON.stringify(R['#berth']));
  ok(!inter(R['#berth'], R['#touch']), 'telefon: karta nie zasłania przycisków sterowania', JSON.stringify([R['#berth'], R['#touch']]));
  ok(!inter(R['#berth'], R['#hud']), 'telefon: karta nie zasłania przyrządów');
  await click(page, '#lnBow'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => window.__kap.app.lines.length === 1), 'telefon: dotknięcie „Szpring dziobowy” podaje linię');
  await page.screenshot({ path: 'u_phone_spring.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= układ karty „Odbijanie” na telefonie: przy lewej krawędzi, zwarta, nie zasłania statku (2026-12-12: „springi bardziej po lewej i niżej”) ================= */
for (const [name, w, h] of [['pion 360×654', 360, 654], ['poziom 704×285', 704, 285]]) {
  const land = w > h, T = 'telefon ' + name;
  const { browser, page, logs } = await open({ w, h, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await exitScenario(page, 8);
  await page.waitForTimeout(700);
  await run(page, 10);
  await click(page, '#lnBow'); await page.waitForTimeout(150);
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(-35); });
  await run(page, 120, 'q && q.ang >= 30');
  await page.evaluate(() => { const K = window.__kap; K.setNu(0); K.setRudder(0); K.view.fitShip = false; K.view.zoom = K.maxZoomCss() * K.dpr * 0.8; });   // statek z bliska, jak przy odbijaniu; maszyna stop, żeby czekanie na układ nie pchało dziobu na nabrzeże
  await page.waitForTimeout(1500);
  const R = {}; for (const q of ['#berth', '#touch', '#hud', '#lnBow', '#lnStern', '#lnOff', '#minimap', '.mapctl', '.scale']) R[q] = await rect(page, q);
  const sh = await page.evaluate(() => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return { x: ((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, y: ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr, L: K.app.ship.L * v.zoom / dpr }; });
  const b = R['#berth'];
  ok(!!b && b.x < 12 && b.r <= 320, T + ': karta „Odbijanie” przy lewej krawędzi ekranu', JSON.stringify(b));
  ok(b.h <= (land ? 112 : 100), T + ': karta jest zwarta (' + Math.round(b.h) + ' px wysokości, dawniej ok. 150)', JSON.stringify(b));
  ok(R['#lnBow'].y === R['#lnStern'].y, T + ': przyciski szpringów stoją w jednym rzędzie');
  ok(R['#lnOff'] && R['#lnOff'].y === R['#lnBow'].y && R['#lnOff'].x >= R['#lnStern'].r - 1, T + ': „Puść liny” stoi w tym samym rzędzie, po szpringach');
  ok(!inter(b, R['#touch']) && !inter(b, R['#hud']) && !inter(b, R['.mapctl']), T + ': karta nie zasłania sterowania, przyrządów ani przycisków mapy');
  ok(!(sh.x > b.x && sh.x < b.r && sh.y > b.y && sh.y < b.b), T + ': środek statku nie jest pod kartą (' + Math.round(sh.x) + ', ' + Math.round(sh.y) + ')');
  // cały kadłub (dziób, rufa przy kursie na górę ± pół długości) nad kartą albo na prawo od niej
  const half = Math.min(sh.L, 160) / 2;
  ok(land ? sh.x - half * 0.3 > b.r : sh.y + half < b.y + 2, T + ': kadłub statku (' + Math.round(sh.L) + ' px) mieści się poza kartą', JSON.stringify({ sh, b }));
  if (land) {
    ok(await page.evaluate(() => document.documentElement.dataset.tb === 'beside'), T + ': układ „w lewej kolumnie” (data-tb = beside)');
    ok(!R['#minimap'], T + ': minimapa ustępuje karcie w lewej kolumnie');
    ok(b.y >= R['#hud'].b - 1 && b.b <= R['#touch'].y + 1, T + ': karta stoi pod przyrządami i nad blokiem sterowania', JSON.stringify([b, R['#hud'], R['#touch']]));
  }
  // najdłuższa podpowiedź (szpring rufowy) nie wchodzi pod przyrządy
  await click(page, '#lnOff'); await page.waitForTimeout(100); await click(page, '#lnStern'); await page.waitForTimeout(500);
  const r2 = await rect(page, '#berth'), hud2 = await rect(page, '#hud');
  ok(r2.y >= hud2.b - 1, T + ': karta z najdłuższą podpowiedzią (szpring rufowy) nie wchodzi pod przyrządy', JSON.stringify([r2, hud2]));
  // chwilowy komunikat („za daleko”) zastępuje podpowiedź, więc karta nie rośnie i kamera nie skacze
  await click(page, '#lnOff'); await page.waitForTimeout(100);
  await page.evaluate(() => {          // statek odsunięty od kei o ok. 9 m (poza zasięgiem liny kutra, ale w oknie karty): normalna a nie wyjątkowa droga do komunikatu „za daleko”
    const K = window.__kap, A = K.app, w = K.quayState(A.s, A.ship).q.w;
    for (const sg of [1, -1]) { const st = K.cloneState(A.s); st.x -= sg * w[0] * 9; st.y -= sg * w[1] * 9; const q = K.quayState(st, A.ship); if (q && q.gap > 8 && q.gap < 10) { A.s.x = st.x; A.s.y = st.y; break; } }
    K.setNu(0); K.setRudder(0);
  });
  await page.waitForTimeout(500);
  const h0 = (await rect(page, '#berth')).h;
  await page.evaluate(() => { window.__kap.attachLine('bow'); });
  await page.waitForTimeout(400);
  const vis = await page.evaluate(() => ({ msg: !document.querySelector('#lnMsg').hidden, hint: getComputedStyle(document.querySelector('#lnHint')).display }));
  const h1 = (await rect(page, '#berth')).h;
  ok(vis.msg && vis.hint === 'none' && Math.abs(h1 - h0) <= 16, T + ': komunikat „za daleko” zastępuje podpowiedź, a nie dokłada się do niej (wysokość karty ' + Math.round(h0) + ' → ' + Math.round(h1) + ' px, różnica najwyżej wiersz)', JSON.stringify(vis));
  await page.screenshot({ path: 'u_phone_' + w + 'x' + h + '_card.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, T + ': brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
