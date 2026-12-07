// Powtórka manewru w 3D (2026-12-07): node replay-ui.mjs (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`).
// Wymaga lokalnych kopii bibliotek, bo sandbox nie sięga jsDelivr: `npm i phaser@4.2.1 three@0.187.0` w tests-e2e (albo PHASER_JS=… i THREE_DIR=…/build).
// Sprawdza: zapis trasy w trakcie manewru (próbki co 0,1 s, ścinanie po cofnięciu czasu), przycisk tylko po udanym manewrze, otwarcie i zamknięcie
// (też ponowne), zamrożenie symulacji, sterowanie kamerą (mysz, kółko, dwa palce, klawisze, przyciski), trzy wyglądy, tempo i oś czasu,
// ciemny motyw, układ na komputerze i telefonie (360×654, 704×285), brak błędów w konsoli. Zrzuty do katalogu z `OUT=…`.
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } };
const VIEWS = [['komputer', 1440, 900], ['telefon-pion', 360, 654], ['telefon-poziom', 704, 285]];
const NOISE = /GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i;

// Statek ustawiony przy nabrzeżu rtm i dosunięty bokiem (jak w rp-dock): szybka, powtarzalna „udana” próba dokowania.
const SETUP = ([PORT, SHIP, LD]) => {
  const K = window.__kap, A = K.app;
  K.Career.cheat = true; K.NPC.density = 0;
  A.shipKey = SHIP; A.loading = LD; document.querySelector('#selShip').value = SHIP; document.querySelector('#selLoad').value = LD;
  const P = K.PORTS.find((p) => p.id === PORT), si = P.scen.findIndex((s) => s.id === 'entry');
  K.startPort(PORT, si); A.shipKey = SHIP; A.loading = LD; K.loadScenario();
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + 45;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
  A.s.psi = Math.atan2(-b.w[0], b.w[1]); A.s.u = 0; A.s.v = -0.2; A.s.r = 0; A.s.nu = 0.2; K.setTel(5);
  K.setTug('bow', -0.25); K.setTug('stern', -0.25);
  A.paused = false; A.timeScale = 1; A.windSpd = 0;
};
const STEP = (secs) => {
  const K = window.__kap, A = K.app, t1 = A.s.t + secs;
  while (A.s.t < t1 && !A.contact && !A.missionDone) { if (A.s.t > 12 && A.s.t < 12.2) { K.setTug('bow', 0); K.setTug('stern', 0); } A.windSpd = 0; if (A.s.t < 400) { A.s.v = -0.17; A.s.u = Math.min(A.s.u, 0); A.s.r = 0; } K.advance(0.1); }
};
const DOCK = () => {
  const K = window.__kap, A = K.app;
  for (let i = 0; i < 9000 && !A.contact && !A.missionDone; i++) { if (A.s.t > 12 && A.s.t < 12.2) { K.setTug('bow', 0); K.setTug('stern', 0); } A.windSpd = 0; if (A.s.t < 400) { A.s.v = -0.17; A.s.u = Math.min(A.s.u, 0); A.s.r = 0; } K.advance(0.1); }
  return { contact: A.contact && (A.contact.kind + ' ok=' + A.contact.ok), t: A.s.t, n: A.rec.n, done: A.rec.done, ready: K.rpReady(), mission: A.missionDone };
};

const boxes = (page, ids) => page.evaluate((ids) => Object.fromEntries(ids.map((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [id, { l: r.left, t: r.top, r: r.right, b: r.bottom, vis: e.offsetParent !== null || getComputedStyle(e).position === 'fixed' }]; })), ids);
const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const errs = (logs) => logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !NOISE.test(l));

