// Prestiż, kariera i ranking w interfejsie: blokady, ocena próby (dokowanie, wyjście), trening po cofnięciu i zmianie wiatru,
// trwałość po przeładowaniu, odblokowanie statków, okno rankingu, zerowanie postępu.
// Ruch statku jest tu skrócony (statek ustawiany tuż przed celem), bo sprawdzamy okablowanie punktacji, nie pilota; fizyka działa normalnie.
// Użycie: PHASER_JS=… node prestige-ui.mjs   (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`)
import { open } from './shot.mjs';
import assert from 'assert';

let fails = 0;
const ok = (c, msg) => { if (c) console.log('OK   ' + msg); else { fails++; console.log('BŁĄD ' + msg); } };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, msg + ' (' + a + ' ≈ ' + b + ')');

const { browser, ctx, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false });
const K = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. start: motorówka, mały kuter, barka, holownik i duży kuter otwarte, reszta zablokowana ----------
let st = await K(() => { const k = window.__kap; return { prestige: k.Career.d.prestige, open: k.openShips(0), ship: k.app.shipKey, load: k.app.loading, n: k.openCount(0), total: k.CAT.size }; });
ok(st.prestige === 0 && st.ship === 'kuter' && st.load === 'ballast', 'start: kariera pusta, kuter w balaście');
ok(st.open.length === 10 && st.open.every((s) => /^(motorowka|kuterek|barka|holownik|kuter)\./.test(s)), 'na starcie otwarte: motorówka, mały kuter, barka rzeczna, holownik i duży kuter (' + st.open.join(', ') + '), manewrów: ' + st.n + ' z ' + st.total);
ok(!st.open.some((s) => s.startsWith('coaster.')), 'kabotażowiec jest zablokowany na starcie');

await K(() => window.__kap.selectPort('sin', false));
const card = await K(() => {
  const btns = [...document.querySelectorAll('#worldCard .wscen .btn')].map((b) => ({ txt: b.textContent, dis: b.disabled, title: b.title }));
  const opts = [...document.querySelectorAll('#wShip option')].map((o) => ({ v: o.value, dis: o.disabled, t: o.textContent }));
  return { btns, opts, why: !!document.querySelector('#worldCard .why') };
});
ok(card.btns.length === 2 && card.btns.every((b) => !b.dis), 'Singapur: wyjście i dokowanie kutra są dostępne (' + card.btns.map((b) => b.txt.replace(/\s+/g, ' ') + (b.dis ? ' [zablokowany]' : '')).join(' | ') + ')');
ok(card.opts.find((o) => o.v === 'pctc').dis && !card.opts.find((o) => o.v === 'kuter').dis, 'PCTC jest wyszarzony na mapie świata: ' + card.opts.find((o) => o.v === 'pctc').t);
ok(card.why, 'karta portu ma rozbicie trudności');
await page.screenshot({ path: 'p_world_start.png' });

// ---------- 2. dokowanie kutra w Singapurze: ocena próby ----------
await K(() => { const k = window.__kap, P = k.PORTS.find((p) => p.id === 'sin'); k.startPort('sin', P.scen.findIndex((s) => s.id === 'entry')); });
const ent = await K(() => { const k = window.__kap, e = k.CAT.get(['sin', 'entry', 'kuter', 'ballast'].join('|')); return { m: e.m, R1: e.R1, type: e.type, ell: e.ell }; });
ok(ent.type === 'dock', 'Singapur, wejście, kuter: dokowanie, m = ' + ent.m.toFixed(2) + ', nagroda do ' + ent.R1.toFixed(0) + ' pkt');

// Ustawia statek burtą do nabrzeża celu: szczelina gap [m], prędkość zbliżania v [m/s], kąt do nabrzeża dAng [°]; maszyna stop.
const dock = (gap, v, dAng) => K(([gap, v, dAng]) => {
  const k = window.__kap, A = k.app, D = Math.PI / 180, b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + gap;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
  A.s.psi = Math.atan2(-b.w[0], b.w[1]) + dAng * D; A.s.u = 0; A.s.v = -v; A.s.r = 0; A.s.nu = 0; A.tel = 4; k.setTel(4);
  A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.contact; i++) k.advance(0.1);
  return { contact: A.contact ? { kind: A.contact.kind, ok: A.contact.ok, vin: A.contact.vin, ang: A.contact.angle } : null, t: A.s.t };
}, [gap, v, dAng]);

