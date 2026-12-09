// Ruch na wodzie: jednostki NPC (statki, holowniki, kutry, motorówki, jachty) i ślady piany (2026-12-03).
// Sprawdza: silnik (świat zaludniony od startu, jednostki z celami: cumowanie i wyjście z portu, nic nie pojawia się ani nie znika w kadrze, brak wjazdów na ląd i statki stojące,
// brak nakładania się NPC, odstęp od stojącego gracza, wydajność kroku, limit naraz),
// twardą kolizję z NPC (baner, koniec próby), cofanie czasu (NPC wracają do stanu z migawki), niezależność toru statku gracza od NPC (punktacja liczy się z dziennika nastaw),
// zasięg śladu zależny od zoomu (znika z dużej odległości, w pikselach), wygląd normalny i uproszczony (sylwetki i światła), przełączniki J i L (zapamiętanie, ukrywanie w trybie samej mapy),
// układ przycisków na telefonie 360×654 i 704×285.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node npc-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /GL Driver|GPU stall|Failed to load resource|willReadFrequently|ERR_FAILED/.test(l);

// ---------- 1. silnik: symulacja kilku portów ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true });
  let mooredAll = 0;
  for (const port of ['gdy', 'ham', 'rtm', 'nyc']) {
    const r = await page.evaluate(async ([port, secs]) => {
      const K = window.__kap;
      K.NPC.seed = 0x2468ace | 0;                                                // ten sam los przy każdym uruchomieniu testu
      K.setPort(port); K.app.scen = 0; K.app.shipKey = 'kuter'; K.app.loading = 'ballast'; K.loadScenario(); K.closeWorld();
      K.app.s.u = 0; K.setNu(0); K.app.timeScale = 10; K.app.paused = false; if (K.view) K.view.fitT = performance.now() - 5000;
      const n0 = K.NPC.list.length, moored0 = K.NPC.list.filter((q) => q.mode === 'moor').length, faded0 = K.NPC.list.filter((q) => q.a < 0.99).length;
      let maxN = 0, minGap = 1e9, ground = 0, over = 0, hits = 0, frames = 0, worst = 0, popIn = 0, popOut = 0, fadeView = 0;
      const prev = new Map(K.NPC.list.map((q) => [q.id, { x: q.x, y: q.y, L: q.L, fo: q.fo }]));
      for (let i = 0; i < secs * 10 / 6; i++) {
        const a = performance.now(); K.app.contact = null; K.advance(0.1); worst = Math.max(worst, performance.now() - a); frames++;
        const L = K.NPC.list; maxN = Math.max(maxN, L.filter((q) => !q.fo).length);
        const now = new Set(L.map((q) => q.id));
        for (const q of L) if (!prev.has(q.id) && K.npcSeen(q.x, q.y, q.L)) popIn++;               // nowa jednostka od razu w kadrze = „pojawiła się z nikąd”
        for (const [id, o] of prev) if (!now.has(id)) { if (K.npcSeen(o.x, o.y, -50)) { if (o.fo) fadeView++; else popOut++; } }   // zniknięcie w kadrze (środek jednostki w okręgu opisanym na kadrze; bez wyblaknięcia)
        prev.clear(); for (const q of L) prev.set(q.id, { x: q.x, y: q.y, L: q.L, fo: q.fo });
        for (const q of L) {
          const c = Math.cos(q.psi), s = Math.sin(q.psi);
          for (const [bx, by] of [[0, 0], [q.L * 0.5, 0], [-q.L * 0.5, 0], [0, q.B * 0.5], [0, -q.B * 0.5]]) { if (K.landKind(q.x + bx * c - by * s, q.y + bx * s + by * c)) { ground++; break; } }
          minGap = Math.min(minGap, Math.hypot(q.x - K.app.s.x, q.y - K.app.s.y) - (q.L + K.app.ship.L) / 2);
        }
        const hp = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.5, 0.4], [-0.5, 0.4], [0.5, -0.4], [-0.5, -0.4]];
        const inside = (P, Q) => { const c = Math.cos(P.psi), s = Math.sin(P.psi); for (const [fx, fy] of hp) { const bx = fx * P.L * 0.9, by = fy * P.B * 0.8, n = P.x + bx * c - by * s, e = P.y + bx * s + by * c, dn = n - Q.x, de = e - Q.y, qx = dn * Math.cos(Q.psi) + de * Math.sin(Q.psi), qy = -dn * Math.sin(Q.psi) + de * Math.cos(Q.psi); if (Math.abs(qx) < Q.L / 2 && Math.abs(qy) < Q.B / 2) return true; } return false; };
        let ov1 = false; for (let a2 = 0; a2 < L.length && !ov1; a2++) for (let b = a2 + 1; b < L.length; b++) { const A = L[a2], B = L[b]; if (Math.hypot(A.x - B.x, A.y - B.y) < 0.5 * (A.L + B.L) + 5 && (inside(A, B) || inside(B, A))) { ov1 = true; break; } }       // kadłuby (prostokąty) nachodzą na siebie
        if (ov1) over++;
        if (K.npcHit(K.app.ship, K.app.s)) hits++;
      }
      return { n0, moored0, faded0, maxN, minGap: Math.round(minGap), ground, over, hits, frames, worst: +worst.toFixed(1), spawn: K.NPC.stat.spawn, dock: K.NPC.stat.dock, depart: K.NPC.stat.depart, stuck: K.NPC.stat.stuck, popIn, popOut, fadeView };
    }, [port, 900]);
    console.log(port, JSON.stringify(r));
    ok(r.n0 >= 5 && r.faded0 === 0, `${port}: świat jest zaludniony od wczytania (${r.n0} jednostek, żadna nie wyłania się stopniowo)`);
    ok(r.n0 - r.moored0 >= 1, `${port}: na starcie część płynie (${r.n0 - r.moored0}), a ${r.moored0} stoi przy nabrzeżu lub na kotwicy`);
    mooredAll += r.moored0;
    ok(r.maxN <= 9, `${port}: naraz nie więcej niż 9 jednostek w ustawieniu średnim (${r.maxN})`);
    ok(r.dock + r.depart >= 2, `${port}: jednostki mają cele: w 15 minutach ${r.dock} zacumowań i ${r.depart} wyjść z portu`);
    ok(r.popIn === 0 && r.popOut === 0 && r.fadeView <= 1, `${port}: nic nie pojawia się ani nie znika w kadrze (z nikąd ${r.popIn}, w nic ${r.popOut}, wyblaknięć w kadrze ${r.fadeView})`);
    ok(r.ground === 0, `${port}: żadna jednostka nie wjechała na ląd ani statek stojący (${r.ground} klatek)`);
    ok(r.over <= r.frames * 0.04, `${port}: kadłuby jednostek rzadko nachodzą na siebie (drobne łódki mijają duże statki tuż przy burcie) (${r.over} z ${r.frames} klatek)`);
    ok(r.hits === 0 && r.minGap > 5, `${port}: stojący gracz nie został uderzony, najmniejszy odstęp ${r.minGap} m`);
    ok(r.worst < 80, `${port}: najdłuższy krok symulacji z NPC ${r.worst} ms (limit 80)`);
  }
  ok(mooredAll >= 3, `w czterech portach na starcie stoi łącznie ${mooredAll} jednostek przy nabrzeżu lub na kotwicy`);
  // początek: przy większym ruchu świat ma więcej jednostek, a po wyłączeniu nic nie zostaje
  const dn = await page.evaluate(() => { const K = window.__kap, out = {}; K.NPC.seed = 5; K.setPort('gdy'); K.app.scen = 0; K.loadScenario(); K.closeWorld(); for (const d of [1, 2, 3]) { K.setTraffic(d, false); out[d] = K.NPC.list.filter((q) => !q.fo).length; } return out; });
  ok(dn[1] >= 2 && dn[1] < dn[2] && dn[2] <= dn[3] && dn[3] <= 14, `ilość ruchu: mały ${dn[1]}, średni ${dn[2]}, duży ${dn[3]} jednostek (do 14)`, JSON.stringify(dn));
  // brak ruchu w basenie ćwiczebnym i na morzu
  for (const port of ['cw', 'sea']) {
    const n = await page.evaluate(async (port) => { const K = window.__kap; K.setPort(port); K.app.scen = 0; K.loadScenario(); K.app.paused = false; K.app.timeScale = 10; for (let i = 0; i < 200; i++) K.advance(0.1); return K.NPC.list.length; }, port);
    ok(n === 0, `port „${port}”: bez ruchu NPC (${n})`);
  }
  ok(!logs.filter((l) => !noise(l)).length, 'silnik: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

// ---------- 2. kolizja, cofanie, niezależność od gracza ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true });
  const prep = () => page.evaluate(() => {
    const K = window.__kap; K.setPort('gdy'); K.app.scen = 0; K.app.shipKey = 'kuter'; K.app.loading = 'ballast'; K.loadScenario(); K.closeWorld();
    K.NPC.manual = true; K.NPC.list.length = 0; K.app.paused = false; K.app.timeScale = 1; K.app.contact = null;
  });
  await prep();
  // 2a. NPC daleko: bez kolizji; NPC w kadłubie gracza: twarda kolizja z banerem
  const far = await page.evaluate(() => {
    const K = window.__kap, s = K.app.s;
    K.npcSpawnAt({ cls: 'kuter', g: 'fish', L: 20, B: 5.6, x: s.x + 200, y: s.y + 200, psi: 0, vc: 0, u0: 0, variant: 1, route: [[s.x + 200, s.y + 200], [s.x + 200, s.y + 600]] });
    for (let i = 0; i < 20; i++) K.advance(0.1);
    return { hit: !!K.npcHit(K.app.ship, K.app.s), ended: document.documentElement.dataset.ended };
  });
  ok(!far.hit && far.ended !== 'on', 'NPC 280 m od statku nie wywołuje kolizji');
  const col = await page.evaluate(() => {
    const K = window.__kap, s = K.app.s;
    K.npcSpawnAt({ cls: 'kuter', g: 'fish', L: 20, B: 5.6, x: s.x + 0.2 * K.app.ship.L * Math.cos(s.psi), y: s.y + 0.2 * K.app.ship.L * Math.sin(s.psi), psi: s.psi + 1.2, vc: 0, u0: 0, variant: 2, route: [[s.x, s.y], [s.x + 300, s.y]] });
    const h = K.npcHit(K.app.ship, K.app.s); K.advance(0.1);
    return { kind: h && h.kind, mover: h && h.mover, ended: document.documentElement.dataset.ended, banner: document.querySelector('#banner').textContent, hidden: document.querySelector('#banner').hidden };
  });
  ok(col.kind === 'vessel' && col.mover, 'npcHit: kolizja z jednostką w ruchu (kind vessel, mover)');
  ok(col.ended === 'on' && !col.hidden && /Kolizja z inną jednostką/.test(col.banner), 'twarda kolizja z NPC kończy próbę i pokazuje baner „Kolizja z inną jednostką”', col.banner.slice(0, 80));
  // 2b. cofanie czasu: jednostki wracają do stanu z migawki (świat zaludniony od wczytania, z dobiciami i wyjściami w trakcie)
  const rw = await page.evaluate(() => {
    const K = window.__kap; K.NPC.manual = false; K.NPC.seed = 0x777 | 0; K.setPort('gdy'); K.app.scen = 0; K.app.shipKey = 'kuter'; K.app.loading = 'ballast'; K.loadScenario(); K.closeWorld();
    K.NPC.manual = false; K.app.paused = false; K.app.contact = null; K.app.s.u = 0; K.setNu(0); K.app.timeScale = 10; if (K.view) K.view.fitT = performance.now() - 5000;
    const rec = new Map();
    const take = () => rec.set(Math.round(K.app.s.t), K.NPC.list.map((q) => [q.id, q.x, q.y, q.psi]));
    for (let i = 0; i < 100; i++) { K.app.contact = null; K.advance(0.1); take(); }
    const t1 = K.app.s.t, n1 = K.NPC.list.length, before = K.NPC.list.map((q) => [q.id, q.x, q.y]);
    let idx = -1; for (let i = K.app.history.length - 1; i >= 0; i--) if (K.app.history[i].t <= t1 - 15) { idx = i; break; }
    const ref = K.app.history[idx].npc.list.map((q) => [q.id, q.x, q.y]);
    K.rewind(15);
    const t2 = K.app.s.t, after = K.NPC.list.map((q) => [q.id, q.x, q.y]);
    const cmp = (A, B) => { if (A.length !== B.length) return 999; let m = 0; for (const a of A) { const b = B.find((r) => r[0] === a[0]); if (!b) return 999; m = Math.max(m, Math.hypot(a[1] - b[1], a[2] - b[2])); } return m; };
    const maxd = cmp(after, ref);
    for (let i = 0; i < 150; i++) { K.app.contact = null; K.advance(0.1); if (K.app.s.t >= t1) break; }       // ponowny bieg do tej samej chwili: ten sam los (generator zapisany w migawce)
    const replay = cmp(K.NPC.list.map((q) => [q.id, q.x, q.y]), before);
    return { t1: Math.round(t1), t2: Math.round(t2), n1, n2: after.length, same: maxd < 999, maxd: +maxd.toFixed(2), replay: +replay.toFixed(1), tail: K.NPC.list.length };
  });
  ok(rw.n1 >= 5, `w chwili cofania na wodzie jest ruch (${rw.n1} jednostek)`);
  ok(rw.t2 <= rw.t1 - 14, `Cofnij 15 s cofa zegar (${rw.t1} → ${rw.t2} s)`);
  ok(rw.same && rw.maxd < 0.01, `po cofnięciu jednostki są dokładnie tam, gdzie były w migawce (${rw.n2} jednostek, przesunięcie ${rw.maxd} m)`);
  ok(rw.replay < 6, `ponowny bieg po cofnięciu daje ten sam ruch jednostek (rozbieżność ${rw.replay} m po 15 s)`);
  // 2c. tor statku gracza nie zależy od ruchu na wodzie (punktacja liczy się z dziennika nastaw)
  const run = (dens) => page.evaluate((dens) => {
    const K = window.__kap; K.setPort('gdy'); K.app.scen = 0; K.app.shipKey = 'kuter'; K.app.loading = 'ballast'; K.loadScenario(); K.closeWorld();
    K.setTraffic(dens, false); K.NPC.manual = false; K.NPC.rng = 0x55 | 0; K.app.paused = false; K.app.timeScale = 10; K.app.windSpd = 0; K.setNu(0.5);
    for (let i = 0; i < 120; i++) { K.app.contact = null; if (i === 30) K.setRudder(10); if (i === 70) K.setRudder(-6); K.advance(0.1); }
    const s = K.app.s; return [s.x, s.y, s.psi, s.u, s.t];
  }, dens);
  const r0 = await run(0), r3 = await run(3);
  ok(JSON.stringify(r0) === JSON.stringify(r3), 'tor statku gracza jest identyczny z ruchem wyłączonym i dużym', JSON.stringify([r0, r3]));
  ok(!logs.filter((l) => !noise(l)).length, 'kolizja i cofanie: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

// ---------- 3. przełączniki, zapamiętanie, pomoc ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true });
  await page.evaluate(() => { const K = window.__kap; K.setPort('gdy'); K.app.scen = 0; K.loadScenario(); K.closeWorld(); try { localStorage.removeItem('kap.traffic'); localStorage.removeItem('kap.trafficLook'); } catch (e) { /* */ } });
  const st = () => page.evaluate(() => { const K = window.__kap, b = document.querySelector('#btnTraffic'), l = document.querySelector('#btnTrafficLook'); return { d: K.NPC.density, lv: b.dataset.lv, pressed: b.getAttribute('aria-pressed'), title: b.title, simple: K.NPC.simple, lp: l.getAttribute('aria-pressed'), lt: l.title, store: localStorage.getItem('kap.traffic'), lstore: localStorage.getItem('kap.trafficLook') }; });
  let s = await st();
  ok(s.d === 2 && s.lv === '2' && s.pressed === 'true' && /średni/.test(s.title), 'domyślnie ruch średni (5 jednostek)', JSON.stringify(s));
  ok(s.simple === false && s.lp === 'false' && /normalny/.test(s.lt), 'domyślnie wygląd normalny');
  const seq = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('j'); const x = await st(); seq.push([x.d, x.lv, x.pressed, x.store]); }
  ok(JSON.stringify(seq.map((x) => x[0])) === '[3,0,1,2]', `klawisz J przełącza ilość ruchu: duży, wyłączony, mały, średni (${seq.map((x) => x[0])})`);
  ok(seq[1][2] === 'false' && seq[0][2] === 'true', 'przy wyłączonym ruchu przycisk nie jest wciśnięty');
  ok(seq.every((x) => String(x[0]) === x[3]), 'wybór ilości jest zapisany w pamięci przeglądarki');
  await page.click('#btnTraffic'); s = await st();
  ok(s.d === 3 && /duży/.test(s.title), 'kliknięcie przycisku też przełącza');
  await page.keyboard.press('l'); s = await st();
  ok(s.simple === true && s.lp === 'true' && /uproszczony/.test(s.lt) && s.lstore === 'simple', 'klawisz L włącza wygląd uproszczony i zapisuje go');
  await page.click('#btnTrafficLook'); s = await st();
  ok(s.simple === false && s.lstore === 'normal', 'kliknięcie przycisku wyglądu wraca do normalnego');
  // zapamiętanie po odświeżeniu
  await page.evaluate(() => { window.__kap.setTraffic(1); window.__kap.setTrafficLook(true); });
  await page.reload(); await page.waitForFunction(() => window.__kap && window.__kap.app && window.__kap.app.s, null, { timeout: 15000 });
  s = await st();
  ok(s.d === 1 && s.lv === '1' && s.simple === true && s.lp === 'true', 'po odświeżeniu zostają: ruch mały i wygląd uproszczony', JSON.stringify(s));
  // wyłączenie: jednostki znikają płynnie
  await page.evaluate(() => { const K = window.__kap; K.closeWorld(); K.setPort('gdy'); K.app.scen = 0; K.loadScenario(); K.setTraffic(2, false); K.NPC.rng = 0x99 | 0; K.app.paused = false; K.app.timeScale = 10; K.app.s.u = 0; K.setNu(0); for (let i = 0; i < 300; i++) K.advance(0.1); });
  const n0 = await page.evaluate(() => window.__kap.NPC.list.length);
  const n1 = await page.evaluate(() => { const K = window.__kap; K.setTraffic(0, false); const fo = K.NPC.list.every((q) => q.fo); for (let i = 0; i < 120; i++) K.advance(0.1); return { fo, left: K.NPC.list.length }; });
  ok(n0 >= 2 && n1.fo && n1.left === 0, `wyłączenie ruchu wygasza jednostki i ślady (było ${n0}, po 20 s zostało ${n1.left})`);
  // tryb samej mapy chowa oba przyciski, pomoc opisuje ruch
  await page.evaluate(() => { document.documentElement.dataset.ui = 'min'; });
  const vis = await page.evaluate(() => ['#btnTraffic', '#btnTrafficLook'].map((id) => getComputedStyle(document.querySelector(id)).display));
  ok(vis.every((d) => d === 'none'), 'w trybie samej mapy przyciski ruchu są schowane');
  await page.evaluate(() => { document.documentElement.dataset.ui = 'full'; });
  const help = await page.evaluate(() => document.querySelector('#help').textContent);
  ok(/Ruch na wodzie i ślady/.test(help) && /uproszczony/.test(help) && /<kbd>|J/.test(help) && /zderzenie jest możliwe/.test(help), 'pomoc opisuje ruch na wodzie, ślady, przełączniki i kolizję');
  ok(!logs.filter((l) => !noise(l)).length, 'przełączniki: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

// ---------- 4. ślady i wygląd na pikselach głównej mapy ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true });
  const sceneIt = async (simple) => {
    await page.evaluate((simple) => {
      const K = window.__kap, A = K.app;
      K.setPort('gdy'); A.scen = 0; A.shipKey = 'holownik'; A.loading = 'ballast'; K.loadScenario(); K.closeWorld();
      K.NPC.manual = true; K.NPC.list.length = 0; for (const w of [...K.WAKE.all]) if (w !== A.wk) K.WAKE.all.delete(w); K.setTrafficLook(simple, false); K.setHeadUp(false, false); K.view.hu = 0;
      A.timeScale = 10; A.paused = false; A.windSpd = 0; K.setNu(0.6);
      const s = A.s, c = Math.cos(s.psi), sn = Math.sin(s.psi);
      // NPC płynie równolegle po prawej burcie, 60 m od gracza, od 40 s
      K.npcSpawnAt({ cls: 'feeder', g: 'ship', L: 150, B: 23, x: s.x + 60 * -sn + 0, y: s.y + 60 * c + 120 * sn, psi: s.psi, vc: 4.5, u0: 4.5, variant: 3, route: [[s.x - 60 * sn, s.y + 60 * c], [s.x - 60 * sn + 3000 * c, s.y + 60 * c + 3000 * sn]] });
      for (let i = 0; i < 40; i++) { A.contact = null; K.advance(0.1); }
      A.paused = true;
    }, simple);
    await page.waitForTimeout(500);
  };
  const settle = async () => {                      // kamera podąża za statkiem z wygładzeniem: czekamy, aż położenie i zoom przestaną się zmieniać
    let prev = null;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(300);
      const c = await page.evaluate(() => { const K = window.__kap, s = K.app.s; return K.worldToCss(s.y, -s.x).concat([K.view.zoom]); });
      if (prev && Math.abs(c[0] - prev[0]) < 0.2 && Math.abs(c[1] - prev[1]) < 0.2 && Math.abs(c[2] - prev[2]) < 1e-6) break;
      prev = c;
    }
    await page.waitForTimeout(250);
  };
  const zoomTo = async (px) => {
    await page.evaluate((px) => {
      const K = window.__kap;
      for (const id of ['#btnHud', '#btnMini']) { const b = document.querySelector(id); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); }
      K.view.fitShip = false; K.zoomBy(K.dpr / px / K.view.zoom); K.app.follow = true;
    }, px);
    await settle();
    return page.evaluate(() => window.__kap.view.px);
  };
  const shot = async (wake = true) => { await page.evaluate((w) => { window.__kap.WAKE.on = w; }, wake); await page.waitForTimeout(350); return (await page.screenshot()).toString('base64'); };
  // różnica pikseli tylko wokół statku gracza (promień r px): kafelki i napisy mogą się odświeżać niezależnie od mapy
  const diff = async (a, b, r = 420) => {
    const c = await page.evaluate(() => { const K = window.__kap, s = K.app.s; return K.worldToCss(s.y, -s.x); });
    return page.evaluate(async ([a, b, c, r]) => {
      const load = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return { d: x.getImageData(0, 0, i.width, i.height).data, w: i.width, h: i.height }; };
      const A = await load(a), B = await load(b); let n = 0;
      for (let y = Math.max(0, Math.round(c[1] - r)); y < Math.min(A.h, Math.round(c[1] + r)); y++) for (let x = Math.max(0, Math.round(c[0] - r)); x < Math.min(A.w, Math.round(c[0] + r)); x++) { const i = (y * A.w + x) * 4; if (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 24) n++; }
      return n;
    }, [a, b, c, r]);
  };
  await sceneIt(false);
  // widoczność śladu: wzór zależy od długości kadłuba w pikselach (36 px w pełni, 12 px wcale)
  const am = await page.evaluate(() => {
    const K = window.__kap, v = K.view.px, at = (L, px) => { K.view.px = px; return K.wakeAmt({ L }); };
    const r = { full: at(150, 150 / 40), none: at(150, 150 / 10), mid: at(150, 150 / 24), tugFull: at(28, 28 / 40), tugNone: at(28, 28 / 11), boat05: at(10, 0.5), ship05: at(150, 0.5), boat2: at(10, 2), tug2: at(28, 2), ship2: at(150, 2) };
    K.view.px = v; return r;
  });
  ok(am.full === 1 && am.none === 0 && am.mid > 0.2 && am.mid < 0.8, `wakeAmt: statek 40 px = ${am.full}, 24 px = ${am.mid.toFixed(2)}, 10 px = ${am.none}`);
  ok(am.tugFull === 1 && am.tugNone === 0, 'wakeAmt: ta sama reguła w pikselach dla holownika (40 px w pełni, 11 px wcale)');
  ok(am.boat05 < am.ship05 && am.ship05 === 1 && am.boat2 === 0 && am.tug2 > 0 && am.tug2 < 1 && am.ship2 === 1, `przy tym samym oddaleniu małe jednostki tracą ślad wcześniej niż duże (0,5 m/px: łódka ${am.boat05.toFixed(2)}, statek ${am.ship05}; 2 m/px: łódka ${am.boat2}, holownik ${am.tug2.toFixed(2)}, statek ${am.ship2})`);
  const pxN = await zoomTo(0.35);
  const near = await shot(true), nearOff = await shot(false);
  const dNear = await diff(near, nearOff);
  ok(dNear > 1500, `z bliska (${pxN.toFixed(2)} m/px) ślady są narysowane (${dNear} pikseli różnicy względem wyłączonych)`);
  const pxF = await zoomTo(9);
  const wk = await page.evaluate(() => { const K = window.__kap; const feeder = [...K.WAKE.all].find((w) => w !== K.app.wk); return { player: K.app.wk.pts.length, npc: feeder ? feeder.pts.length : 0, amP: K.wakeAmt(K.app.wk), amN: feeder ? K.wakeAmt(feeder) : -1 }; });
  ok(wk.player > 10 && wk.npc > 10, `oba ślady (gracza i NPC) mają próbki (${wk.player}, ${wk.npc})`);
  ok(wk.amP === 0 && wk.amN < 0.2, `z 9 m/px ślad holownika (3 px) nie jest rysowany (${wk.amP}), a długi statek ledwo (${wk.amN.toFixed(2)})`);
  await page.evaluate(() => { const K = window.__kap; for (const w of [...K.WAKE.all]) if (w !== K.app.wk) K.WAKE.all.delete(w); });      // w tej części sprawdzamy ślad gracza; NPC ma osobne sprawdzenie wyżej
  const far = await shot(true), farOff = await shot(false);
  const dFar = await diff(far, farOff, 150);
  ok(pxF >= 5 && dFar <= 60, `z dużego oddalenia (${pxF.toFixed(1)} m/px) śladów nie ma (${dFar} pikseli różnicy wokół statku; z bliska było ${dNear}; do 60 px to szum animowanych drobiazgów)`);
  // wygląd: normalny i uproszczony różnią się na NPC, uproszczony ma światła burtowe
  await zoomTo(0.35);
  const norm = await shot(true);
  await page.evaluate(() => window.__kap.setTrafficLook(true, false));
  const simp = await shot(true);
  const dLook = await diff(norm, simp);
  ok(dLook > 3000, `wygląd uproszczony różni się od normalnego (${dLook} pikseli)`);
  const lights = await page.evaluate(async (b) => {
    const K = window.__kap, q = K.NPC.list[0], i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
    const cs = getComputedStyle(document.documentElement), rgb = (n) => { const v = cs.getPropertyValue(n).trim(), z = parseInt(v.slice(1), 16); return [z >> 16, (z >> 8) & 255, z & 255]; };
    const pc = rgb('--port'), sc = rgb('--stbd'), sn = Math.sin(q.psi), cn = Math.cos(q.psi);
    const at = (bx, by) => K.worldToCss(q.y + bx * sn + by * cn, -(q.x + bx * cn - by * sn));
    const near = ([px, py], col) => { const d = x.getImageData(Math.round(px) - 4, Math.round(py) - 4, 9, 9).data; let best = 999; for (let k = 0; k < d.length; k += 4) best = Math.min(best, Math.abs(d[k] - col[0]) + Math.abs(d[k + 1] - col[1]) + Math.abs(d[k + 2] - col[2])); return best; };
    return { red: near(at(0.3 * q.L, -0.42 * q.B), pc), green: near(at(0.3 * q.L, 0.42 * q.B), sc) };
  }, simp);
  ok(lights.red < 60 && lights.green < 60, `uproszczony wygląd: widać światła burtowe NPC (odległość koloru: lewe ${lights.red}, prawe ${lights.green})`);
  ok(!logs.filter((l) => !noise(l)).length, 'ślady i wygląd: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

// ---------- 5. telefon: układ przycisków ruchu ----------
for (const [w, h, name] of [[360, 654, 'pionowy 360×654'], [704, 285, 'poziomy 704×285']]) {
  const { browser, page, logs } = await open({ w, h, dsf: 1, world: true, ctxOptions: { hasTouch: true, isMobile: true } });
  await page.evaluate(() => { const K = window.__kap; K.setPort('gdy'); K.app.scen = 0; K.loadScenario(); K.closeWorld(); });
  await page.waitForTimeout(900);
  const lay = await page.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    const ids = ['#btnTraffic', '#btnTrafficLook'], B = ids.map((id) => r(document.querySelector(id)));
    const others = [...document.querySelectorAll('.mapctl .btn, #zoomctl .btn, #compass, .hdr, #hud, .panel, #touch .tpad')].filter((e) => !ids.includes('#' + e.id) && e.offsetParent !== null).map((e) => ({ id: e.id || e.className, ...r(e) }));
    const hit = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
    const overlaps = []; B.forEach((a, i) => others.forEach((o) => { if (hit(a, o)) overlaps.push([ids[i], o.id]); })); if (hit(B[0], B[1])) overlaps.push(['traffic', 'look']);
    return { B, overlaps, vw: innerWidth, vh: innerHeight, size: B.map((x) => [Math.round(x.w), Math.round(x.h)]), vis: ids.map((id) => document.querySelector(id).offsetParent !== null) };
  });
  ok(lay.vis.every(Boolean), `telefon ${name}: oba przyciski ruchu są widoczne`);
  ok(lay.B.every((b) => b.l >= 0 && b.t >= 0 && b.r <= lay.vw && b.b <= lay.vh), `telefon ${name}: przyciski mieszczą się w oknie`, JSON.stringify(lay.B));
  ok(lay.size.every(([a, b]) => a >= 28 && b >= 28), `telefon ${name}: przyciski mają co najmniej 28 px (${JSON.stringify(lay.size)})`);
  ok(lay.overlaps.length === 0, `telefon ${name}: przyciski nie nachodzą na inne kafelki`, JSON.stringify(lay.overlaps));
  await page.touchscreen.tap(lay.B[0].l + lay.B[0].w / 2, lay.B[0].t + lay.B[0].h / 2);
  const d1 = await page.evaluate(() => window.__kap.NPC.density);
  await page.touchscreen.tap(lay.B[1].l + lay.B[1].w / 2, lay.B[1].t + lay.B[1].h / 2);
  const s1 = await page.evaluate(() => window.__kap.NPC.simple);
  ok(d1 === 3 && s1 === true, `telefon ${name}: dotknięcie przełącza ilość ruchu i wygląd (${d1}, ${s1})`);
  ok(!logs.filter((l) => !noise(l)).length, `telefon ${name}: brak błędów w konsoli`, logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niepowodzeń` : '\nWszystko OK');
process.exit(bad ? 1 : 0);