for (const scheme of ['light', 'dark']) for (const [name, w, h] of VIEWS) {
  if (scheme === 'dark' && name === 'telefon-poziom') continue;
  const tag = name + '-' + scheme, phone = w < 800;
  if (process.env.ONLY && !tag.includes(process.env.ONLY)) continue;   // np. ONLY=telefon-pion: tylko jeden układ
  const { browser, page, logs } = await open({ w, h, scheme, world: true, ship: 'feeder', load: 'laden', ctxOptions: phone ? { hasTouch: true, isMobile: true } : {} });
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);

  // ---- zapis trasy w trakcie manewru
  await page.evaluate(STEP, 30);
  let r = await page.evaluate(() => { const K = window.__kap, A = K.app, R = A.rec; return { has: !!R, n: R && R.n, done: R && R.done, ready: K.rpReady(), t: A.s.t, btn: !!document.querySelector('#bnReplay') }; });
  ok(r.has && !r.done && !r.ready && !r.btn, tag + ': w trakcie manewru jest zapis, ale nie ma jeszcze przycisku powtórki ' + JSON.stringify(r));
  ok(Math.abs(r.n - (r.t / 0.1 + 1)) <= 3, tag + ': próbka co 0,1 s czasu symulacji (' + r.n + ' próbek po ' + r.t.toFixed(1) + ' s)');
  // cofnięcie czasu ścina zapis do chwili cofnięcia i dalszy bieg dopisuje próbki bez dziur
  const rw = await page.evaluate(() => {
    const K = window.__kap, A = K.app, R = K.RP; const before = A.rec.n; K.rewind(10);
    const t = A.s.t, nAfter = A.rec.n, end = R.recEnd(A.rec);
    K.advance(0.1); K.advance(0.1); K.advance(0.1);
    return { before, nAfter, t, end, nLater: A.rec.n, endLater: R.recEnd(A.rec), tAfter: A.s.t };
  });
  ok(rw.nAfter < rw.before && rw.end <= rw.t + 0.11, tag + ': cofnięcie czasu ścina zapis (' + rw.before + ' → ' + rw.nAfter + ', koniec ' + rw.end.toFixed(1) + ' przy t=' + rw.t.toFixed(1) + ')');
  ok(Math.abs(rw.endLater - rw.tAfter) < 0.11, tag + ': po cofnięciu zapis rośnie dalej razem z czasem symulacji (' + rw.endLater.toFixed(2) + ' vs ' + rw.tAfter.toFixed(2) + ')');

  // ---- udany manewr: zapis zamknięty, przycisk na karcie wyniku
  r = await page.evaluate(DOCK);
  console.log(tag, JSON.stringify(r));
  ok(/ok=true/.test(r.contact || '') && r.done && r.ready, tag + ': udane dobicie zamyka zapis i odblokowuje powtórkę ' + JSON.stringify(r));
  await page.waitForSelector('#bnReplay', { state: 'visible', timeout: 5000 }).catch(() => {});
  const sum = await page.evaluate(() => { const K = window.__kap, R = K.app.rec; return { dur: K.RP.recDur(R), title: R.meta.title, sum: K.RP.recSummary(R), btn: !!document.querySelector('#bnReplay') }; });
  ok(sum.btn, tag + ': przycisk „Powtórka 3D” na karcie wyniku');
  ok(sum.dur > 100 && sum.dur < 400, tag + ': czas zapisu zgodny z manewrem (' + sum.dur.toFixed(0) + ' s)');
  await page.screenshot({ path: OUT + '/rpl-' + tag + '-0wynik.png' });

  // ---- otwarcie: ładowanie Three.js, scena, zamrożenie symulacji
  const errBefore = errs(logs).length;
  await page.click('#bnReplay');
  await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 40000 });
  await page.waitForTimeout(600);
  const o = await page.evaluate(() => {
    const K = window.__kap, A = K.app, L = K.RPL, c = L.ctl, t0 = A.s.t; K.advance(0.5);
    const rp = document.getElementById('rp'), cv = document.getElementById('rpCv');
    return { open: L.open, flag: A.replayOpen, vis: !rp.hidden, tris: c.stats.tris, frozen: A.s.t === t0, cv: [cv.clientWidth, cv.clientHeight], gl: !!cv.getContext && c.renderer.getContext() != null, msg: document.getElementById('rpMsg').hidden, title: document.getElementById('rpTitle').textContent, sub: document.getElementById('rpSub').textContent };
  });
  ok(o.open && o.flag && o.vis, tag + ': powtórka otwarta ' + JSON.stringify(o));
  ok(o.tris > 5000, tag + ': scena ma zawartość (' + o.tris + ' trójkątów)');
  ok(o.frozen, tag + ': symulacja stoi, gdy powtórka jest otwarta');
  ok(o.msg && /Powtórka/.test(o.title) && /Rotterdam/.test(o.sub), tag + ': tytuł i opis: ' + o.title + ' | ' + o.sub);
  ok(o.cv[0] === w && o.cv[1] === h, tag + ': canvas na cały ekran ' + o.cv.join('×'));

  // ---- układ: kafelki mieszczą się w ekranie i nie nachodzą na siebie
  const ids = ['rpTop', 'rpRead', 'rpCam', 'rpBar'], bx = await boxes(page, ids);
  for (const id of ids) { const b = bx[id]; if (id === 'rpRead' && h <= 520) continue; ok(b.l >= -0.5 && b.t >= -0.5 && b.r <= w + 0.5 && b.b <= h + 0.5, tag + ': ' + id + ' mieści się w ekranie ' + JSON.stringify(b)); }
  for (const [a, b] of [['rpTop', 'rpCam'], ['rpTop', 'rpRead'], ['rpCam', 'rpBar'], ['rpRead', 'rpBar'], ['rpRead', 'rpCam'], ['rpTop', 'rpBar']]) {
    if ((a === 'rpRead' || b === 'rpRead') && h <= 520) continue;
    ok(!hit(bx[a], bx[b]), tag + ': ' + a + ' nie nachodzi na ' + b + ' ' + JSON.stringify([bx[a], bx[b]]));
  }
  // przyciski w kafelku kamery nie wychodzą poza niego
  const camBtn = await page.evaluate(() => { const c = document.getElementById('rpCam').getBoundingClientRect(); return [...document.querySelectorAll('#rpCam .btn')].map((b) => { const r = b.getBoundingClientRect(); return r.left >= c.left - 0.5 && r.right <= c.right + 0.5 && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && r.width > 20 && r.height > 20; }); });
  ok(camBtn.length === 7 && camBtn.every(Boolean), tag + ': siedem przycisków kamery mieści się w kafelku ' + camBtn.join(','));
  const small = await page.evaluate(() => [...document.querySelectorAll('#rp button, #rp input[type=range]')].filter((b) => b.offsetParent !== null).map((b) => { const r = b.getBoundingClientRect(); return [b.id || b.dataset.look || b.dataset.k, Math.round(r.width), Math.round(r.height)]; }).filter(([, bw, bh]) => bw < 30 || bh < 22));
  ok(small.length === 0, tag + ': przyciski mają sensowny rozmiar do dotyku ' + JSON.stringify(small));

  // ---- statek stoi w polu widzenia po wyśrodkowaniu, w każdym ustawieniu kamery
  const centered = async (label) => {
    const q = await page.evaluate(() => { const L = window.__kap.RPL, c = L.ctl, p = window.__kap.RP.poseAt(L.rec, L.t, {}); const s = c.screenOf(p.x, p.y, 0); const cv = document.getElementById('rpCv'); return { s, W: cv.clientWidth, H: cv.clientHeight }; });
    ok(q.s.z > 0 && q.s.z < 1 && q.s.x > q.W * 0.2 && q.s.x < q.W * 0.8 && q.s.y > q.H * 0.2 && q.s.y < q.H * 0.8, tag + ': statek w środku kadru (' + label + ') ' + Math.round(q.s.x) + ',' + Math.round(q.s.y) + ' z ' + q.W + '×' + q.H);
  };
  await page.evaluate(() => { const L = window.__kap.RPL; L.playing = false; L.t = 40; L.dirty = true; });
  await page.waitForTimeout(250);
  await centered('start');
  await page.screenshot({ path: OUT + '/rpl-' + tag + '-1ukos.png' });

  // ---- kamera: mysz (obrót), kółko (zoom), przesunięcie z Shift, podwójne kliknięcie
  const cvBox = await page.evaluate(() => { const r = document.getElementById('rpCv').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.55 }; });
  const camState = () => page.evaluate(() => { const c = window.__kap.RPL.ctl.cam; return { yaw: c.yaw, pitch: c.pitch, dist: c.dist, tx: c.tx, tz: c.tz, chase: c.chase }; });
  let c0 = await camState();
  await page.mouse.move(cvBox.x, cvBox.y); await page.mouse.down(); await page.mouse.move(cvBox.x + 80, cvBox.y - 30, { steps: 5 }); await page.mouse.up();
  let c1 = await camState();
  ok(Math.abs(c1.yaw - c0.yaw) > 0.2 && c1.pitch !== c0.pitch, tag + ': przeciągnięcie obraca kamerę (yaw ' + c0.yaw.toFixed(2) + ' → ' + c1.yaw.toFixed(2) + ', pitch ' + c0.pitch.toFixed(2) + ' → ' + c1.pitch.toFixed(2) + ')');
  await page.mouse.move(cvBox.x, cvBox.y); await page.mouse.wheel(0, -300);
  await page.waitForTimeout(100);
  let c2 = await camState();
  ok(c2.dist < c1.dist * 0.85, tag + ': kółko przybliża (' + c1.dist.toFixed(0) + ' → ' + c2.dist.toFixed(0) + ' m)');
  await page.mouse.wheel(0, 1500); await page.waitForTimeout(100);
  const c3 = await camState();
  ok(c3.dist > c2.dist * 1.5, tag + ': kółko oddala (' + c2.dist.toFixed(0) + ' → ' + c3.dist.toFixed(0) + ' m)');
  await page.keyboard.down('Shift'); await page.mouse.move(cvBox.x, cvBox.y); await page.mouse.down(); await page.mouse.move(cvBox.x + 60, cvBox.y + 40, { steps: 4 }); await page.mouse.up(); await page.keyboard.up('Shift');
  const c4 = await camState();
  ok(Math.hypot(c4.tx - c3.tx, c4.tz - c3.tz) > 1, tag + ': Shift + przeciągnięcie przesuwa kamerę (' + Math.hypot(c4.tx - c3.tx, c4.tz - c3.tz).toFixed(1) + ' m)');
  await page.click('#rpCenter');
  const c5 = await camState();
  ok(c5.tx === 0 && c5.tz === 0, tag + ': przycisk środka zeruje przesunięcie');
  // dotyk: dwa palce (szczypanie i przesuwanie), jeden palec (obrót) — zdarzenia wskaźnika wysyłane na canvas
  const touch = (type, id, x, y) => page.evaluate(([type, id, x, y]) => { document.getElementById('rpCv').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true })); }, [type, id, x, y]);
  const cx = w * 0.45, cy = h * 0.5;
  const d0 = (await camState()).dist;
  await touch('pointerdown', 11, cx - 40, cy); await touch('pointerdown', 12, cx + 40, cy);
  for (let i = 1; i <= 5; i++) { await touch('pointermove', 11, cx - 40 - i * 12, cy); await touch('pointermove', 12, cx + 40 + i * 12, cy); }
  await touch('pointerup', 11, cx - 100, cy); await touch('pointerup', 12, cx + 100, cy);
  const d1 = (await camState()).dist;
  ok(d1 < d0 * 0.8, tag + ': szczypanie dwoma palcami przybliża (' + d0.toFixed(0) + ' → ' + d1.toFixed(0) + ' m)');
  const y0 = (await camState()).yaw;
  await touch('pointerdown', 21, cx, cy);
  for (let i = 1; i <= 6; i++) await touch('pointermove', 21, cx + i * 12, cy);
  await touch('pointerup', 21, cx + 72, cy);
  const y1 = (await camState()).yaw;
  ok(Math.abs(y1 - y0) > 0.2, tag + ': jeden palec obraca kamerę (' + y0.toFixed(2) + ' → ' + y1.toFixed(2) + ')');
  const stuck = await page.evaluate(() => window.__kap.RPL.pts.size);
  ok(stuck === 0, tag + ': po puszczeniu palców nie zostają aktywne wskaźniki (' + stuck + ')');
  await page.screenshot({ path: OUT + '/rpl-' + tag + '-2kamera.png' });

  // ---- ustawienia kamery: przyciski i klawisze, tryb za statkiem
  await page.click('#rpTop2'); let cs = await camState();
  ok(cs.pitch > 1.4, tag + ': widok z góry (' + cs.pitch.toFixed(2) + ' rad)');
  await centered('z góry'); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/rpl-' + tag + '-3gora.png' });
  await page.click('#rpLow'); cs = await camState();
  ok(cs.pitch < 0.3, tag + ': niska kamera (' + cs.pitch.toFixed(2) + ' rad)');
  await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/rpl-' + tag + '-4nisko.png' });
  await page.click('#rpObl'); cs = await camState();
  ok(Math.abs(cs.pitch - 38 * Math.PI / 180) < 0.01, tag + ': widok ukośny');
  await page.keyboard.press('1'); cs = await camState(); ok(cs.pitch > 1.4, tag + ': klawisz 1 to widok z góry');
  await page.keyboard.press('2');
  await page.keyboard.press('ArrowLeft'); const ka = await camState(); ok(Math.abs(ka.yaw - cs.yaw) > 0.05, tag + ': strzałka obraca');
  await page.keyboard.press('+'); const kz = await camState(); ok(kz.dist < ka.dist, tag + ': plus przybliża');
  await page.keyboard.press('-'); const kz2 = await camState(); ok(kz2.dist > kz.dist, tag + ': minus oddala');
  await page.click('#rpZin'); const zi = await camState(); ok(zi.dist < kz2.dist, tag + ': przycisk + przybliża');
  await page.click('#rpZout'); const zo = await camState(); ok(zo.dist > zi.dist, tag + ': przycisk − oddala');
  // tryb za statkiem: kamera obraca się razem ze statkiem; widok od burty przy zmianie kursu
  await page.click('#rpChase');
  ok(await page.evaluate(() => document.getElementById('rpChase').getAttribute('aria-pressed') === 'true' && window.__kap.RPL.ctl.cam.chase), tag + ': tryb „za statkiem” włączony');
  const eye = () => page.evaluate(() => { const L = window.__kap.RPL; L.ctl.setTime(L.t); return L.ctl.cam.eyeYaw; });
  await page.evaluate(() => { const L = window.__kap.RPL; L.t = 30; L.dirty = true; }); await page.waitForTimeout(200); const e1 = await eye();
  await page.evaluate(() => { const L = window.__kap.RPL; L.t = 200; L.dirty = true; }); await page.waitForTimeout(200); const e2 = await eye();
  const psi = await page.evaluate(() => { const R = window.__kap.RP, L = window.__kap.RPL; return [R.poseAt(L.rec, 30, {}).psi, R.poseAt(L.rec, 200, {}).psi]; });
  ok(Math.abs(Math.abs(e2 - e1) - Math.abs(psi[1] - psi[0])) < 0.05 || Math.abs(psi[1] - psi[0]) < 0.02, tag + ': w trybie za statkiem kamera śledzi kurs (Δ kamery ' + (e2 - e1).toFixed(2) + ', Δ kursu ' + (psi[1] - psi[0]).toFixed(2) + ')');
  await page.click('#rpChase');
  ok(await page.evaluate(() => !window.__kap.RPL.ctl.cam.chase), tag + ': tryb „za statkiem” wyłączony');

  // ---- oś czasu, tempo, odtwarzanie
  await page.evaluate(() => { const L = window.__kap.RPL; L.playing = false; L.t = 0; L.dirty = true; window.__kap.RPL.ctl.setTime(0); });
  await page.click('#rpSpeed [data-k="30"]');
  ok(await page.evaluate(() => window.__kap.RPL.speed === 30 && localStorage.getItem('kap.rpSpeed') === '30'), tag + ': tempo ×30 zapamiętane');
  await page.evaluate(() => document.getElementById('rpCv').focus());   // spacja na przycisku działa jak kliknięcie przycisku (dostępność), na canvasie to odtwarzanie
  await page.keyboard.press(' ');
  const pl1 = await page.evaluate(() => ({ t: window.__kap.RPL.t, p: window.__kap.RPL.playing }));
  await page.waitForTimeout(900);
  const pl2 = await page.evaluate(() => ({ t: window.__kap.RPL.t, p: window.__kap.RPL.playing }));
  ok(pl2.p && pl2.t > pl1.t + 5, tag + ': spacja uruchamia odtwarzanie, czas rośnie (' + pl1.t.toFixed(1) + ' → ' + pl2.t.toFixed(1) + ' s)');
  await page.keyboard.press(' ');
  const pl3 = await page.evaluate(() => window.__kap.RPL.playing);
  ok(!pl3, tag + ': spacja zatrzymuje');
  await page.evaluate(() => { const s = document.getElementById('rpSeek'); s.value = '500'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  const sk = await page.evaluate(() => { const L = window.__kap.RPL, R = window.__kap.RP; return (L.t - R.recStart(L.rec)) / R.recDur(L.rec); });
  ok(Math.abs(sk - 0.5) < 0.01, tag + ': suwak ustawia czas w połowie manewru (' + sk.toFixed(3) + ')');
  await page.waitForTimeout(200); await centered('połowa');
  await page.screenshot({ path: OUT + '/rpl-' + tag + '-5polowa.png' });
  await page.evaluate(() => { const L = window.__kap.RPL; L.playing = true; L.last = performance.now(); });
  await page.waitForFunction(() => !window.__kap.RPL.playing, null, { timeout: 15000 });
  const endT = await page.evaluate(() => { const L = window.__kap.RPL, R = window.__kap.RP; return { t: L.t, end: R.recEnd(L.rec), lbl: document.getElementById('rpPlay').getAttribute('aria-label'), time: document.getElementById('rpTime').textContent }; });
  ok(Math.abs(endT.t - endT.end) < 1e-6 && /od początku/i.test(endT.lbl), tag + ': na końcu odtwarzanie staje i przycisk proponuje powtórkę od początku (' + endT.lbl + ', ' + endT.time + ')');
  await page.keyboard.press(' ');
  const rs = await page.evaluate(() => ({ t: window.__kap.RPL.t, p: window.__kap.RPL.playing, s: window.__kap.RP.recStart(window.__kap.RPL.rec) }));
  ok(rs.p && rs.t < rs.s + 3, tag + ': spacja po końcu zaczyna od początku');
  await page.click('#rpPlay'); await page.click('#rpRestart');
  ok(await page.evaluate(() => Math.abs(window.__kap.RPL.t - window.__kap.RP.recStart(window.__kap.RPL.rec)) < 1e-6), tag + ': „od początku” przewija na start');

  // ---- wyglądy
  for (const look of ['real', 'tech', 'maket']) {
    await page.click(`#rpLooks [data-look="${look}"]`);
    await page.waitForFunction((look) => window.__kap.RPL.ctl.look === look && document.getElementById('rpMsg').hidden, look, { timeout: 15000 });
    await page.evaluate(() => { const L = window.__kap.RPL; L.t = 150; L.dirty = true; }); await page.waitForTimeout(500);
    const lk = await page.evaluate(() => ({ look: window.__kap.RPL.ctl.look, ls: localStorage.getItem('kap.rpLook'), tris: window.__kap.RPL.ctl.stats.tris, pr: document.querySelector('#rpLooks [aria-pressed="true"]').dataset.look }));
    ok(lk.look === look && lk.ls === look && lk.pr === look && lk.tris > 5000, tag + ': wygląd ' + look + ' ' + JSON.stringify(lk));
    if (name !== 'telefon-poziom' || look !== 'tech') await page.screenshot({ path: OUT + '/rpl-' + tag + '-6' + look + '.png' });
  }

  // ---- zamknięcie (Esc) i ponowne otwarcie
  await page.keyboard.press('Escape');
  const cl = await page.evaluate(() => ({ open: window.__kap.RPL.open, flag: window.__kap.app.replayOpen, hid: document.getElementById('rp').hidden, ctl: !!window.__kap.RPL.ctl }));
  ok(!cl.open && !cl.flag && cl.hid && !cl.ctl, tag + ': Esc zamyka powtórkę i zwalnia scenę ' + JSON.stringify(cl));
  ok(await page.evaluate(() => !window.__kap.app.replayOpen && document.getElementById('bnReplay') !== null), tag + ': po zamknięciu gra znów żyje, a przycisk powtórki został na karcie');
  await page.click('#bnReplay');
  await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 40000 });
  await page.waitForTimeout(500);
  const again = await page.evaluate(() => ({ open: window.__kap.RPL.open, tris: window.__kap.RPL.ctl.stats.tris, look: window.__kap.RPL.ctl.look, t: window.__kap.RPL.t, playing: window.__kap.RPL.playing }));
  ok(again.open && again.tris > 5000 && again.look === 'maket' && again.playing, tag + ': ponowne otwarcie działa ' + JSON.stringify(again));
  await page.click('#rpClose');
  ok(await page.evaluate(() => !window.__kap.RPL.open && !window.__kap.app.replayOpen), tag + ': przycisk × zamyka');

  const e = errs(logs).slice(errBefore);
  ok(e.length === 0, tag + ': brak błędów w konsoli: ' + e.slice(0, 3).join(' | '));
  await browser.close();
}