await K(() => { const k = window.__kap; k.setTel(5); k.setRudder(5); k.setRudder(-5); k.setRudder(0); k.setTel(4); });   // trochę ruchów sterami: telegraf ×2 odstępy, ster ×3 w oknie 3 s
const r1 = await dock(1.2, 0.05, 2);
ok(r1.contact && r1.contact.kind === 'quay' && r1.contact.ok, 'dobicie w limicie: ' + JSON.stringify(r1.contact));
const res1 = await K(() => {
  const k = window.__kap, d = k.Career.d, b = document.querySelector('#banner');
  return { prestige: d.prestige, runs: d.runs, best: Object.values(d.bests)[0], text: b.textContent.replace(/\s+/g, ' '), result: b.classList.contains('result'), tone: b.dataset.tone, server: JSON.parse(localStorage.getItem('kap.server.v1')), career: JSON.parse(localStorage.getItem('kap.career.v1')) };
});
ok(res1.result && res1.tone === 'ok' && /Dobicie udane|Zacumowano/.test(res1.text), 'karta wyniku: „Dobicie udane” albo „Zacumowano” (statek tuż przy celu zdąży podać cumy, zanim dotknie kei)');
// wagi czystości (dokowanie: interakcje 2/3) i zerowania: w prologu były cztery zmiany nastaw prócz zer (maszyna naprzód, ster 5 i −5 w jednej serii), a ster na środek i maszyna stop są darmowe
ok(/Wagi w czystości \(dokowanie\): czas 1\/6, interakcje 2\/3, końcówka 1\/6/.test(res1.text), 'karta wyniku dokowania podaje wagi: czas 1/6, interakcje 2/3, końcówka 1/6');
ok(/Zerowania nastaw \(2\) nie liczyły się jako akcje/.test(res1.text), 'karta wyniku: zerowania nastaw (ster na środek, maszyna stop) nie liczą się jako akcje');
const cnt1 = await K(() => { const k = window.__kap, r = k.app.run; return { free: r.log.filter((e) => e.v === 0 && (e.d === 'tel' || e.d === 'rud')).length, log: r.log.length }; });
ok(cnt1.free === 2 && cnt1.log >= 4, 'dziennik próby zawiera zerowania (' + cnt1.free + '), ale nie liczą się do interakcji');
ok(res1.runs === 1 && res1.prestige > 0 && res1.prestige <= ent.R1 + 1e-9, 'prestiż wzrósł o ' + res1.prestige.toFixed(1) + ' pkt (maks. ' + ent.R1.toFixed(0) + ')');
ok(res1.prestige >= 0.25 * ent.R1 - 1e-9, 'nagroda nie spada poniżej 1/4 maksimum (czystość tylko moduluje)');
ok(res1.career && res1.career.runs === 1 && res1.career.bests && Object.keys(res1.career.bests).length === 1, 'kariera zapisana w localStorage');
ok(res1.server && Object.keys(res1.server.players).length === 1 && Object.keys(res1.server.tracks).length === 1, 'udawany serwer zapisał gracza i rekord toru');
await page.waitForTimeout(100);
const rankTxt = await K(() => document.querySelector('#resRank') && document.querySelector('#resRank').textContent);
ok(/miejsce 1 z 1/.test(rankTxt || ''), 'karta wyniku pokazuje miejsce w rankingu: ' + rankTxt);
await page.screenshot({ path: 'p_result_dock.png' });

