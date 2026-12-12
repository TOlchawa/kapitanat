// Gazowce LNG (2026-12-12): Moss 147 tys. m³ (lngm, cztery kule) i Q-Flex 211 tys. m³ (lngq, membrana, płaski pokład). Sprawdza wybór statku i wymiary, rysunek kadłuba z czterema kulami (decor), misje z ładunkiem LNG w m³ (i brak misji
// w portach, których pilot nie przeszedł), okno odblokowania, powtórkę 3D z kulami nad pokładem oraz zrzuty ekranu (mapa jasna i ciemna, telefon, powtórka).
// Użycie: PHASER_JS=… THREE_DIR=… node lng-ui.mjs   (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`)
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } else console.log('OK   ' + msg); };
const NOISE = /GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i;

const SHIPS = {
  lngm: { re: /Moss/, L: 289.5, B: 49, spheres: 4, r: 20.1, rTol: 0.6, qty: [115000, 140000], bad: ['gdn', 'gdy', 'nyc', 'jea', 'cpt'], chipB: 'szerokość 49 m', txt: /kule/ },
  lngq: { re: /Q-Flex/, L: 315, B: 50, spheres: 4, r: 5, rTol: 0.5, qty: [185000, 210000], bad: ['ham', 'nyc', 'jea'], chipB: 'szerokość 50 m', txt: /membranowe/ },
};
for (const KEY of Object.keys(SHIPS)) for (const [name0, w, h, scheme] of [['komputer', 1440, 900, 'light'], ['komputer-ciemny', 1440, 900, 'dark'], ['telefon', 390, 760, 'light']]) {
  const C = SHIPS[KEY], name = KEY + '-' + name0;
  const { browser, page, logs } = await open({ w, h, dsf: 1, scheme, unlock: true });
  const K = (fn, arg) => page.evaluate(fn, arg);
  const pick = (key) => K((key) => { const s = document.querySelector('#selShip'); s.value = key; s.dispatchEvent(new Event('change')); }, key);

  // ---------- 1. wybór statku, wymiary, rysunek ----------
  await K(() => { const k = window.__kap; k.NPC.on = false; k.setPort('alg'); k.app.scen = k.port.scen.findIndex((x) => x.type === 'entry'); k.loadScenario(); });
  await pick(KEY);
  const s = await K(() => { const k = window.__kap, a = k.app, sh = a.ship; return { ship: a.shipKey, name: document.querySelector('#selShip').selectedOptions[0].textContent, L: sh.L, B: sh.B, T: sh.T, decor: sh.decor.map((d) => d.kind), spheres: sh.decor.filter((d) => d.kind === 'sphere').map((d) => ({ c: (d.x0 + d.x1) / 2, r: Math.min((d.x1 - d.x0) / 2 * sh.L, d.w * sh.B / 2) })), type: k.port.scen[a.scen].type, opts: [...document.querySelectorAll('#selScen option')].filter((o) => o.disabled).length, nTug: sh.spec && sh.spec.tug && sh.spec.tug.n, AL: sh.AL, errors: 0 }; });
  ok(s.ship === KEY && C.re.test(s.name) && Math.abs(s.L - C.L) < 0.1 && Math.abs(s.B - C.B) < 0.1, name + ': wybór gazowca, nazwa i wymiary ' + C.L + ' × ' + C.B + ' m (' + s.name + ', ' + s.L + ' × ' + s.B + ')');
  ok(s.type === 'entry' && s.opts === 0, name + ': zwykły statek: wszystkie scenariusze dostępne, bez przełączania na wyjście');
  ok(s.spheres.length === C.spheres && s.decor.filter((d) => d === 'bridge').length === 1, name + ': cztery kule (kopuły) i nadbudówka (' + s.decor.join(',') + ')');
  ok(s.spheres.every((p) => Math.abs(p.r - C.r) < C.rTol) && s.spheres.every((p, i) => i === 0 || p.c > s.spheres[i - 1].c), name + ': kule (kopuły) o promieniu ok. ' + C.r + ' m, rozmieszczone od rufy do dziobu (' + s.spheres.map((p) => p.r.toFixed(1)).join(', ') + ')');
  ok(s.nTug === 4, name + ': cztery holowniki');
  if (KEY === 'lngq') ok(s.decor.includes('cargo') && s.decor.includes('line'), name + ': płaski pokład zbiorników i rurociąg');
  await K(() => { const k = window.__kap; k.setHeadUp && k.setHeadUp(false); k.zoomBy && k.zoomBy(6); });
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/lng-' + name + '-mapa.png' });

  // ---------- 2. misje: ładunek LNG, nigdy w portach bez przejścia pilota ----------
  const jobs = await K((KEY) => {
    const k = window.__kap, out = []; k.Career.d.prestige = 1e18;
    for (let i = 0; i < 50; i++) { k.rerollBoard(); const b = (k.Career.d.board && k.Career.d.board.jobs) || k.Career.d.board || []; for (const j of b) if (j && j.k === KEY) out.push({ type: j.type, port: j.port, ld: j.ld, cargo: j.cargo && j.cargo.name, qty: j.cargo && j.cargo.qty, unit: j.cargo && j.cargo.unit, pay: j.pay }); }
    return out;
  }, KEY);
  console.log('  misje gazowca na tablicy:', jobs.length);
  ok(jobs.length > 3, name + ': gazowiec dostaje misje (' + jobs.length + ')');
  ok(jobs.every((j) => !C.bad.includes(j.port)), name + ': żadnej misji w portach, których pilot nie przeszedł');
  ok(jobs.filter((j) => j.ld === 'laden').every((j) => /LNG/.test(j.cargo) && j.unit === 'm³' && j.qty >= C.qty[0] && j.qty <= C.qty[1] && j.pay > 0), name + ': załadowany wiezie LNG w m³ (' + JSON.stringify(jobs.find((j) => j.ld === 'laden')) + ')');
  const started = await K((KEY) => {
    const k = window.__kap; let job = null;
    for (let i = 0; i < 100 && !job; i++) { k.rerollBoard(); const b = (k.Career.d.board && k.Career.d.board.jobs) || k.Career.d.board || []; job = b.find((j) => j && j.k === KEY && j.ld === 'laden'); }
    if (!job) return null;
    return { okStart: k.startJob(job), ship: k.app.shipKey, load: k.app.loading, type: k.port.scen[k.app.scen].type };
  }, KEY);
  ok(started && started.okStart && started.ship === KEY && started.load === 'laden', name + ': start misji gazowca (' + JSON.stringify(started) + ')');

  // ---------- 3. okno odblokowania ----------
  const ul = await K((KEY) => { const k = window.__kap, d = k.Unlocks.all().find((x) => x.id === 'ship:' + KEY); if (!d) return null; const b = d.body({ prestige: 1e300, mu: 99, career: k.Career.d }); return { title: d.title, text: b.text, chips: b.chips, art: d.art }; }, KEY);
  ok(ul && C.re.test(ul.title) && C.txt.test(ul.text) && ul.chips.some((c) => new RegExp(String(Math.round(C.L))).test(c) || /290/.test(c)) && ul.chips.includes(C.chipB), name + ': okno odblokowania: ' + (ul && (ul.title + ' | ' + ul.chips.join(', '))));
  await K((KEY) => { const k = window.__kap; k.Unlocks.skipAll && k.Unlocks.skipAll(); const d = k.Unlocks.all().find((x) => x.id === 'ship:' + KEY); const q = k.UL.buildQueue([d], { prestige: 1e300, mu: 99, career: k.Career.d }); q.forEach((c) => { c.preview = true; }); k.Unlocks.queue.push(...q); k.Unlocks.next(); }, KEY);
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + '/lng-' + name + '-okno.png' });
  await K(() => window.__kap.Unlocks.skipAll());

  // ---------- 4. powtórka 3D (tylko komputer, jasny): dobicie w Rotterdamie, kule Moss albo kopuły nad pokładem ----------
  if (name0 === 'komputer') {
    const dock = await K((KEY) => {
      const k = window.__kap, A = k.app;
      k.Career.cheat = true; k.NPC.density = 0; A.shipKey = KEY; A.loading = 'laden'; document.querySelector('#selShip').value = KEY; document.querySelector('#selLoad').value = 'laden';
      const P = k.PORTS.find((p) => p.id === 'rtm'), si = P.scen.findIndex((x) => x.id === 'entry');
      k.startPort('rtm', si); A.shipKey = KEY; A.loading = 'laden'; k.loadScenario();
      const b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + 45;
      A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]); A.s.u = 0; A.s.v = -0.1; A.s.r = 0; A.s.nu = 0.2; k.setTel(5);
      k.setTug('bow', -0.25); k.setTug('stern', -0.25); A.paused = false; A.timeScale = 1; A.windSpd = 0;
      for (let i = 0; i < 9000 && !A.contact && !A.missionDone; i++) { if (A.s.t > 12 && A.s.t < 12.2) { k.setTug('bow', 0); k.setTug('stern', 0); } A.windSpd = 0; if (A.s.t < 400) { A.s.v = -0.1; A.s.u = Math.min(A.s.u, 0); A.s.r = 0; } k.advance(0.1); }
      return { contact: A.contact && (A.contact.kind + ' ok=' + A.contact.ok), ready: k.rpReady() };
    }, KEY);
    ok(/ok=true/.test(dock.contact || '') && dock.ready, name + ': gazowiec dobija w Rotterdamie (powtarzalna próba dla powtórki 3D): ' + JSON.stringify(dock));
    await page.waitForSelector('#bnReplay', { state: 'visible', timeout: 5000 }).catch(() => {});
    await page.click('#bnReplay');
    await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 40000 });
    await page.waitForTimeout(800);
    await K(() => { const L = window.__kap.RPL; L.playing = false; L.t = 40; L.dirty = true; });
    await page.waitForTimeout(500);
    const tris = await K(() => window.__kap.RPL.ctl.stats.tris);
    ok(tris > 20000, name + ': powtórka 3D ma scenę z gazowcem (' + tris + ' trójkątów)');
    await page.screenshot({ path: OUT + '/lng-' + name + '-3d.png' });
  }

  const errs = logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !NOISE.test(l) && !/net::ERR/.test(l));
  ok(errs.length === 0, name + ': brak błędów w konsoli' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close();
}
console.log(bad ? '\n' + bad + ' BŁĘDÓW z ' + n : '\nlng-ui: ' + n + ' sprawdzeń OK');
process.exit(bad ? 1 : 0);
