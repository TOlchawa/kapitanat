// Sterowanie dopasowane do rodzaju statku: profile (motorówka, mały kuter, holownik, barka), tryb ROT barki, skala suwaka, krok, klawiatura.
// Uruchomienie: node steer-ui.mjs (po `node wrap.mjs ../mostek.html wrapped.html`). Przy PHASER_JS wskazującym phaser.min.js.
import { open } from './shot.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'motorowka', load: 'laden' });
const K = (fn, arg) => page.evaluate(fn, arg);
const load = (ship, ld = 'laden') => K(([ship, ld]) => { const k = window.__kap; k.app.shipKey = ship; k.app.loading = ld; document.querySelector('#selShip').value = ship; k.setPort('ham'); k.app.scen = 0; k.loadScenario(); }, [ship, ld]);
const ui = () => K(() => ({ mode: window.__kap.app.steerMode, rud: window.__kap.app.rudder, rot: window.__kap.app.rotSet, title: document.querySelector('#steerTitle').textContent, slider: +document.querySelector('#rudSlider').value,
  presets: [...document.querySelectorAll('#rudPresets button')].map((b) => b.textContent), modeRowHidden: document.querySelector('#steerModeRow').hidden, thrTitle: document.querySelector('#thrTitle').textContent,
  ord: document.querySelector('#rudOrdTxt').textContent, ticks: document.querySelectorAll('#rudScale .tick').length }));

// ---- motorówka: drobna regulacja ----
await load('motorowka');
let u = await ui();
ok(u.title === 'Silnik zaburtowy' && u.mode === 'angle' && u.modeRowHidden, 'motorówka: sekcja „Silnik zaburtowy”, tryb ręczny, bez przełącznika ROT');
ok(u.presets.join(' ') === 'L35 L15 L6 L2 0 P2 P6 P15 P35', 'motorówka: skróty drobniejsze przy środku (' + u.presets.join(' ') + ')');
await K(() => window.__kap.setRudder(2.5)); u = await ui();
ok(u.rud === 2.5 && u.ord === 'prawo 2,5°', 'motorówka: krok 0,5° (2,5° zadane: ' + u.ord + ')');
await K(() => window.__kap.setRudder(2.7)); u = await ui();
ok(u.rud === 2.5 || u.rud === 3, 'motorówka: wartość zaokrąglana do 0,5° (' + u.rud + ')');
const half = await K(() => { const rs = document.querySelector('#rudSlider'); rs.value = 500; rs.oninput(); return window.__kap.app.rudder; });
ok(Math.abs(half - 8.5) <= 0.5, 'motorówka: suwak w połowie zakresu to ok. 8,5° (skala kwadratowa), jest ' + half + '° (liniowy dałby 17,5°)');
await K(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); }); u = await ui();
ok(Math.abs(u.rud - (half + 1)) < 0.01, 'motorówka: strzałka przestawia ster o 1° (' + half + ' → ' + u.rud + ')');
// reakcja natychmiastowa: po 2 s symulacji ster rzeczywisty ≈ zadany
await K(() => { const k = window.__kap; k.setRudder(10); k.app.paused = false; });
const lag = await K(() => { const k = window.__kap; const ctl = k.makeCtl(); const s = k.cloneState(k.app.s); for (let i = 0; i < 120; i++) k.step(s, k.app.ship, ctl, k.env, k.DT); return s.rudder * 180 / Math.PI; });
ok(Math.abs(lag - 10) < 0.2, 'motorówka: ster dochodzi do zadanych 10° w 2 s (' + lag.toFixed(2) + '°)');

// ---- statki ze zwykłym sterem pozostają bez zmian ----
await load('pctc');
u = await ui();
ok(u.title === 'Ster' && u.presets.join(' ') === 'L35 L20 L10 L5 0 P5 P10 P20 P35' && u.modeRowHidden && u.thrTitle === 'Ster dziobowy', 'PCTC: klasyczny ster ±35° bez zmian');
const lin = await K(() => { const rs = document.querySelector('#rudSlider'); rs.value = 500; rs.oninput(); return window.__kap.app.rudder; });
ok(lin === 18 || lin === 17, 'PCTC: suwak liniowy (połowa = ' + lin + '°)');
await K(() => window.__kap.setRudder(0));
await K(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); }); u = await ui();
ok(u.rud === 5, 'PCTC: strzałka co 5° (' + u.rud + ')');

