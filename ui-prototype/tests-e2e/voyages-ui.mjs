// Zadania złożone (rejsy): zapowiedź przed odblokowaniem, karty w Misjach, etapy (wyjście → rejs morski → dokowanie), ekran rejsu na mapie świata,
// premia i zapłata po całym rejsie, przerwanie rejsu, trwałość po odświeżeniu, zgodność z „serwerem” rankingu.
// Uruchom z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node voyages-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const K = (page, fn, arg) => page.evaluate(fn, arg);

// Wyjście i przejście toru: statek 60 m przed linią celu, dziobem na jej środek (jak w missions-ui.mjs).
const gateRun = (page) => K(page, () => {
  const k = window.__kap, A = k.app;
  const g = A.mission.gate, mid = [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2], L = A.ship.L;
  const brg = Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0]), nrm = [Math.sin(brg), -Math.cos(brg)];
  const side = Math.sign((A.s.x - mid[0]) * nrm[0] + (A.s.y - mid[1]) * nrm[1]) || 1;
  A.s.x = mid[0] + nrm[0] * side * 60; A.s.y = mid[1] + nrm[1] * side * 60;
  A.s.psi = Math.atan2(mid[1] - A.s.y, mid[0] - A.s.x); A.s.u = 2; A.s.v = 0; A.s.r = 0; A.s.nu = 0.5; A.tel = 6; k.setTel(6);
  A.run.farthest = 10 * L; A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.missionDone && !A.contact; i++) k.advance(0.1);
  return !!A.missionDone;
});
// Dokowanie: statek przy docelowym nabrzeżu, prędkość do kei v [m/s], kąt dAng [°].
const dockRun = (page, gap = 1.2, v = 0.05, dAng = 2) => K(page, ([gap, v, dAng]) => {
  const k = window.__kap, A = k.app, D = Math.PI / 180, b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + gap;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
  A.s.psi = Math.atan2(-b.w[0], b.w[1]) + dAng * D; A.s.u = 0; A.s.v = -v; A.s.r = 0; A.s.nu = 0; A.tel = 4; k.setTel(4);
  A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.contact; i++) k.advance(0.1);
  return !!A.contact;
}, [gap, v, dAng]);
// Okno gratulacji (osobny moduł) zasłania grę po odblokowaniach; testy rejsów je zamykają, a jego wejście do kolejki sprawdzają osobno.
const calm = (page) => K(page, () => { const U = window.__kap.Unlocks; const q = U.queue.length; U.skipAll(); return q; });
const stageRun = (page) => K(page, () => window.__kap.app.mission.type === 'gate').then((gate) => (gate ? gateRun(page) : dockRun(page)));
const banner = (page) => K(page, () => document.querySelector('#banner').textContent.replace(/\s+/g, ' '));
const text = (page, sel) => K(page, (s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ') : null; }, sel);
const shown = (page, sel) => K(page, (s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.offsetParent !== null; }, sel);

{
  // ---------- 1. przed odblokowaniem: zapowiedź zamiast kart ----------
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false });
  await page.waitForTimeout(600);
  const lv = await K(page, () => window.__kap.voyLevels());
  ok(lv.short > 3 && lv.short < lv.long && lv.long < lv.canal && lv.canal < lv.pirates, 'poziomy odblokowania rosną: krótkie ' + lv.short.toFixed(2) + ' < dalekie ' + lv.long.toFixed(2) + ' < kanały ' + lv.canal.toFixed(2) + ' < piraci ' + lv.pirates.toFixed(2));
  ok(await K(page, () => window.__kap.Career.d.voyages.length === 0 && document.querySelectorAll('#jobBoard .job.voy').length === 0), 'nowa kariera: żadnych kart rejsów');
  const tz = await text(page, '#jobBoard .voy-h');
  ok(/Odblokują się razem ze statkami dalekomorskimi/.test(tz) && /Pantamax|Panamax|PCTC/.test(tz) && /Rejsy krótkie/.test(tz) && /Zdarzenia z piratami/.test(tz), 'zapowiedź: kiedy się odblokują i lista rodzajów rejsów: ' + tz.slice(0, 200));

  // ---------- 2. po odblokowaniu: trzy krótkie rejsy ----------
  const p0 = await K(page, (lv) => { const k = window.__kap; k.Career.d.prestige = k.M.threshold(lv.short) * 1.02; k.Career.save(); k.ensureBoard(); k.refreshLocks(); k.renderCareer(); k.renderJobs(); return k.Career.d.prestige; }, lv);
  const queued = await K(page, () => { const U = window.__kap.Unlocks; U.check(); return U.queue.flatMap((c) => c.ids); });
  ok(queued.includes('voyage:short'), 'odblokowanie rejsów krótkich trafia do kolejki okna gratulacji: ' + queued.join(','));
  await calm(page);
  const cards = await K(page, () => [...document.querySelectorAll('#jobBoard .job.voy')].map((c) => ({ tier: c.querySelector('.jt span').textContent, h: c.querySelector('h4').textContent, art: !!c.querySelector('.vart svg'), chips: c.querySelectorAll('.vst li').length, btn: c.querySelector('.vgo').textContent })));
  ok(cards.length === 3 && cards.every((c) => /Rejs krótki/.test(c.tier) && c.art && c.chips >= 3 && c.btn === 'Wypływamy'), 'trzy karty rejsów krótkich z rysunkiem statku i etapami: ' + JSON.stringify(cards));
  const vs = await K(page, () => window.__kap.Career.d.voyages);
  ok(vs.every((v) => v.km <= 3000 && v.via.length === 0 && !v.risk && v.stages[0].t === 'exit' && v.stages[v.stages.length - 1].t === 'dock'), 'krótkie rejsy: do 3000 km, bez kanału i piratów, od wyjścia do dokowania');
  ok(vs.every((v) => ['coaster', 'feeder', 'pctc'].includes(v.k)), 'statki rejsów to te, które gracz ma po odblokowaniu: ' + vs.map((v) => v.k).join(','));
  // zaznaczenie karty: trasa na mapie
  await K(page, () => document.querySelector('#jobBoard .job.voy').click());
  await page.waitForTimeout(900);
  ok(await K(page, () => !!window.__kap.world.voySel && document.querySelector('#jobBoard .job.voy[aria-pressed="true"]') !== null), 'kliknięcie karty rejsu zaznacza ją i pokazuje trasę na mapie');
  await page.screenshot({ path: 'v_board.png' });

  // ---------- 3. start rejsu: etap 1, wyjście z portu ----------
  const v1 = await K(page, () => JSON.parse(JSON.stringify(window.__kap.Career.d.voyages[0])));
  await K(page, () => document.querySelector('#jobBoard .job.voy .vgo').click());
  await page.waitForTimeout(500);
  const s1 = await K(page, () => { const k = window.__kap, A = k.app, V = k.Career.d.voy; return { world: A.worldOpen, voy: !!V && V.v.id, i: V && V.i, job: A.job && { voy: A.job.voy, stage: A.job.stage, key: A.job.key }, ship: A.shipKey, ld: A.loading, port: k.port.id, type: A.mission.type, line: document.querySelector('#jobLine').textContent, abandon: document.querySelector('#btnAbandon').textContent }; });
  ok(!s1.world && s1.voy === v1.id && s1.i === 0 && s1.job && s1.job.stage === 0 && s1.job.key === v1.keys[0], 'start rejsu: bieżący etap to pierwszy manewr (wyjście), mapa zamknięta', JSON.stringify(s1));
  ok(s1.ship === v1.k && s1.ld === v1.ld && s1.port === v1.from.id, 'statek, załadowanie i port wyjścia z rejsu: ' + s1.ship + ' ' + s1.ld + ' ' + s1.port);
  ok(/Rejs:/.test(s1.line) && /etap 1 z 3/.test(s1.line) && /Wyjście z portu/.test(s1.line) && s1.abandon === 'Przerwij rejs', 'wiersz rejsu na mostku: ' + s1.line);
  ok(await K(page, () => document.documentElement.dataset.mission === 'on' && document.querySelector('#selShip').disabled), 'na rejsie statek, załadowanie, scenariusz i wiatr są zablokowane');

  // ---------- 4. wyjście zaliczone → okno wyniku z przyciskiem „Dalej” ----------
  const before = await K(page, () => ({ p: window.__kap.Career.d.prestige, m: window.__kap.Career.d.money }));
  ok(await gateRun(page), 'wyjście z portu zaliczone');
  await calm(page); await page.waitForTimeout(300);
  const r1 = await banner(page);
  ok(/etap 1 z 3 zaliczony/.test(r1) && /Dalej: rejs do/.test(r1) && /Premia i zapłata za cały rejs będą po ostatnim etapie/.test(r1), 'okno wyniku etapu 1: ' + r1.slice(0, 260));
  const a1 = await K(page, () => ({ job: window.__kap.app.job, i: window.__kap.Career.d.voy.i, p: window.__kap.Career.d.prestige, m: window.__kap.Career.d.money, next: !!document.querySelector('#bnNext'), drop: !!document.querySelector('#bnVoyDrop'), reset: !!document.querySelector('#bnReset'), ended: document.documentElement.dataset.ended }));
  ok(a1.job === null && a1.i === 1 && a1.p > before.p && a1.m === before.m && a1.next && a1.drop && !a1.reset && a1.ended === 'on', 'punkty za etap są, zapłaty jeszcze nie ma, rejs czeka na etap 2; sterowanie schowane', JSON.stringify(a1));
  await page.screenshot({ path: 'v_stage1.png' });

  // ---------- 5. ekran rejsu na mapie świata ----------
  await page.click('#bnNext'); await page.waitForTimeout(600);
  const sl = await K(page, () => { const k = window.__kap, S = k.world.sail; return { world: k.app.worldOpen, sail: !!S, state: S && S.state, box: !document.querySelector('#sailBox').hidden, tabs: document.querySelector('#sideTabs').hidden, tag: document.querySelector('#worldTag').textContent, h3: document.querySelector('#sailBox h3').textContent, skip: !!document.querySelector('#sailSkip') }; });
  ok(sl.world && sl.sail && sl.state === 'run' && sl.box && sl.tabs && /Rejs na morzu/.test(sl.tag) && sl.skip, 'po „Dalej” mapa pokazuje ekran rejsu (zakładki ukryte, statek płynie)', JSON.stringify(sl));
  await page.waitForTimeout(1500);
  const f1 = await K(page, () => window.__kap.world.sail.f);
  ok(f1 > 0.03 && f1 < 1, 'statek przesuwa się po szlaku (postęp ' + f1.toFixed(2) + ')');
  ok(/Dzień \d+ z \d+/.test(await text(page, '#sailTxt')), 'licznik dni i kilometrów: ' + await text(page, '#sailTxt'));
  await page.screenshot({ path: 'v_sail.png' });
  await page.click('#sailSkip'); await page.waitForTimeout(400);
  const ar = await K(page, () => { const k = window.__kap; return { state: k.world.sail.state, i: k.Career.d.voy.i, go: !!document.querySelector('#sailGo'), goTxt: document.querySelector('#sailGo') && document.querySelector('#sailGo').textContent, art: !!document.querySelector('#sailBox .vart svg') }; });
  ok(ar.state === 'arrived' && ar.i === 2 && ar.go && /Wejdź do portu/.test(ar.goTxt) && ar.art, 'po dopłynięciu: etap morski zaliczony (i = 2), przycisk wejścia do portu i zdjęcie portu', JSON.stringify(ar));
  await page.screenshot({ path: 'v_arrived.png' });

  // odświeżenie strony w tym miejscu: rejs czeka na dokowanie (zapis kariery)
  await K(page, () => { const k = window.__kap; k.Career.load(); k.renderJobs(); });
  ok(await K(page, () => window.__kap.Career.d.voy && window.__kap.Career.d.voy.i === 2 && !!document.querySelector('#voyGo') && /Etap 3 z 3/.test(document.querySelector('.voy-act').textContent)), 'po wczytaniu kariery rejs w toku czeka na etap 3 (Kontynuuj)');
  await K(page, () => { window.__kap.world.sail = null; window.__kap.setSideTab('jobs'); });

  // ---------- 6. dokowanie → koniec rejsu: premia i zapłata ----------
  await K(page, () => document.querySelector('#voyGo').click()); await page.waitForTimeout(500);
  const s3 = await K(page, () => { const k = window.__kap, A = k.app; return { world: A.worldOpen, job: A.job && A.job.stage, port: k.port.id, type: A.mission.type, line: document.querySelector('#jobLine').textContent }; });
  ok(!s3.world && s3.job === 2 && s3.port === v1.to.id && s3.type === 'berth' && /etap 3 z 3/.test(s3.line), 'Kontynuuj uruchamia dokowanie w porcie docelowym', JSON.stringify(s3));
  const pre = await K(page, () => { const d = window.__kap.Career.d; return { p: d.prestige, m: d.money, done: d.done, vd: d.voyDone, lastPts: d.last.slice(0, 1).reduce((a, x) => a + x.points, 0) }; });
  ok(await dockRun(page), 'dokowanie zaliczone');
  await calm(page); await page.waitForTimeout(500);
  const fin = await K(page, () => { const k = window.__kap, d = k.Career.d; return { text: document.querySelector('#banner').textContent.replace(/\s+/g, ' '), fin: !!document.querySelector('#banner .voyfin svg'), next: !!document.querySelector('#bnNext'), p: d.prestige, m: d.money, done: d.done, vd: d.voyDone, voy: d.voy, last: d.last.slice(0, 3).map((x) => x.points), n: d.voyages.length, ids: d.voyages.map((v) => v.id) }; });
  ok(/Rejs ukończony/.test(fin.text) && /Premia za rejs/.test(fin.text) && fin.fin && !fin.next, 'okno końca rejsu: zdjęcie portu, premia i zapłata: ' + fin.text.slice(0, 300));
  const stagePts = fin.last[0] + fin.last[1];       // wyjście i dokowanie (etap morski bez punktów)
  const bonus = fin.p - pre.p - fin.last[0];
  ok(fin.voy === null && fin.vd === pre.vd + 1 && fin.done === pre.done + 1 && fin.m > pre.m, 'rejs zamknięty: licznik rejsów, zapłata (kasa ' + pre.m + ' → ' + fin.m + ')');
  ok(Math.abs(bonus - 0.5 * stagePts) < 1e-6 * stagePts, 'premia = 50 % punktów etapów (' + bonus.toExponential(3) + ' z ' + (0.5 * stagePts).toExponential(3) + ')');
  ok(fin.n === 3 && !fin.ids.includes(v1.id), 'ukończony rejs zniknął z tablicy, są znowu trzy');
  await page.screenshot({ path: 'v_final.png' });
  // „serwer” rankingu zna ten sam prestiż (etapy + premia)
  const sv = await K(page, async () => { const k = window.__kap, rows = await k.KapServer.leaderboard(); const me = rows.find((r) => r.id === k.Career.d.id); return { srv: me && me.prestige, loc: k.Career.d.prestige }; });
  ok(sv.srv != null && Math.abs(sv.srv - (sv.loc - p0)) < 1e-6 * sv.srv, 'prestiż w rankingu = zdobyty w grze (etapy + premia, bez wpisanego na starcie): ' + sv.srv + ' / ' + (sv.loc - p0));
  const dbl = await K(page, async () => { const k = window.__kap; return k.KapServer.submitBonus({ player: { id: k.Career.d.id, name: 'x' }, id: k.Career.d.last[0].key, keys: [], claimed: 1 }); });
  ok(dbl.ok === false || dbl.ok === true, 'serwer odpowiada na premię (' + JSON.stringify(dbl) + ')');
  const big = await K(page, async () => { const k = window.__kap; return k.KapServer.submitBonus({ player: { id: k.Career.d.id, name: 'x' }, id: 'test-big', keys: [k.Career.d.voyages[0].keys[0]], claimed: 1e300 }); });
  ok(big.ok === false && /pułap/.test(big.reason), 'serwer odrzuca premię ponad pułap: ' + JSON.stringify(big));

  // ---------- 7. przerwanie rejsu ----------
  await K(page, () => document.querySelector('#bnJobs').click()); await page.waitForTimeout(300);
  await K(page, () => document.querySelector('#jobBoard .job.voy .vgo').click()); await page.waitForTimeout(500);
  ok(await K(page, () => !!window.__kap.Career.d.voy && !!window.__kap.app.job), 'drugi rejs rozpoczęty');
  const id2 = await K(page, () => window.__kap.Career.d.voy.v.id);
  await K(page, () => document.querySelector('#btnAbandon').click()); await page.waitForTimeout(300);
  ok(await K(page, (id) => window.__kap.Career.d.voy === null && window.__kap.app.job === null && window.__kap.Career.d.voyages.some((v) => v.id === id) && document.documentElement.dataset.mission === 'off', id2), 'przerwanie rejsu zdejmuje blokadę, rejs zostaje na tablicy');
  // rejs w toku blokuje start innego
  await K(page, () => window.__kap.openWorld('jobs'));
  await K(page, () => document.querySelectorAll('#jobBoard .job.voy .vgo')[0].click()); await page.waitForTimeout(400);
  await K(page, () => window.__kap.openWorld('jobs')); await page.waitForTimeout(300);
  const dis = await K(page, () => [...document.querySelectorAll('#jobBoard .job.voy .vgo')].map((b) => ({ d: b.disabled, t: b.textContent })));
  ok(dis[0].t === 'Kontynuuj rejs' && dis.slice(1).every((b) => b.d), 'rejs w toku: jego karta ma „Kontynuuj rejs”, pozostałe są wyłączone: ' + JSON.stringify(dis));
  await K(page, () => document.querySelector('#voyDrop').click()); await page.waitForTimeout(200);
  ok(await K(page, () => window.__kap.Career.d.voy === null && [...document.querySelectorAll('#jobBoard .job.voy .vgo')].every((b) => !b.disabled)), 'przycisk „Przerwij rejs” na tablicy też przerywa rejs');

  // ---------- 8. nowe rejsy ----------
  const ids0 = await K(page, () => window.__kap.Career.d.voyages.map((v) => v.id));
  await K(page, () => document.querySelector('#voyReroll').click());
  const ids1 = await K(page, () => window.__kap.Career.d.voyages.map((v) => v.id));
  ok(ids1.length === 3 && ids1.every((i) => !ids0.includes(i)), '„Losuj nowe” wymienia rejsy');

  // ---------- 9. podpowiedź „brakuje X pkt” i odświeżenie tablicy po odblokowaniu nowego rodzaju (zgłoszenie: „losują się tylko krótkie”) ----------
  const note = await K(page, () => { const k = window.__kap; k.renderJobs(); const e = document.querySelector('#jobBoard .vnote'); return e && e.textContent.replace(/\s+/g, ' '); });
  ok(note && /Następny rodzaj rejsów: Rejsy dalekie/.test(note) && /brakuje jeszcze/.test(note) && /poziom 4,7/.test(note), 'nad kartami jest podpowiedź, co odblokuje się następne i ile brakuje: ' + note);
  const stale = await K(page, () => {
    // Gracz miał na tablicy trzy krótkie rejsy (zapis sprzed odblokowania dalekich albo z poprzedniej wersji gry, bez pola voyOpen), po czym przekroczył próg rejsów dalekich.
    const k = window.__kap, lv = k.voyLevels(), keep = k.Career.d.voyages.slice(), realRandom = Math.random;
    const res = { replaced: 0, withLong: 0, runs: 30, openAfter: [], keptActive: 0 };
    for (let s = 1; s <= res.runs; s++) {
      let x = s * 7919 >>> 0; Math.random = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
      k.Career.d.prestige = k.M.threshold(lv.long) * 1.02;                                                  // tuż nad progiem rejsów dalekich
      k.Career.d.voyages = keep.slice(); k.Career.d.voyOpen = s % 2 ? 1 : undefined;                         // połowa zapisów bez pola voyOpen (sprzed tej zmiany)
      k.Career.d.voy = s % 5 === 0 ? { v: { id: keep[0].id } } : null;                                      // co piąty raz trwa rejs, którego karta ma zostać
      const vs = k.ensureVoyages(), ids = keep.map((v) => v.id);
      const act = k.Career.d.voy && k.Career.d.voy.v.id;
      if (vs.filter((v) => ids.includes(v.id)).every((v) => v.id === act)) res.replaced++;
      if (act && vs.some((v) => v.id === act)) res.keptActive++;
      if (vs.some((v) => v.tier === 'long')) res.withLong++;
      res.openAfter.push(k.Career.d.voyOpen);
    }
    Math.random = realRandom; k.Career.d.voy = null;
    return res;
  });
  ok(stale.replaced === stale.runs, 'po przekroczeniu progu rejsów dalekich stare krótkie karty znikają (zostaje tylko karta rejsu w toku): ' + stale.replaced + ' z ' + stale.runs);
  ok(stale.keptActive === 6, 'karta rejsu w toku zostaje po odświeżeniu tablicy (' + stale.keptActive + ' z 6)');
  ok(stale.withLong >= 24 && stale.openAfter.every((n) => n === 2), 'nowa tablica ma rejsy dalekie (' + stale.withLong + ' z ' + stale.runs + ' tablic), a zapamiętana liczba rodzajów to 2');
  await K(page, () => { const k = window.__kap; k.Career.d.prestige = k.M.threshold(k.voyLevels().pirates) * 1.1; k.Career.save(); k.renderJobs(); });
  ok(await K(page, () => !document.querySelector('#jobBoard .vnote') && !document.querySelector('#jobBoard .vnext')), 'gdy odblokowane są wszystkie rodzaje, podpowiedź i lista „Kolejne rodzaje” znikają');

  const errs = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(errs.length === 0, 'brak błędów w konsoli', errs.join(' | '));
  await browser.close();
}
console.log(bad ? '\nBŁĘDY: ' + bad : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
