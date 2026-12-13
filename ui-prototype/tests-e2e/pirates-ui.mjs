// Piraci na rejsie: ostrzeżenie na ekranie rejsu, scena na otwartym morzu (kafelek, łodzie, armatki wodne), przejęcie statku (próba od nowa),
// odparcie ataku (punkty, premia za rejs), liczba łodzi zależna od poziomu, trwałość rzutu ataku po odświeżeniu.
// Uruchom z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node pirates-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const OUT = process.env.SHOTS || '.';
const K = (page, fn, arg) => page.evaluate(fn, arg);
const calm = (page) => K(page, () => window.__kap.Unlocks.skipAll());
// Statek w czasie zdarzenia: telegraf (indeks 4 = Stop, 7 = Pół naprzód, 8 = Cała naprzód), potem symulacja sekundami. Zwraca stan zdarzenia.
const sail = (page, tel, seconds, opt = {}) => K(page, ([tel, seconds, opt]) => {
  const k = window.__kap, A = k.app, P = A.pir; A.tel = tel; k.setTel(tel); A.paused = false; A.timeScale = 1;
  if (opt.u != null) A.s.u = opt.u;
  const t0 = P.t;
  for (let i = 0; i < Math.round(seconds * 10) && !P.done; i++) { if (opt.cannonFrom != null && P.t - t0 >= opt.cannonFrom) k.pirCannon(true); k.advance(0.1); }
  return { t: P.t, done: P.done, out: P.out, sk: P.sk.map((q) => ({ s: q.state, p: +q.p.toFixed(3), maxP: +q.maxP.toFixed(3) })), water: P.water, used: P.used };
}, [tel, seconds, opt]);
const banner = (page) => K(page, () => document.querySelector('#banner').textContent.replace(/\s+/g, ' '));