// ---- holownik ----
await load('holownik');
u = await ui();
ok(u.title === 'Pędniki azymutalne' && u.thrTitle === 'Obrót w miejscu', 'holownik: pędniki azymutalne i „obrót w miejscu” (' + u.title + ' / ' + u.thrTitle + ')');

// ---- barka: dźwignia zwrotu ----
await load('barka');
u = await ui();
ok(u.mode === 'rot' && u.title === 'Zwrot (ROT)' && !u.modeRowHidden, 'barka: domyślnie dźwignia zwrotu z przełącznikiem trybu');
ok(u.presets.join(' ') === 'L30 L20 L10 L5 0 P5 P10 P20 P30', 'barka: skróty w °/min (' + u.presets.join(' ') + ')');
await K(() => { const k = window.__kap; k.setTel(6); k.setRudder(15); }); u = await ui();
ok(u.rot === 15 && u.rud === 0 && u.ord === 'prawo 15°/min', 'barka: zadany zwrot 15°/min, kąt steru nie jest zadany (' + u.ord + ')');
// symulacja ręcznie: 5 minut krokami fizyki, bez ruchu w pętli gry
const r = await K(() => { const k = window.__kap, s = k.app.s, ship = k.app.ship; s.u = ship.vD; s.nu = 1; const ctl = k.makeCtl(); let rr = 0, maxR = 0;
  for (let i = 0; i < 300 * 60; i++) { k.step(s, ship, ctl, k.env, k.DT); rr = s.r * 60 * 180 / Math.PI; maxR = Math.max(maxR, rr); } return { rr, maxR, rud: s.rudder * 180 / Math.PI }; });
ok(Math.abs(r.rr - 15) < 2.5 && r.maxR < 19, 'barka: regulator dąży do zwrotu 15°/min mimo wiatru i zwolnienia z 7 do 3 kn (' + r.rr.toFixed(1) + ', maks. ' + r.maxR.toFixed(1) + ', ster ' + r.rud.toFixed(1) + '°)');
await K(() => window.__kap.loadScenario());
await K(() => { const k = window.__kap; k.setTel(6); k.setRudder(15); });
// predykcja korzysta z regulatora (kontur po 90 s skręca tak samo jak symulacja)
const pr = await K(() => { const k = window.__kap, p = k.predict(); const s0 = k.app.s; return { psi90: (p.path.at(-1).psi - s0.psi) * 180 / Math.PI }; });
ok(pr.psi90 > 10 && pr.psi90 < 40, 'barka: predykcja 90 s z regulatorem skręca ok. ' + pr.psi90.toFixed(0) + '° (zwrot 15°/min daje maks. 22°)');
// przełączenie na ster ręczny: bez szarpnięcia, wartość startowa z bieżącego steru
await K(() => { const k = window.__kap; k.app.s.rudder = 7 * Math.PI / 180; k.setSteerMode('angle'); }); u = await ui();
ok(u.mode === 'angle' && u.rud === 7 && u.title === 'Ster ręczny' && u.presets.join(' ') === 'L35 L20 L10 L5 0 P5 P10 P20 P35', 'barka: przełączenie na ster ręczny (kąt startowy 7°, skróty w stopniach steru)');
await K(() => { const k = window.__kap; k.setRudder(10); });
const manual = await K(() => { const k = window.__kap; const ctl = k.makeCtl(); return { hasRot: ctl.rotSet != null, cmd: ctl.rudderCmd * 180 / Math.PI }; });
ok(!manual.hasRot && Math.abs(manual.cmd - 10) < 1e-9, 'barka: w trybie ręcznym ctl niesie kąt steru, bez zadanego zwrotu');
await K(() => { const k = window.__kap; k.setSteerMode('rot'); }); u = await ui();
ok(u.mode === 'rot' && u.rot >= -30 && u.rot <= 30, 'barka: powrót do dźwigni zwrotu (zwrot startowy ' + u.rot + '°/min)');
// nowy scenariusz wraca do trybu domyślnego statku
await load('motorowka'); u = await ui();
ok(u.mode === 'angle' && u.rot === 0, 'zmiana statku przywraca tryb domyślny (motorówka: ręczny)');
const errs = logs.filter((l) => /PAGEERROR|error:/i.test(l) && !/Failed to load resource/.test(l));
ok(errs.length === 0, 'brak błędów w konsoli' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close();
console.log(bad ? 'BŁĘDY: ' + bad : 'Wszystko zaliczone'); process.exit(bad ? 1 : 0);