// ---------- 2b. dociskanie do ogranicznika nie jest akcją: maszyna i ster już na maksimum (oba kierunki), a dalsze „więcej” nic nie zmienia ----------
await K(() => window.__kap.loadScenario());
const lim = await K(() => {
  const k = window.__kap, A = k.app, n = () => A.run.log.length, out = {};
  k.setNu(1); k.setRudder(1000); out.max = { nu: A.nu, rud: A.rudder, n: n() };                       // dojście do ogranicznika to prawdziwe zmiany (liczą się)
  const b1 = n(); k.setNu(1); k.stepTel(1); k.setNu(1.7); k.setRudder(1000); k.setRudder(A.rudder + 5); out.upExtra = n() - b1;
  k.setNu(-1); k.setRudder(-1000); const b2 = n(); k.setNu(-1); k.stepTel(-1); k.setNu(-3); k.setRudder(-1000); k.setRudder(A.rudder - 5); out.downExtra = n() - b2;
  out.min = { nu: A.nu, rud: A.rudder };
  return out;
});
ok(lim.max.nu === 1 && lim.max.rud > 0 && lim.max.n >= 2, 'dojście do maksimum maszyny i steru zapisuje zmiany (nu ' + lim.max.nu + ', ster ' + lim.max.rud + ')');
ok(lim.upExtra === 0, 'maszyna i ster na maksimum naprzód/w prawo: dalsze „więcej” (przycisk, krok telegrafu, wartość spoza zakresu) nie trafia do dziennika (' + lim.upExtra + ' wpisów)');
ok(lim.min.nu === -1 && lim.min.rud < 0 && lim.downExtra === 0, 'to samo na maksimum wstecz/w lewo (' + lim.downExtra + ' wpisów)');
const rc = await K(() => { const r = window.__kap.M.countInteractions(window.__kap.app.run.log); return { tel: r.by.tel || 0, rud: r.by.rud || 0 }; });
ok(rc.tel >= 1 && rc.rud >= 1, 'dojścia do ogranicznika liczą się po jednej interakcji na urządzenie (tel ' + rc.tel + ', ster ' + rc.rud + ')');

// ---------- 2c. zerowanie steru dziobowego i holowników jest darmowe, ich uruchomienie nie ----------
// kuter nie ma steru dziobowego ani holowników, więc na czas próby bierzemy PCTC (tryb „cheat” nic nie zapisuje) i potem wracamy do kutra
const swapShip = (ship, load, cheat) => K(([ship, load, cheat]) => { const k = window.__kap; k.Career.cheat = cheat; k.app.shipKey = ship; k.app.loading = load; document.querySelector('#selShip').value = ship; document.querySelector('#selLoad').value = load; k.loadScenario(); }, [ship, load, cheat]);
await swapShip('pctc', 'laden', true);
const tg = await K(() => {
  const k = window.__kap, A = k.app;
  k.setThr(0.5); k.setThr(0); k.setTug('bow', 0.5); k.setTug('bow', 0); k.setTug('stern', -0.5); k.setTug('stern', 0);
  const r = k.M.countInteractions(A.run.log); return { by: r.by, N: r.N, free: r.free, log: A.run.log.length };
});
await swapShip('kuter', 'ballast', false);
ok(tg.log === 6 && tg.free === 3 && tg.by.thr === 1 && tg.by.bow === 1 && tg.by.stern === 1 && tg.N === 1 + 2 + 2, 'ster dziobowy i holowniki: zerowanie wypada (3 z 6 zmian), uruchomienie liczy się (N = ' + tg.N + ', free = ' + tg.free + ')');

// ---------- 3. trening: cofnięcie czasu i zmiana wiatru = bez punktów ----------
await K(() => window.__kap.loadScenario());
await K(() => { const k = window.__kap; k.advance(5); k.rewind(1); });
const r3 = await dock(1.2, 0.05, 2);
const p3 = await K(() => ({ prestige: window.__kap.Career.d.prestige, runs: window.__kap.Career.d.runs, text: document.querySelector('#banner').textContent.replace(/\s+/g, ' ') }));
ok(r3.contact && r3.contact.ok && p3.runs === 1 && Math.abs(p3.prestige - res1.prestige) < 1e-9, 'po cofnięciu czasu dobicie nie daje punktów (prestiż bez zmian)');
ok(/trening/i.test(p3.text), 'komunikat mówi, że to trening');

await K(() => window.__kap.loadScenario());
await K(() => { const w = document.querySelector('#windSpd'); w.value = 3; w.dispatchEvent(new Event('input')); });
const r4 = await dock(1.2, 0.05, 2);
const p4 = await K(() => ({ prestige: window.__kap.Career.d.prestige, runs: window.__kap.Career.d.runs }));
ok(r4.contact && r4.contact.ok && p4.runs === 1, 'po zmianie wiatru dobicie nie daje punktów');