// ---- nieudany manewr nie daje powtórki; „Od nowa” zaczyna nowy zapis; brak WebGL / biblioteki daje komunikat, nie błąd
{
  const tag = 'brak-powtorki';
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true, ship: 'feeder', load: 'laden' });
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);
  const f = await page.evaluate(() => {   // pełna naprzód w nabrzeże: twarde uderzenie kończy próbę
    const K = window.__kap, A = K.app, b = K.port.berths[A.mission.berth];
    A.s.v = 0; A.s.u = 0; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + Math.PI / 2; A.s.x = b.mid[0] + b.w[0] * 150; A.s.y = b.mid[1] + b.w[1] * 150;
    K.setTug('bow', 0); K.setTug('stern', 0); K.setTel(9);
    const rec = A.rec; let i = 0;
    for (; i < 6000 && !A.contact && !A.missionDone; i++) { A.s.nu = 1; K.advance(0.1); }
    return { contact: A.contact && A.contact.kind + ' ok=' + A.contact.ok, ready: K.rpReady(), done: rec.done, t: A.s.t, btn: !!document.querySelector('#bnReplay') };
  });
  console.log(tag, JSON.stringify(f));
  ok(f.contact && !/ok=true/.test(f.contact) && !f.ready && !f.btn, tag + ': nieudane dobicie nie daje przycisku powtórki ' + JSON.stringify(f));
  const fresh = await page.evaluate(() => { const K = window.__kap, old = K.app.rec; K.loadScenario(); return { same: K.app.rec === old, n: K.app.rec.n, done: K.app.rec.done }; });
  ok(!fresh.same && fresh.n === 1 && !fresh.done, tag + ': „Od nowa” zaczyna nowy zapis ' + JSON.stringify(fresh));
  // biblioteka 3D niedostępna: przyjazny komunikat i działające zamknięcie
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);
  await page.evaluate(DOCK);
  await page.unroute('**/*'); await page.route('**/*', (rt) => (rt.request().url().startsWith('file://') ? rt.continue() : rt.abort()));
  await page.evaluate(() => { window.__kap.RPL.loading = null; window.__kap.RPL.three = null; });
  await page.click('#bnReplay').catch(() => {});
  await page.waitForFunction(() => !document.getElementById('rpMsg').hidden && /Nie udało się/.test(document.getElementById('rpMsg').textContent), null, { timeout: 15000 }).catch(() => {});
  const m = await page.evaluate(() => ({ open: window.__kap.RPL.open, msg: document.getElementById('rpMsg').textContent, tone: document.getElementById('rpMsg').dataset.tone }));
  ok(m.open && /Nie udało się wczytać biblioteki 3D/.test(m.msg) && m.tone === 'bad', tag + ': bez biblioteki 3D jest komunikat ' + JSON.stringify(m));
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => !window.__kap.RPL.open && !window.__kap.app.replayOpen), tag + ': po błędzie ładowania powtórkę da się zamknąć, a gra działa dalej');
  await browser.close();
}

console.log(bad ? `\n${bad} z ${n} sprawdzeń NIE przeszło` : `\nOK: ${n} sprawdzeń`);
process.exit(bad ? 1 : 0);