{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false });
  await page.waitForTimeout(600);
  // gracz na poziomie odblokowania piratów: dwie łodzie, wszystkie rodzaje rejsów otwarte
  const lv = await K(page, () => window.__kap.voyLevels());
  const p0 = await K(page, (lv) => { const k = window.__kap; k.Career.d.prestige = k.M.threshold(lv.pirates) * 1.02; k.Career.save(); k.ensureBoard(); k.refreshLocks(); k.renderCareer(); return k.Career.d.prestige; }, lv);
  await calm(page);
  // ---------- 1. karta rejsu z rejonem ryzyka ----------
  const vid = await K(page, () => {
    const k = window.__kap; let v = null;
    for (let i = 0; i < 120 && !v; i++) { k.rerollVoyages(); v = k.Career.d.voyages.find((x) => x.k === 'pctc' && x.stages.findIndex((s) => s.ev) === x.stages.length - 2); }   // atak na ostatnim odcinku morskim: zaraz po nim dokowanie
    return v && v.id;
  });
  ok(!!vid, 'na poziomie piratów da się wylosować rejs z rejonem ryzyka');
  const card = await K(page, (id) => { const c = document.querySelector('.job.voy[data-vid="' + id + '"]'); return c && { tier: c.querySelector('.jt span').textContent, risk: (c.querySelector('.vrisk') || {}).textContent, ev: !!c.querySelector('.vst li.ev') }; }, vid);
  ok(card && /piratów/.test(card.tier) && /Rejon ryzyka/.test(card.risk) && card.ev, 'karta: rodzaj „z ryzykiem piratów”, rejon ryzyka i oznaczony etap: ' + JSON.stringify(card));

  // ---------- 2. ekran rejsu: alarm ----------
  await K(page, (id) => { const k = window.__kap; k.startVoyage(k.Career.d.voyages.find((v) => v.id === id)); }, vid);
  await page.waitForTimeout(400);
  // skok do odcinka z piratami (etapy przed nim są zwykłymi manewrami: tu sprawdzamy sam atak); atak o 50 % odcinka
  await K(page, () => { const k = window.__kap, V = k.Career.d.voy; V.i = V.v.stages.findIndex((x) => x.ev); V.roll[V.i] = 0.5; k.Career.save(); k.voyContinue(); });
  await page.waitForTimeout(500);
  await K(page, () => window.__kap.sailSkip()); await page.waitForTimeout(400);
  const al = await K(page, () => { const k = window.__kap, S = k.world.sail; return { state: S.state, f: S.f, alarm: !!document.querySelector('#sailBox .sailalarm'), btn: !!document.querySelector('#sailPirates'), skip: !!document.querySelector('#sailSkip'), art: !!document.querySelector('#sailBox .vart svg') }; });
  ok(al.state === 'alarm' && Math.abs(al.f - 0.5) < 1e-6 && al.alarm && al.btn && !al.skip && al.art, 'statek staje w miejscu ataku (50 % odcinka): alarm, plakat i przycisk „Do stanowisk”', JSON.stringify(al));
  await page.screenshot({ path: OUT + '/p_alarm.png' });

  // ---------- 3. scena na morzu ----------
  await page.click('#sailPirates'); await page.waitForTimeout(700);
  const sc = await K(page, () => {
    const k = window.__kap, A = k.app, P = A.pir, $ = (q) => document.querySelector(q);
    return { port: k.port.id, world: A.worldOpen, n: P.sk.length, job: !!(A.job && A.job.pirates), line: $('#jobLine').textContent, tile: !$('#pirBox').hidden && !$('#berth').hidden, btn: !!$('#pirCannon'), locked: $('#selShip').disabled, speed: A.s.u, minD: Math.min(...P.sk.map((q) => Math.hypot(q.x - A.s.x, q.y - A.s.y))), maxD: Math.max(...P.sk.map((q) => Math.hypot(q.x - A.s.x, q.y - A.s.y))), mission: A.mission.type };
  });
  ok(sc.port === 'sea' && !sc.world && sc.job && /Piraci!/.test(sc.line) && sc.tile && sc.btn && sc.locked, 'scena: otwarte morze, wiersz zdarzenia, kafelek z przyciskiem armatek, statek zablokowany', JSON.stringify(sc));
  ok(sc.n === 2, 'na poziomie odblokowania piratów są 2 łodzie (jest ' + sc.n + ')');
  ok(sc.minD > 700 && sc.maxD < 1250 && sc.speed > 3, 'łodzie startują 0,8–1,1 km od statku, statek płynie (' + sc.minD.toFixed(0) + '–' + sc.maxD.toFixed(0) + ' m, ' + sc.speed.toFixed(1) + ' m/s)');
  ok(await K(page, () => { const A = window.__kap.app; const t = A.s.t; window.__kap.rewind(15); return A.s.t === t && !!A.pir; }), 'w scenie piratów cofanie czasu jest wyłączone');
  const nr = await K(page, () => { const k = window.__kap, A = k.app, P = A.pir, sk0 = P.sk, V = k.Career.d.voy; k.resetScene(); return { same: P.sk === sk0 && A.pir === P, live: V.live, i: V.i, rew: document.querySelector('#btnRewind').disabled, rst: document.querySelector('#btnReset').disabled }; });
  ok(nr.same && nr.live === nr.i && nr.rew && nr.rst, 'atak to próba rejsu bez powtórki: „Od nowa” i „Cofnij” wyłączone, `Od nowa` z kodu nic nie zmienia, próba oznaczona jako trwająca (live)', JSON.stringify(nr));
  await page.screenshot({ path: OUT + '/p_scene.png' });

  // (przejęcie statku kończy rejs: sprawdzane w punkcie 7b, po tym jak ten rejs zostanie ukończony)

  // ---------- 5. armatki wodne zbijają abordaż ----------
  // statek wolny (4 kn), łódź przy burcie: bez armatek postęp rośnie, z armatkami maleje, a po kilku sekundach łódź zawraca
  const gun = await K(page, () => {
    const k = window.__kap, A = k.app, P = A.pir, V = window.__kap.Career;
    A.s.u = 2; A.tel = 5; k.setTel(5); A.paused = false;
    const q = P.sk[0], c = Math.cos(A.s.psi), sn = Math.sin(A.s.psi), bx = -0.3 * A.ship.L, by = A.ship.B / 2 + 8;   // łódź przy prawej burcie, w rufowej ćwiartce (tam, dokąd lecą)
    q.x = A.s.x + bx * c - by * sn; q.y = A.s.y + bx * sn + by * c; q.psi = A.s.psi; q.v = A.s.u; q.side = 1; q.p = 0.5; q.maxP = 0.5;
    P.sk[1].state = 'gone';
    const out = { p0: q.p };
    for (let i = 0; i < 100; i++) k.advance(0.1);
    out.noGun = q.p; out.waterNoGun = P.water;
    k.pirCannon(true);
    for (let i = 0; i < 40; i++) k.advance(0.1);
    out.gun = q.p; out.waterGun = P.water; out.state = q.state; out.used = P.used;
    for (let i = 0; i < 60; i++) k.advance(0.1);
    out.after = q.state; out.pressed = document.querySelector('#pirCannon').getAttribute('aria-pressed');
    k.pirCannon(false);
    return out;
  });
  ok(gun.noGun > gun.p0 && gun.waterNoGun === 150, 'bez armatek postęp abordażu rośnie (' + gun.p0 + ' → ' + gun.noGun.toFixed(2) + '), woda nietknięta');
  ok(gun.gun < gun.noGun && gun.waterGun < 150 && gun.used > 3, 'z armatkami postęp maleje (' + gun.noGun.toFixed(2) + ' → ' + gun.gun.toFixed(2) + '), woda ubywa (' + gun.waterGun.toFixed(0) + ' z 150 s)');
  ok(gun.after === 'flee' || gun.after === 'gone', 'po kilku sekundach strumieni łódź zawraca (' + gun.after + ')');
  ok(gun.pressed === 'true', 'przycisk armatek pokazuje stan wciśnięty podczas strzału');
  await page.screenshot({ path: OUT + '/p_cannon.png' });
  // klawisz G i puszczenie klawisza
  await page.keyboard.down('g'); const kd = await K(page, () => window.__kap.app.pir.cannon); await page.keyboard.up('g'); const ku = await K(page, () => window.__kap.app.pir.cannon);
  ok(kd === true && ku === false, 'klawisz G włącza armatki, puszczenie je wyłącza');

  // ---------- 6. pełna naprzód: atak odparty ----------
  await K(page, () => { const k = window.__kap, sc = k.port.scen[0]; sc.wind = [90, 8]; sc.start.psi = 0; k.loadScenario(); }); await page.waitForTimeout(400);      // przycisk „Od nowa” jest na rejsie wyłączony, więc nowy rozkład łodzi daje kod testu; kurs i wiatr stałe (przy losowych statek bywa tuż przy progu 10 m/s i czystość spada poniżej 0,7)
  const win = await sail(page, 8, 420, { u: 9.5 }); await calm(page);
  ok(win.done && win.out && !win.out.captured, 'pełna naprzód: łodzie nie mają szans, atak odparty (po ' + win.t.toFixed(0) + ' s)', JSON.stringify(win).slice(0, 240));
  await page.waitForTimeout(300);
  const bw = await banner(page);
  ok(/Piraci odparci/.test(bw) && /Czystość/.test(bw) && /Dalej: wracasz na kurs/.test(bw), 'okno odparcia ataku: czystość, punkty, przycisk „Dalej”: ' + bw.slice(0, 220));
  const pw = await K(page, () => { const d = window.__kap.Career.d, V = d.voy, P = V.pir[V.i]; return { p: d.prestige, pts: V.pts, rec: P, n: window.__kap.app.pir.n, mu: window.__kap.Career.mu }; });
  ok(pw.rec && pw.rec.C >= 0.7 && pw.p === p0 && Math.abs(pw.pts - pw.rec.points) < 1e-9 * pw.pts && pw.rec.n === 2, 'punkty z zdarzenia: czystość ' + (pw.rec && pw.rec.C.toFixed(2)) + ', zapisane w rejsie, prestiż stoi do końca rejsu');
  ok(/zostaną doliczone po ukończeniu całego rejsu|wejdą do prestiżu dopiero po ukończeniu całego rejsu/.test(bw) && !/Prestiż [\d,.·\s⁰¹²³⁴⁵⁶⁷⁸⁹]+ →/.test(bw), 'okno odparcia mówi, że punkty wejdą dopiero po całym rejsie');
  const svr = await K(page, async () => { const k = window.__kap, rows = await k.KapServer.leaderboard(), me = rows.find((r) => r.id === k.Career.d.id); return me && me.prestige; });
  ok(!svr, '„serwer” rankingu nie dostał punktów zdarzenia przed końcem rejsu');
  await page.screenshot({ path: OUT + '/p_repelled.png' });

  // ---------- 7. powrót na kurs, koniec rejsu z premią (punkty piratów wchodzą do premii) ----------
  await page.click('#bnNext'); await page.waitForTimeout(600);
  const back = await K(page, () => { const k = window.__kap, S = k.world.sail; return { world: k.app.worldOpen, pir: k.app.pir, port: k.port.id, state: S && S.state, f: S && S.f, at: S && S.at, run: !document.querySelector('#sailSkip').hidden }; });
  ok(back.world && back.pir === null && back.port !== 'sea' && back.state === 'run' && Math.abs(back.f - 0.5) < 0.2 && back.at === 0, 'po „Dalej” statek płynie dalej od miejsca ataku (bez ponownego alarmu)', JSON.stringify(back));
  await K(page, () => window.__kap.sailSkip()); await page.waitForTimeout(400);
  ok(await K(page, () => window.__kap.world.sail.state === 'arrived'), 'dopłynięcie bez drugiego ataku');
  await K(page, () => document.querySelector('#sailGo').click()); await page.waitForTimeout(500);
  const pre = await K(page, () => { const d = window.__kap.Career.d; return { p: d.prestige, pts: d.voy.pts, last: d.last.length }; });
  const docked = await K(page, () => {
    const k = window.__kap, A = k.app, D = Math.PI / 180, b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + 1.2;
    A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + 2 * D; A.s.u = 0; A.s.v = -0.05; A.s.r = 0; A.s.nu = 0; A.tel = 4; k.setTel(4); A.paused = false;
    for (let i = 0; i < 4000 && !A.contact; i++) k.advance(0.1);
    return !!A.contact;
  });
  await calm(page); await page.waitForTimeout(500);
  ok(docked, 'dokowanie w porcie docelowym zaliczone');
  const fin = await K(page, () => { const d = window.__kap.Career.d; return { p: d.prestige, voy: d.voy, last: d.last[0].points, text: document.querySelector('#banner').textContent.replace(/\s+/g, ' ') }; });
  const bonus = fin.p - pre.p - fin.last - pre.pts;       // prestiż sprzed końca rejsu nie zawierał jeszcze punktów etapów ani zdarzenia
  ok(fin.voy === null && /Rejs ukończony/.test(fin.text) && Math.abs(bonus - 0.5 * (pre.pts + fin.last)) < 1e-6 * bonus, 'premia za rejs = 50 % punktów etapów razem z piratami (' + bonus.toExponential(3) + '); punkty zdarzenia i etapów weszły dopiero teraz');
  const svf = await K(page, async () => { const k = window.__kap, rows = await k.KapServer.leaderboard(), me = rows.find((r) => r.id === k.Career.d.id); return { srv: me && me.prestige, loc: k.Career.d.prestige }; });
  ok(svf.srv != null && Math.abs(svf.srv - (svf.loc - p0)) < 1e-6 * svf.srv, '„serwer” rankingu ma po końcu rejsu to samo co gra (etapy + zdarzenie + premia): ' + svf.srv);
  await page.screenshot({ path: OUT + '/p_final.png' });

  // ---------- 7b. przejęcie statku = rejs niezaliczony, bez powtórki ataku ----------
  const vid2 = await K(page, () => {
    const k = window.__kap; let v = null;
    for (let i = 0; i < 200 && !v; i++) { k.rerollVoyages(); v = k.Career.d.voyages.find((x) => x.k === 'pctc' && x.stages.findIndex((s) => s.ev) === x.stages.length - 2); }
    return v && v.id;
  });
  const base2 = await K(page, () => { const d = window.__kap.Career.d; return { p: d.prestige, runs: d.runs, last: d.last.length, vd: d.voyDone, money: d.money }; });
  await K(page, (id) => { const k = window.__kap; k.openWorld('jobs'); k.startVoyage(k.Career.d.voyages.find((v) => v.id === id)); }, vid2);
  await page.waitForTimeout(400); await calm(page);
  await K(page, () => { const k = window.__kap, V = k.Career.d.voy; V.i = V.v.stages.findIndex((x) => x.ev); V.roll[V.i] = 0.5; V.live = null; V.recs.push({ ent: { key: V.v.keys[0], m: 1 }, C: 0.9, points: 1e6, t: 100, run: null }); V.pts += 1e6; k.Career.save(); k.voyContinue(); });
  await page.waitForTimeout(400); await K(page, () => window.__kap.sailSkip()); await page.waitForTimeout(300);
  await page.click('#sailPirates'); await page.waitForTimeout(600);
  ok(await K(page, () => { const V = window.__kap.Career.d.voy; return V.live === V.i && !!window.__kap.app.pir; }), 'drugi atak: próba trwa (live), scena piratów');
  const cap = await sail(page, 4, 400); await calm(page);
  ok(cap.done && !cap.out, 'statek stoi: łodzie wchodzą na pokład, statek przejęty po ' + cap.t.toFixed(0) + ' s', JSON.stringify(cap).slice(0, 200));
  await page.waitForTimeout(300);
  const bc = await banner(page);
  ok(/Rejs niezaliczony/.test(bc) && /Statek przejęty przez piratów/.test(bc) && /Rejs od początku/.test(bc) && !/Od nowa/.test(bc) && !/Cofnij/.test(bc), 'okno przejęcia: rejs niezaliczony, jedyna droga to „Rejs od początku” (bez „Od nowa” i „Cofnij”): ' + bc.slice(0, 200));
  const afterCap = await K(page, () => { const d = window.__kap.Career.d; return { p: d.prestige, runs: d.runs, last: d.last.length, vd: d.voyDone, money: d.money, voy: d.voy, why: d.voyLost && d.voyLost.why, pir: window.__kap.app.pir, job: window.__kap.app.job, again: !!document.querySelector('#bnVoyAgain') }; });
  ok(afterCap.voy === null && afterCap.why === 'pirates' && afterCap.pir === null && afterCap.job === null && afterCap.again, 'rejs zamknięty, powód: piraci', JSON.stringify(afterCap).slice(0, 220));
  ok(afterCap.p === base2.p && afterCap.runs === base2.runs && afterCap.last === base2.last && afterCap.vd === base2.vd && afterCap.money === base2.money, 'przejęcie nie dało punktów (także za wcześniejszy etap), zapłaty ani zaliczonego rejsu', JSON.stringify([base2, afterCap]));
  await page.screenshot({ path: OUT + '/p_captured.png' });
  await page.click('#bnVoyAgain'); await page.waitForTimeout(500); await calm(page);
  const rs = await K(page, () => { const k = window.__kap, A = k.app, V = k.Career.d.voy; return { i: V && V.i, recs: V && V.recs.length, live: V && V.live, pir: A.pir, port: k.port.id, from: V && V.v.from.id, banner: document.querySelector('#banner').hidden, job: A.job && A.job.stage }; });
  ok(rs.i === 0 && rs.recs === 0 && rs.live === 0 && rs.pir === null && rs.port === rs.from && rs.banner && rs.job === 0, '„Rejs od początku”: rejs rusza od etapu 1 w porcie wyjścia, bez piratów i bez dorobku', JSON.stringify(rs));
  await K(page, () => window.__kap.abandonVoyage());

  // ---------- 8. liczba łodzi rośnie z poziomem, rzut ataku jest zapisany ----------
  const cnt = await K(page, () => { const k = window.__kap, V = k.VY; return [0, 0.5, 1, 2, 3, 9].map((o) => V.skiffCount(o)); });
  ok(JSON.stringify(cnt) === '[2,2,3,4,5,5]', 'liczba łodzi: 2 na poziomie odblokowania, rośnie o 1 na poziom, najwyżej 5: ' + cnt);
  await K(page, () => { const k = window.__kap; k.openWorld('jobs'); k.rerollVoyages(); const v = k.Career.d.voyages.find((x) => x.stages.some((s) => s.ev)) || k.Career.d.voyages[0]; k.startVoyage(JSON.parse(JSON.stringify(v))); });
  const roll = await K(page, () => { const k = window.__kap, V = k.Career.d.voy; V.i = V.v.stages.findIndex((x) => x.ev); if (V.i < 0) return null; V.live = null; k.voyContinue(); const r1 = V.roll[V.i]; k.Career.load(); const r2 = k.Career.d.voy.roll[V.i]; return [r1, r2, V.i]; });
  ok(roll === null || (roll[0] === roll[1] && roll[0] != null), 'rzut ataku (czy i gdzie) zapisany w karierze, odświeżenie go nie zmienia: ' + JSON.stringify(roll));

  const errs = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(errs.length === 0, 'brak błędów w konsoli', errs.join(' | '));
  await browser.close();
}
// ---------- 9. telefon: kafelek zdarzenia jest niski, nic się nie nakłada, statek widać nad nim ----------
for (const [T, w, h] of [['telefon 360×654', 360, 654], ['telefon poziom 704×285', 704, 285]]) {
  const { browser, page, logs } = await open({ w, h, dsf: 1, scheme: 'light', world: true, unlock: false, ctxOptions: { hasTouch: true, isMobile: true } });
  await page.waitForTimeout(600);
  const lv = await K(page, () => window.__kap.voyLevels());
  await K(page, (lv) => { const k = window.__kap; k.Career.d.prestige = k.M.threshold(lv.pirates) * 1.02; k.Career.save(); k.ensureBoard(); k.refreshLocks(); k.renderCareer(); }, lv);
  await calm(page);
  await K(page, () => {
    const k = window.__kap; let v = null;
    for (let i = 0; i < 200 && !v; i++) { k.rerollVoyages(); v = k.Career.d.voyages.find((x) => x.k === 'pctc' && x.stages.findIndex((s) => s.ev) === x.stages.length - 2); }
    k.startVoyage(v); const V = k.Career.d.voy; V.i = V.v.stages.findIndex((x) => x.ev); V.roll[V.i] = 0.5; k.Career.save(); k.voyContinue();
  });
  await page.waitForTimeout(500);
  await K(page, () => window.__kap.sailSkip()); await page.waitForTimeout(400);
  await calm(page);
  await page.click('#sailPirates'); await page.waitForTimeout(1500);
  await calm(page); await page.waitForTimeout(300);
  const S = await K(page, () => {
    const K = window.__kap, v = K.view, dpr = Math.min(window.devicePixelRatio || 1, 2), s = K.app.s;
    const rect = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom } : null; };
    const q = (sel) => rect(document.querySelector(sel));
    const map = document.querySelector('#map').getBoundingClientRect();
    const tiles = { hdr: q('.hdr'), hud: q('#hud'), compass: q('#compass'), zoom: q('#zoomctl'), mapctl: q('.mapctl'), berth: q('#berth'), pir: q('#pirBox') };
    document.querySelectorAll('#touch .tpad').forEach((e, i) => { tiles['pad' + i] = rect(e); });
    const sx = ((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, sy = ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr;
    return { tiles, ship: [sx, sy], vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth, btn: q('#pirCannon'), n: K.app.pir.sk.length };
  });
  const keys = Object.keys(S.tiles).filter((k) => S.tiles[k] && k !== 'pir'), bad2 = [];
  const inter = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (inter(S.tiles[keys[i]], S.tiles[keys[j]])) bad2.push(keys[i] + '×' + keys[j]);
  const under = keys.filter((k) => S.ship[0] >= S.tiles[k].x && S.ship[0] <= S.tiles[k].r && S.ship[1] >= S.tiles[k].y && S.ship[1] <= S.tiles[k].b);
  ok(!!S.tiles.pir && S.tiles.pir.h <= 96, T + ': kafelek zdarzenia jest niski (' + (S.tiles.pir && Math.round(S.tiles.pir.h)) + ' px), przycisk armatek obok: ' + JSON.stringify(S.btn));
  ok(bad2.length === 0, T + ': kafelki się nie nakładają', bad2.join(', '));
  ok(under.length === 0 && S.ship[0] > 0 && S.ship[0] < S.vw && S.ship[1] > 0 && S.ship[1] < S.vh, T + ': statek widać, nie jest pod żadnym kafelkiem', JSON.stringify({ ship: S.ship.map(Math.round), under }));
  ok(S.scrollW <= S.vw, T + ': strona nie przewija się poziomo');
  await page.screenshot({ path: OUT + '/p_' + w + 'x' + h + '.png' });
  const e2 = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(e2.length === 0, T + ': brak błędów w konsoli', e2.join(' | '));
  await browser.close();
}
// Scena piratów od zera (poziom odblokowania, rejs z atakiem na ostatnim odcinku, „Do stanowisk”): wspólny start dla sekcji 10.
async function pirScene(page) {
  await page.waitForTimeout(600);
  const lv = await K(page, () => window.__kap.voyLevels());
  await K(page, (lv) => { const k = window.__kap; k.Career.d.prestige = k.M.threshold(lv.pirates) * 1.02; k.Career.save(); k.ensureBoard(); k.refreshLocks(); k.renderCareer(); }, lv);
  await calm(page);
  await K(page, () => {
    const k = window.__kap; let v = null;
    for (let i = 0; i < 200 && !v; i++) { k.rerollVoyages(); v = k.Career.d.voyages.find((x) => x.k === 'pctc' && x.stages.findIndex((s) => s.ev) === x.stages.length - 2); }
    k.startVoyage(v); const V = k.Career.d.voy; V.i = V.v.stages.findIndex((x) => x.ev); V.roll[V.i] = 0.5; k.Career.save(); k.voyContinue();
  });
  await page.waitForTimeout(500);
  await K(page, () => window.__kap.sailSkip()); await page.waitForTimeout(400);
  await calm(page);
  await page.click('#sailPirates'); await page.waitForTimeout(1500);
  await calm(page); await page.waitForTimeout(300);
}
// ---------- 10. tryb samej mapy (oko, klawisz I): armatki zostają jako zwarty przycisk pod kompasem ----------
// Pełny kafelek zdarzenia siedzi w karcie dobijania, a ta jest w tym trybie ukryta (razem z armatkami), więc przycisk stoi osobno: ikona armatki,
// liczba łodzi, pasek abordażu i pasek wody. Przytrzymanie działa jak w kafelku i jak klawisz G.
for (const [T, w, h, touch] of [['komputer 1440×900', 1440, 900, false], ['telefon 360×654', 360, 654, true], ['telefon poziom 704×285', 704, 285, true]]) {
  const { browser, page, logs } = await open({ w, h, dsf: 1, scheme: 'light', world: true, unlock: false, ctxOptions: touch ? { hasTouch: true, isMobile: true } : {} });
  await pirScene(page);
  const st = () => K(page, () => {
    const k = window.__kap, A = k.app, P = A.pir, m = document.querySelector('#pirMini'), cs = m && getComputedStyle(m), $ = (q) => document.querySelector(q);
    const rect = (e) => { if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom } : null; };
    return { ui: document.documentElement.dataset.ui || '', shown: !!m && cs.display !== 'none', hidden: !!m && m.hidden, rect: rect(m), pressed: m && m.getAttribute('aria-pressed'), cannon: P && P.cannon,
      n: m && $('#pirMiniN').textContent, board: m && $('#pirMiniBoard').style.width, water: m && $('#pirMiniWater').style.width, tone: m && m.dataset.tone, title: m && m.title, label: m && m.getAttribute('aria-label'),
      berthShown: rect($('#berth')) !== null, pirBoxShown: rect($('#pirBox')) !== null, compass: rect($('#compass')), zoom: rect($('#zoomctl')), mapctl: rect($('.mapctl')), scale: rect($('#scale')),
      pads: [...document.querySelectorAll('#touch .tpad')].map(rect).filter(Boolean), tugs: rect($('#tugs')), vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth,
      live: P ? P.sk.filter((q) => q.state !== 'gone').length : -1, maxP: P ? Math.max(0, ...P.sk.map((q) => q.p)) : 0, waterS: P ? P.water : 0 };
  });
  // pełny interfejs: kafelek zdarzenia widać, zwarty przycisk jest schowany
  let a = await st();
  ok(a.ui !== 'min' && a.pirBoxShown && !a.shown && !a.hidden, T + ': pełny interfejs: kafelek zdarzenia widoczny, zwarty przycisk schowany', JSON.stringify({ ui: a.ui, box: a.pirBoxShown, shown: a.shown, hidden: a.hidden }));
  // sama mapa
  await page.click('#btnAll'); await page.waitForTimeout(900);
  a = await st();
  ok(a.ui === 'min' && !a.berthShown && !a.pirBoxShown, T + ': sama mapa: karta dobijania z kafelkiem zdarzenia jest ukryta', JSON.stringify({ ui: a.ui, berth: a.berthShown }));
  ok(a.shown && !!a.rect, T + ': sama mapa: zwarty przycisk armatek jest widoczny');
  const R = a.rect;
  ok(R && R.w >= 44 && R.h >= 44 && R.w <= 64 && R.h <= 64, T + ': przycisk jest zwarty, ale do trafienia palcem (≥ 44 px, ≤ 64 px): ' + (R && Math.round(R.w) + '×' + Math.round(R.h)));
  ok(R && R.x >= 0 && R.r <= a.vw && R.y >= 0 && R.b <= a.vh && a.scrollW <= a.vw, T + ': przycisk mieści się na ekranie, strona się nie przewija');
  ok(R && a.compass && R.y >= a.compass.b - 1 && R.x < a.compass.r && R.r > a.compass.x, T + ': przycisk stoi pod kompasem w lewej kolumnie: ' + JSON.stringify({ kompas: a.compass && Math.round(a.compass.b), przycisk: R && Math.round(R.y) }));
  const hit = (X, Y, q) => X >= q.x && X <= q.r && Y >= q.y && Y <= q.b;
  const inter = (p, q) => Math.min(p.r, q.r) - Math.max(p.x, q.x) > 2 && Math.min(p.b, q.b) - Math.max(p.y, q.y) > 2;
  const others = { zoom: a.zoom, mapctl: a.mapctl, scale: a.scale, tugs: a.tugs }; a.pads.forEach((q, i) => { others['pad' + i] = q; });
  const clash = Object.keys(others).filter((k) => others[k] && R && inter(R, others[k]));
  ok(clash.length === 0, T + ': przycisk nie nakłada się na zoom, przyciski mapy, skalę, przyciski dotykowe ani rzędy pomocy bocznej', clash.join(', '));
  const sp = await K(page, () => { const K = window.__kap, v = K.view, dpr = Math.min(window.devicePixelRatio || 1, 2), s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(); return [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr]; });
  ok(R && !hit(sp[0], sp[1], R) && sp[0] > 0 && sp[0] < a.vw && sp[1] > 0 && sp[1] < a.vh, T + ': statek widać i nie jest pod przyciskiem', JSON.stringify(sp.map(Math.round)));
  ok(a.n === String(a.live) && a.n === '2' && /Armatki wodne/.test(a.label || '') && /Przytrzymaj/.test(a.title || '') && /Łodzie: 2 z 2/.test(a.label || ''), T + ': liczba łodzi i opis (tytuł, etykieta dla czytnika): ' + a.n + ' · ' + a.label);
  ok(a.water === '100%' && a.board === '0%' && a.tone === 'ok', T + ': na starcie woda 100 %, abordaż 0 %, ocena „ok”', JSON.stringify([a.water, a.board, a.tone]));
  // przytrzymanie myszą albo palcem: strumienie lecą, woda ubywa, pasek wody maleje; puszczenie wyłącza
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2;
  await K(page, () => { const k = window.__kap, A = k.app; A.paused = false; A.timeScale = 1; A.tel = 8; k.setTel(8); });
  await page.mouse.move(cx, cy); await page.mouse.down();
  await K(page, () => { const k = window.__kap; for (let i = 0; i < 80; i++) k.advance(0.1); }); await page.waitForTimeout(300);
  a = await st();
  ok(a.cannon === true && a.pressed === 'true', T + ': przytrzymanie przycisku włącza armatki i pokazuje stan wciśnięty', JSON.stringify([a.cannon, a.pressed]));
  ok(a.waterS < 150 - 5 && parseInt(a.water, 10) <= 97 && Math.abs(parseInt(a.water, 10) - Math.round(a.waterS / 150 * 100)) <= 1, T + ': woda ubywa, pasek zgodny ze stanem gry: ' + a.water + ' (' + a.waterS.toFixed(1) + ' s z 150)');
  await page.mouse.up(); await page.waitForTimeout(150);
  a = await st();
  ok(a.cannon === false && a.pressed === 'false', T + ': puszczenie przycisku wyłącza armatki', JSON.stringify([a.cannon, a.pressed]));
  // klawisz G działa także w trybie samej mapy i pokazuje to na przycisku
  await page.keyboard.down('g'); await page.waitForTimeout(150); a = await st();
  const gOn = a.cannon === true && a.pressed === 'true';
  await page.keyboard.up('g'); await page.waitForTimeout(150); a = await st();
  ok(gOn && a.cannon === false && a.pressed === 'false', T + ': klawisz G w trybie samej mapy włącza i wyłącza armatki, przycisk to pokazuje');
  // statek stoi: łodzie wchodzą na pokład, przycisk robi się „groźny”, pasek abordażu rośnie
  await K(page, () => { const k = window.__kap, A = k.app, P = A.pir; A.tel = 4; k.setTel(4); A.s.u = 0; for (let i = 0; i < 3000 && !P.done && !(Math.max(0, ...P.sk.map((q) => q.p)) > 0.55); i++) k.advance(0.1); });
  await page.waitForTimeout(400); a = await st();
  ok(a.maxP > 0.5 && a.tone === 'bad' && Math.abs(parseInt(a.board, 10) - Math.round(Math.min(1, a.maxP) * 100)) <= 1, T + ': abordaż rośnie: pasek zgodny ze stanem (' + a.board + ' przy ' + a.maxP.toFixed(2) + '), ocena „groźnie”', JSON.stringify([a.tone, a.board, a.maxP]));
  ok(/Abordaż \d+ %/.test(a.label || '') && /Woda w armatkach \d+ %/.test(a.label || ''), T + ': opis przycisku podaje wodę i abordaż: ' + a.label);
  await page.screenshot({ path: OUT + '/p_min_' + w + 'x' + h + '.png' });
  // powrót do pełnego interfejsu klawiszem I: zwarty przycisk znika, kafelek wraca; ponownie sama mapa: przycisk wraca
  await page.keyboard.press('i'); await page.waitForTimeout(500); a = await st();
  ok(a.ui !== 'min' && a.pirBoxShown && !a.shown, T + ': klawisz I wraca do pełnego interfejsu: kafelek zdarzenia jest, zwarty przycisk schowany');
  await page.keyboard.press('i'); await page.waitForTimeout(500); a = await st();
  ok(a.ui === 'min' && a.shown && !a.pirBoxShown, T + ': klawisz I ponownie: sama mapa i zwarty przycisk');
  // koniec zdarzenia: przycisk znika (nie stoi bez piratów), nic nie zostaje wciśnięte
  await K(page, () => { const k = window.__kap; k.pirCannon(true); k.pirEnd(false); }); await page.waitForTimeout(500); a = await st();
  ok(!a.shown && a.hidden && a.pressed === 'false', T + ': po zdarzeniu zwarty przycisk znika i nie zostaje wciśnięty', JSON.stringify([a.shown, a.hidden, a.pressed]));
  const e3 = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(e3.length === 0, T + ': brak błędów w konsoli', e3.join(' | '));
  await browser.close();
}
// opis zwartego przycisku jest tłumaczony (tytuł i etykieta dla czytnika ekranu składają się z kluczy słownika)
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false, ctxOptions: { locale: 'de-DE' } });
  await pirScene(page);
  await page.click('#btnAll'); await page.waitForTimeout(700);
  const t = await K(page, () => { const m = document.querySelector('#pirMini'); return { shown: getComputedStyle(m).display !== 'none', label: m.getAttribute('aria-label'), title: m.title }; });
  ok(t.shown && /Wasserwerfer \(G\)/.test(t.label) && /Wasser in den Werfern \d+ %/.test(t.label) && /Entern \d+ %/.test(t.label) && /Gedrückt halten/.test(t.title) && !/Armatki|Abordaż|Przytrzymaj/.test(t.label + t.title), 'niemiecki: opis zwartego przycisku jest przetłumaczony: ' + t.label);
  const e4 = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(e4.length === 0, 'niemiecki: brak błędów w konsoli', e4.join(' | '));
  await browser.close();
}
console.log(bad ? '\nBŁĘDY: ' + bad : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