// ---------- 4. za mocne dobicie nie jest zaliczeniem ----------
await K(() => window.__kap.loadScenario());
const r5 = await dock(1.2, 0.5, 2);
const p5 = await K(() => ({ runs: window.__kap.Career.d.runs, text: document.querySelector('#banner').textContent.replace(/\s+/g, ' ') }));
ok(r5.contact && !r5.contact.ok && p5.runs === 1 && /Zbyt mocne/.test(p5.text), 'zbyt mocne dobicie: bez punktów, komunikat o uderzeniu');

// ---------- 5. wyjście z portu: przekroczenie linii celu ----------
await K(() => { const k = window.__kap, P = k.PORTS.find((p) => p.id === 'sin'); k.setPort('sin'); k.app.scen = P.scen.findIndex((s) => s.id === 'exit'); document.querySelector('#selScen').value = String(k.app.scen); k.loadScenario(); });
const ex = await K(() => {
  const k = window.__kap, A = k.app, D = Math.PI / 180, g = A.mission.gate, mid = [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2];
  const L = A.ship.L, e = k.CAT.get(['sin', 'exit', 'kuter', 'ballast'].join('|'));
  // statek 60 m przed linią celu, dziobem na jej środek, z dala od brzegu (odległość od startu przekracza długość kadłuba)
  const brg = Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0]), nrm = [Math.sin(brg), -Math.cos(brg)];
  const side = Math.sign((A.s.x - mid[0]) * nrm[0] + (A.s.y - mid[1]) * nrm[1]) || 1;
  A.s.x = mid[0] + nrm[0] * side * 60; A.s.y = mid[1] + nrm[1] * side * 60; A.s.psi = Math.atan2(-nrm[1] * side, -nrm[0] * side); A.s.psi = Math.atan2(-side * nrm[1], -side * nrm[0]);
  // kurs: wersor ku środkowi linii; kompasowy ψ = atan2(wschód, północ) = atan2(dy, dx) w układzie (x = północ, y = wschód)
  A.s.psi = Math.atan2(mid[1] - A.s.y, mid[0] - A.s.x); A.s.u = 2; A.s.v = 0; A.s.r = 0; A.s.nu = 0.5; A.tel = 6; k.setTel(6);
  A.run.farthest = 10 * L; A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.missionDone && !A.contact; i++) k.advance(0.1);
  return { done: A.missionDone, contact: !!A.contact, m: e.m, R1: e.R1, t: A.s.t, minClear: A.run.minClear, text: document.querySelector('#banner').textContent.replace(/\s+/g, ' '), prestige: k.Career.d.prestige, runs: k.Career.d.runs };
});
ok(ex.done && !ex.contact, 'wyjście: linia celu przekroczona bez kolizji (t = ' + ex.t.toFixed(0) + ' s)');
ok(/Wyjście z portu zaliczone/.test(ex.text) && ex.runs === 2, 'karta wyniku wyjścia, druga zaliczona próba');
ok(/Wagi w czystości \(wyjście z portu\): czas 2\/3, interakcje 1\/6, końcówka 1\/6/.test(ex.text), 'karta wyniku wyjścia podaje wagi: czas 2/3, interakcje 1/6, końcówka 1/6');
near(ex.prestige - res1.prestige, ex.R1 * 0.5, ex.R1 * 0.5, 'punkty za wyjście mieszczą się w przedziale 0–' + ex.R1.toFixed(0));
await page.screenshot({ path: 'p_result_exit.png' });

// ---------- 6. przeładowanie strony: postęp zostaje ----------
const before = await K(() => ({ prestige: window.__kap.Career.d.prestige, runs: window.__kap.Career.d.runs, id: window.__kap.Career.d.id }));
await page.reload();
await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
const after = await K(() => ({ prestige: window.__kap.Career.d.prestige, runs: window.__kap.Career.d.runs, id: window.__kap.Career.d.id }));
ok(JSON.stringify(before) === JSON.stringify(after), 'po przeładowaniu kariera jest ta sama: ' + after.prestige.toFixed(1) + ' pkt, ' + after.runs + ' prób');

