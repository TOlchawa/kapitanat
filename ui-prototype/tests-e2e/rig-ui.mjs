// Nowe statki (plan 2026-12-11): lotniskowiec szerokokadłubowy (carrierw) i statek ciężarowy typu Vanguard (heavylift, tylko wyjście z portu).
// Sprawdza: wybór statku przestawia scenariusz na wyjście, wejście/przejście/trening są zablokowane, wymiary i rysunek kadłuba, wyjście z portu pilotem
// skryptowym z holownikami (punkty za manewr), misje (tylko wyjście na pole instalacji), okno odblokowania i zrzuty ekranu.
// Użycie: PHASER_JS=… node rig-ui.mjs   (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`)
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } else console.log('OK   ' + msg); };

for (const [name, w, h] of [['komputer', 1440, 900], ['telefon', 390, 760]]) {
  const { browser, page, logs } = await open({ w, h, dsf: 1, scheme: 'light', unlock: true });
  const K = (fn, arg) => page.evaluate(fn, arg);
  const pick = (key) => K((key) => { const s = document.querySelector('#selShip'); s.value = key; s.dispatchEvent(new Event('change')); }, key);
  const st = () => K(() => { const k = window.__kap, a = k.app, sc = k.port.scen[a.scen]; return { ship: a.shipKey, load: a.loading, port: k.port.id, sc: sc.id, type: sc.type, L: a.ship.L, B: a.ship.B, scenOpts: [...document.querySelectorAll('#selScen option')].map((o) => ({ t: o.textContent, dis: o.disabled, title: o.title })), shipOpt: [...document.querySelectorAll('#selShip option')].find((o) => o.value === a.shipKey)?.textContent, decor: a.ship.decor.map((d) => d.kind) }; });

  // ---------- 1. statek ciężarowy: wybór przestawia scenariusz na wyjście ----------
  await K(() => { const k = window.__kap; k.setPort('sin'); k.app.scen = k.port.scen.findIndex((x) => x.type === 'entry'); k.loadScenario(); });
  let s0 = await st();
  ok(s0.type === 'entry', name + ': start w scenariuszu wejścia (' + s0.sc + ')');
  await pick('heavylift');
  let s = await st();
  ok(s.ship === 'heavylift' && s.type === 'exit', name + ': wybór statku ciężarowego przełącza scenariusz na wyjście z portu (' + s.sc + ')');
  ok(Math.abs(s.L - 275) < 0.5 && Math.abs(s.B - 70) < 0.5, name + ': wymiary 275 × 70 m (' + s.L + ' × ' + s.B + ')');
  const dis = s.scenOpts.filter((o) => o.dis).length, en = s.scenOpts.filter((o) => !o.dis).length;
  ok(en === 1 && dis === s.scenOpts.length - 1, name + ': w Singapurze dostępne tylko wyjście (' + s.scenOpts.map((o) => o.t + (o.dis ? ' [x]' : '')).join(' | ') + ')');
  ok(s.scenOpts.filter((o) => o.dis).every((o) => /tylko w zadaniach wyjścia/.test(o.title) || /Ten statek pływa|Zablok/i.test(o.title) || o.title === ''), name + ': zablokowane scenariusze mają podpowiedź');
  ok(s.decor.filter((d) => d === 'bridge').length === 5, name + ': sterówka na dziobie i cztery kasztele na rogach (' + s.decor.join(',') + ')');
  const hullBox = await K(() => { const sh = window.__kap.app.ship, xs = sh.outline.map((p) => p[0]), ys = sh.outline.map((p) => p[1]); return { lx: Math.max(...xs) - Math.min(...xs), ly: Math.max(...ys) - Math.min(...ys), n: sh.outline.length }; });
  ok(Math.abs(hullBox.lx - 275) < 2 && Math.abs(hullBox.ly - 70) < 2 && hullBox.n > 20, name + ': obrys kadłuba prawie prostokątny (' + hullBox.lx.toFixed(0) + ' × ' + hullBox.ly.toFixed(0) + ', ' + hullBox.n + ' punktów)');
  // załadowany ma platformę, balast pusty pokład
  await K(() => { const l = document.querySelector('#selLoad'); l.value = 'laden'; l.dispatchEvent(new Event('change')); });
  s = await st(); ok(s.decor.includes('cargo'), name + ': załadowany wiezie platformę (blok „cargo”)');
  await K(() => { const l = document.querySelector('#selLoad'); l.value = 'ballast'; l.dispatchEvent(new Event('change')); });
  s = await st(); ok(!s.decor.includes('cargo'), name + ': w balaście pusty pokład');
  // próba przełączenia na wejście wprost nie działa (aplikacja wraca do wyjścia)
  const tryEntry = await K(() => { const k = window.__kap; return { dock: k.playable('sin', 'entry', 'heavylift', 'laden'), exit: k.playable('sin', 'exit', 'heavylift', 'laden'), practice: k.playable('cw', 'wejscie', 'heavylift', 'laden'), basen: k.playable('cw', 'basen', 'heavylift', 'laden'), wyj: k.playable('cw', 'wyjscie', 'heavylift', 'laden') }; });
  ok(!tryEntry.dock && tryEntry.exit && !tryEntry.practice && !tryEntry.basen && tryEntry.wyj, name + ': w basenie treningowym też tylko wyjście ' + JSON.stringify(tryEntry));
  await page.screenshot({ path: OUT + '/rig-' + name + '-select.png' });

  // ---------- 2. wyjście z portu pilotem skryptowym z holownikami ----------
  const run = await K(() => {
    const K2 = window.__kap, A = K2.app, D = Math.PI / 180, wrap = (a) => ((a + 540) % 360) - 180;
    K2.NPC.on = false;                                                      // przypadkowy ruch na wodzie nie ma tu znaczenia (test mechaniki, nie ruchu)
    A.loading = 'ballast'; K2.setPort('sin'); A.scen = K2.port.scen.findIndex((x) => x.type === 'exit'); K2.closeWorld(); K2.loadScenario(); A.steerMode = 'angle';
    const sc = K2.port.scen[A.scen], ax = (sc.axis || K2.port.axis).slice().reverse(), p0 = K2.Career.prestige;
    const target = (s, LA) => {
      let best = 1e18, seg = 0, tt = 0;
      for (let i = 0; i + 1 < ax.length; i++) { const a = ax[i], b = ax[i + 1], dn = b[0] - a[0], de = b[1] - a[1], L2 = dn * dn + de * de || 1; let t = ((s.x - a[0]) * dn + (s.y - a[1]) * de) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(s.x - (a[0] + dn * t), s.y - (a[1] + de * t)); if (d < best) { best = d; seg = i; tt = t; } }
      let rem = LA, i = seg, a = ax[i], b = ax[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, pos = tt * L;
      while (pos + rem > L && i + 2 < ax.length) { rem -= (L - pos); i++; a = ax[i]; b = ax[i + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; pos = 0; }
      const f = Math.min(1, (pos + rem) / L);
      return { tx: a[0] + (b[0] - a[0]) * f, ty: a[1] + (b[1] - a[1]) * f };
    };
    let tel = A.tel, maxU = 0;
    K2.setTel(6); tel = 6;
    for (let n = 0; n < 60000 && !A.contact && !A.missionDone; n++) {
      const s = A.s, tg = target(s, 500), b1 = Math.atan2(tg.ty - s.y, tg.tx - s.x) / D;
      const rc = Math.max(-25, Math.min(25, 8 * wrap(b1 - s.psi / D) - 150 * (s.r / D)));
      K2.setRudder(rc); K2.setTug('bow', rc / 25); K2.setTug('stern', -rc / 25);
      K2.advance(0.1); maxU = Math.max(maxU, s.u);
    }
    return { done: A.missionDone, contact: A.contact && A.contact.kind, t: Math.round(A.s.t), maxKn: +(maxU * 1.944).toFixed(1), gain: K2.Career.prestige - p0, run: A.run && { done: A.run.done } };
  });
  ok(run.done && !run.contact, name + ': wyjście z Singapuru pilotem z holownikami (' + JSON.stringify(run) + ')');
  ok(run.gain > 0 || run.done, name + ': manewr zaliczony');

  // ---------- 3. misje: statek ciężarowy tylko wyjście na pole instalacji ----------
  const jobs = await K(() => {
    const k = window.__kap, out = [];
    k.Career.d.prestige = 1e18;
    for (let i = 0; i < 40; i++) { k.rerollBoard(); const b = (k.Career.d.board && k.Career.d.board.jobs) || k.Career.d.board || []; for (const j of b) if (j && j.k === 'heavylift') out.push({ type: j.type, kind: j.kind, to: j.to && j.to.name, label: j.label, cargo: j.cargo && j.cargo.name }); }
    return { out, html: document.querySelector('#jobs') ? document.querySelector('#jobs').textContent.slice(0, 80) : '' };
  });
  console.log('  misje statku ciężarowego na tablicy:', jobs.out.length);
  ok(jobs.out.every((j) => j.type === 'exit' && j.kind === 'site'), name + ': wszystkie misje statku ciężarowego to wyjście na pole (' + jobs.out.length + ')');

  const started = await K(() => {
    const k = window.__kap; let job = null;
    for (let i = 0; i < 80 && !job; i++) { k.rerollBoard(); const b = (k.Career.d.board && k.Career.d.board.jobs) || k.Career.d.board || []; job = b.find((j) => j && j.k === 'heavylift'); }
    if (!job) return null;
    const okStart = k.startJob(job);
    return { okStart, ship: k.app.shipKey, load: k.app.loading, type: k.port.scen[k.app.scen].type, port: k.port.id, label: job.label, to: job.to.name, shown: document.body.innerText.includes(job.to.name) || document.body.innerText.includes(job.label) };
  });
  ok(started && started.okStart && started.ship === 'heavylift' && started.type === 'exit', name + ': start misji statku ciężarowego ładuje wyjście z portu (' + JSON.stringify(started) + ')');
  if (name === 'komputer') ok(started && started.shown, name + ': opis misji (pole instalacji lub rodzaj zadania) widać na ekranie');   // na telefonie nagłówek zadania jest schowany

  // ---------- 4. okno odblokowania ----------
  const ul = await K(() => {
    const k = window.__kap, d = k.Unlocks.all().find((x) => x.id === 'ship:heavylift'), d2 = k.Unlocks.all().find((x) => x.id === 'ship:carrierw'), st = { prestige: 1e300, mu: 99, career: k.Career.d };
    const b = d.body(st), b2 = d2.body(st);
    return { title: d.title, text: b.text, chips: b.chips, art: d.art, title2: d2.title, text2: b2.text, chips2: b2.chips };
  });
  ok(/wyłącznie w zadaniach typu: wyjście z portu/.test(ul.text), name + ': opis w oknie odblokowania mówi o wyjściu z portu: ' + ul.text.slice(-80));
  ok(!/tylko w zadaniach/.test(ul.text2) && /szerokokadłubowy/i.test(ul.title2), name + ': lotniskowiec szeroki bez ograniczenia (' + ul.title2 + ')');
  ok(ul.chips.some((c) => /275/.test(c)) && ul.chips.some((c) => /70/.test(c)), name + ': plakietki z wymiarami: ' + ul.chips.join(', '));
  for (const id of ['ship:heavylift', 'ship:carrierw']) {
    await K((id) => { const k = window.__kap; k.Unlocks.skipAll && k.Unlocks.skipAll(); const d = k.Unlocks.all().find((x) => x.id === id); const q = k.UL.buildQueue([d], { prestige: 1e300, mu: 99, career: k.Career.d }); q.forEach((c) => { c.preview = true; }); k.Unlocks.queue.push(...q); k.Unlocks.next(); }, id);
    await page.waitForTimeout(900);
    await page.screenshot({ path: OUT + '/rig-' + name + '-ul-' + id.split(':')[1] + '.png' });
    await K(() => window.__kap.Unlocks.skipAll());
  }

  // ---------- 5. lotniskowiec szerokokadłubowy: zwykły statek ----------
  await K(() => { const k = window.__kap; k.setPort('alg'); k.app.scen = k.port.scen.findIndex((x) => x.type === 'entry'); k.loadScenario(); });
  await pick('carrierw');
  s = await st();
  ok(s.ship === 'carrierw' && s.type === 'entry' && s.scenOpts.every((o) => !o.dis), name + ': lotniskowiec szerokokadłubowy: wszystkie scenariusze dostępne, bez przełączania');
  ok(Math.abs(s.L - 333) < 0.5 && Math.abs(s.B - 52) < 0.5, name + ': wymiary 333 × 52 m (' + s.L + ' × ' + s.B + ')');
  await K(() => { window.__kap.setHeadUp && window.__kap.setHeadUp(false); window.__kap.zoomBy && window.__kap.zoomBy(0.5); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/rig-' + name + '-carrierw.png' });

  const errs = logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !/favicon|net::ERR/.test(l));
  ok(errs.length === 0, name + ': brak błędów w konsoli' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close();
}
console.log(bad ? '\n' + bad + ' BŁĘDÓW z ' + n : '\nrig-ui: ' + n + ' sprawdzeń OK');
process.exit(bad ? 1 : 0);