// ---------- 7. odblokowanie: próg prestiżu otwiera statek ----------
const unl = await K(() => {
  const k = window.__kap, sm = k.SHIP_MIN, before = k.openShips(k.Career.d.prestige).slice();
  const target = sm['coaster.ballast'], th = k.M.threshold(target.m);
  k.Career.d.prestige = th * 0.999; const a = k.openShips(k.Career.d.prestige).includes('coaster.ballast');
  k.Career.d.prestige = th * 1.001; const b = k.openShips(k.Career.d.prestige).includes('coaster.ballast');
  return { before, a, b, m: target.m, th };
});
ok(!unl.a && unl.b, 'kabotażowiec odblokowuje się dokładnie na progu (m = ' + unl.m.toFixed(2) + ', ' + unl.th.toFixed(0) + ' pkt)');
await K(() => { const k = window.__kap; k.refreshLocks(); k.selectPort('rtm', false); });
const sel = await K(() => ({ ship: [...document.querySelectorAll('#selShip option')].map((o) => o.value + (o.disabled ? ':X' : '')).join(' '), card: [...document.querySelectorAll('#wShip option')].map((o) => o.value + (o.disabled ? ':X' : '')).join(' ') }));
ok(/coaster /.test(sel.card) && /pctc:X/.test(sel.card), 'na mapie świata kabotażowiec jest otwarty, PCTC nadal zablokowany: ' + sel.card);

// ---------- 8. okno rankingu ----------
await K(() => window.__kap.openRank());
let rk = await K(() => ({ rows: [...document.querySelectorAll('#rankBody .rk tbody tr')].map((r) => r.textContent.replace(/\s+/g, ' ')), z: getComputedStyle(document.querySelector('#rank')).zIndex }));
ok(rk.rows.length === 1 && /Kapitan/.test(rk.rows[0]), 'ranking kapitanów: jeden wiersz (' + rk.rows[0] + ')');
await page.screenshot({ path: 'p_rank.png' });
await page.click('#rkTabTrack');
rk = await K(() => ({ rows: [...document.querySelectorAll('#rankBody .rk tbody tr')].map((r) => r.textContent.replace(/\s+/g, ' ')), opts: document.querySelectorAll('#rkTrack option').length }));
ok(rk.opts === 2 && rk.rows.length === 1, 'rekordy torów: dwa manewry (dokowanie i wyjście), po jednym wyniku');
await page.fill('#rkName', 'Test <b>X</b>'); await page.click('#rkSave'); await page.waitForTimeout(150);
const nm = await K(() => ({ name: window.__kap.Career.d.name, box: document.querySelector('#careerBox').textContent, injected: !!document.querySelector('#rankBody b') }));
ok(nm.name === 'Test <b>X</b>' && !nm.injected, 'nazwa kapitana zapisana, a znaczniki HTML nie są wykonywane');
await page.keyboard.press('Escape');
ok(await K(() => document.querySelector('#rank').hidden), 'Esc zamyka okno rankingu');

// ---------- 9. zerowanie postępu (dwa kliknięcia) ----------
await K(() => window.__kap.openRank());
await page.click('#rkReset');
ok((await K(() => window.__kap.Career.d.runs)) > 0, 'pierwsze kliknięcie tylko prosi o potwierdzenie');
await page.click('#rkReset'); await page.waitForTimeout(200);
const z = await K(() => ({ prestige: window.__kap.Career.d.prestige, runs: window.__kap.Career.d.runs, name: window.__kap.Career.d.name, server: JSON.parse(localStorage.getItem('kap.server.v1')) }));
ok(z.prestige === 0 && z.runs === 0 && z.name === 'Test <b>X</b>' && Object.keys(z.server.players).length === 0, 'zerowanie czyści prestiż i ranking, ale zachowuje nazwę');

const errs = logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load') && !l.startsWith('warning'));
ok(errs.length === 0, 'brak błędów w konsoli' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close();
console.log(fails ? 'NIEZALICZONE: ' + fails : 'Wszystko zaliczone');
process.exit(fails ? 1 : 0);
