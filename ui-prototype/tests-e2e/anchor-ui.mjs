// Znaczniki kotwic przy statkach stojących na kotwicy (2026-12-09; wybrany wariant A „ikonka przy statku”, styka się z kadłubem; 2026-12-10 kolor morski i położenie za rufą; inny wygląd na każdym zoomie).
// Sprawdza (przez nagrywanie poleceń rysowania drawVessels i drawNpcs, bez zrzutów ekranu): znacznik mają tylko statki na kotwicy (nie nabrzeża i mariny, nie zatopione),
// z daleka jest sama kropka, od 12 px kadłuba ikonka 9 px, z bliska 16 px i nie rośnie dalej ze statkiem, ikonka dotyka kadłuba za rufą na osi statku (nie wchodzi w kadłub),
// stoi prosto na ekranie przy obróconej kamerze (widok z mostka), kolor to morski błękit interfejsu (akcent motywu) o dobrym kontraście z morzem w jasnym i ciemnym motywie, NPC cumujący na kotwicowisku też ma znacznik,
// a koszt rysowania floty pozostaje mały.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node anchor-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /GL Driver|GPU stall|Failed to load resource|willReadFrequently|ERR_FAILED/.test(l);

// Rejestrator poleceń Phasera Graphics: zapamiętuje ostatni lineStyle/fillStyle i każde polecenie rysujące z aktualnym kolorem.
const REC = `(() => {
  let ls = null, fs = null; const calls = [];
  const g = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'lineStyle') ls = a; else if (k === 'fillStyle') fs = a; else if (k !== 'clear') calls.push({ k, a, ls, fs }); return g; } });
  return { g, calls };
})()`;

for (const scheme of ['light', 'dark']) {
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme, ship: 'kuter', load: 'laden', world: false });
  const MAG = scheme === 'dark' ? 0x4cc3e3 : 0x0a6987;      // akcent motywu: morski błękit

  // Ustawia kamerę na statku stojącym i zwraca zarejestrowane polecenia drawVessels + dane do pomiarów
  await page.evaluate(() => {
    window.T = {
      cam(v, zoom, rot) { const K = window.__kap; K.app.follow = false; K.view.free = null; K.view.fitShip = false; K.view.cx = v.e; K.view.cy = -v.n; K.view.zoom = zoom * K.dpr; K.view.px = K.dpr / K.view.zoom; K.view.ox = 0; K.view.oy = 0; K.view.rot = rot || 0; },
    };
  });

  const run = (args, body) => page.evaluate(({ args, body }) => {
    const K = window.__kap, T = window.T, f = new Function('K', 'T', 'a', body);
    return f(K, T, args);
  }, { args, body });

  // ---------- 1. dane: statki na kotwicy (place 2) w Singapurze ----------
  await run({}, `K.closeWorld(); K.startPort('sin', 0);`);
  await page.waitForTimeout(500);
  const set = await run({}, `
    const V = K.port.V, an = V.filter((v) => v.place === 2), big = an.filter((v) => v.L > 200);
    const quay = V.find((v) => v.place === 0 && v.L > 100 && !an.some((w) => Math.hypot(w.n - v.n, w.e - v.e) < 500));
    const marina = V.find((v) => v.place === 1 && !an.some((w) => Math.hypot(w.n - v.n, w.e - v.e) < 500));
    return { n: an.length, big: big.length, bigI: big.map((v) => v.i), hasOl: an.every((v) => Array.isArray(v.ol) && v.ol.length > 4), others: V.filter((v) => v.place !== 2).every((v) => v.ol === null), quay: quay ? quay.i : -1, marina: marina ? marina.i : -1 };
  `);
  ok(set.n >= 10 && set.big >= 3, `Singapur: ${set.n} statków na kotwicy (w tym ${set.big} dużych), do sprawdzania znaczników`);
  ok(set.hasOl && set.others, 'obrys w układzie statku zapamiętany tylko dla statków na kotwicy (reszta bez zbędnej pamięci)');

  // Pomiar: z nagranych poleceń wyciąga ikonkę (linie i okrąg w kolorze znacznika) albo kropkę
  const MEASURE = `
    const mag = a.mag, rot = a.rot || 0, px = K.view.px;
    const lines = a.calls.filter((c) => c.k === 'strokePoints' && c.ls && c.ls[1] === mag);
    const rings = a.calls.filter((c) => c.k === 'strokeCircle' && c.ls && c.ls[1] === mag);
    const dots = a.calls.filter((c) => c.k === 'fillCircle' && c.fs && c.fs[0] === mag);
    const lpts = lines.flatMap((c) => c.a[0]);
    const pts = lpts.concat(rings.flatMap((c) => [0, 1, 2, 3, 4, 5, 6, 7].map((q) => ({ x: c.a[0] + c.a[2] * Math.cos(q * Math.PI / 4), y: c.a[1] + c.a[2] * Math.sin(q * Math.PI / 4) }))));   // z kółkiem uchwytu
    const xs = lpts.map((p) => p.x), ys = lpts.map((p) => p.y);
    return { lines: lines.length, rings: rings.length, dots: dots.length, any: a.calls.some((c) => (c.ls && c.ls[1] === mag) || (c.fs && c.fs[0] === mag)),
      w: lpts.length ? (Math.max(...xs) - Math.min(...xs)) / px : 0, h: lpts.length ? (Math.max(...ys) - Math.min(...ys)) / px : 0, dotR: dots.length ? dots[0].a[2] / px : 0, px, pts,
      shank: lines.length ? lines[0].a[0].slice(0, 2) : null, alpha: lines.length ? lines[lines.length - 1].ls[2] : (dots.length ? dots[dots.length - 1].fs[1] : 0) };
  `;
  const measure = async (idx, zoom, rot = 0) => {
    const rec = await page.evaluate(({ idx, zoom, rot, src }) => {
      const K = window.__kap, T = window.T, v = K.port.V[idx]; T.cam(v, zoom, rot);
      const r = eval(src); K.drawVessels(r.g); return r.calls.map((c) => ({ k: c.k, a: c.k === 'strokePoints' || c.k === 'fillPoints' || c.k === 'fillTriangle' ? (c.k === 'strokePoints' ? [c.a[0].map((p) => ({ x: p.x, y: p.y }))] : []) : c.a, ls: c.ls, fs: c.fs }));
    }, { idx, zoom, rot, src: REC });
    const m = await page.evaluate(({ rec, body, mag, rot }) => new Function('K', 'a', body)(window.__kap, { calls: rec, mag, rot }), { rec, body: MEASURE, mag: MAG, rot });
    return m;
  };

  const big = set.bigI[0];
  // Pomiary dotyczą jednego statku: pozostałe statki na kotwicy chowamy (jak zatopione), żeby nie zaśmiecały nagrania
  await run({ keep: big }, `K.app.sunk = new Set(K.port.V.filter((v) => v.place === 2 && v.i !== a.keep).map((v) => v.i));`);
  const v = await page.evaluate((i) => { const v = window.__kap.port.V[i]; return { L: v.L, B: v.B, psi: v.psi, n: v.n, e: v.e }; }, big);

  // ---------- 2. zależność od zoomu ----------
  const far = await measure(big, 0.005);                       // kadłub ok. 1,3 px
  const tiny = await measure(big, 0.012);                      // ok. 3 px: za mały na znacznik
  const dot = await measure(big, 0.03);                        // ok. 7,5 px: kropka
  const mid = await measure(big, 0.08);                        // ok. 20 px: ikonka 9 px
  const mid2 = await measure(big, 0.1);                        // ok. 25 px
  const near = await measure(big, 0.5);                        // ok. 126 px: ikonka 16 px
  const near2 = await measure(big, 3);                         // ok. 760 px: nadal 16 px
  ok(!far.any && !tiny.any, `z bardzo daleka (kadłub ${(v.L * 0.005).toFixed(1)} i ${(v.L * 0.012).toFixed(1)} px) znacznika nie ma`, JSON.stringify([far.any, tiny.any]));
  ok(dot.dots >= 1 && dot.lines === 0 && dot.rings === 0 && dot.dotR > 1.2 && dot.dotR < 2.2, `z daleka (kadłub ${(v.L * 0.03).toFixed(1)} px) sama kropka o średnicy ok. 3 px (promień ${dot.dotR.toFixed(2)} px)`, JSON.stringify([dot.dots, dot.lines, dot.dotR]));
  ok(mid.lines === 5 && mid.rings === 1 && mid.dots === 0, `od 12 px kadłuba ikonka kotwicy (5 kresek i kółko), bez kropki (kadłub ${(v.L * 0.08).toFixed(0)} px)`, JSON.stringify([mid.lines, mid.rings, mid.dots]));
  const wOf = (m) => m.w / (19.6 / 24);                        // szerokość ikony w jej bokach: (21,8 − 2,2) / 24 boku
  ok(Math.abs(wOf(mid) - 9) < 0.8, `ikonka z dystansu ma ok. 9 px (${wOf(mid).toFixed(1)} px)`);
  ok(wOf(mid2) >= wOf(mid) - 0.1 && wOf(mid2) < wOf(near) + 0.1, `ikonka rośnie z przybliżeniem: ${wOf(mid).toFixed(1)} → ${wOf(mid2).toFixed(1)} → ${wOf(near).toFixed(1)} px`);
  ok(Math.abs(wOf(near) - 16) < 0.9 && Math.abs(wOf(near2) - 16) < 0.9, `z bliska ikonka ma 16 px i nie rośnie ze statkiem (${wOf(near).toFixed(1)} px przy kadłubie 126 px, ${wOf(near2).toFixed(1)} px przy 760 px)`);

  // ---------- 3. ikonka dotyka kadłuba po prawej burcie przy dziobie, ale nie wchodzi w kadłub ----------
  const geo = async (idx, zoom, rot = 0) => {
    const m = await measure(idx, zoom, rot);
    return page.evaluate(({ idx, pts, px }) => {
      const K = window.__kap, v = K.port.V[idx], poly = v.pts;           // obrys kadłuba w układzie rysowania (x = E, y = −N)
      const inside = (p) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x) c = !c; return c; };
      const dseg = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
      let dmin = 1e9, deep = 0, cx = 0, cy = 0;
      for (const p of pts) { let d = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, dseg(p, poly[i], poly[j])); if (inside(p)) { deep = Math.max(deep, d); d = 0; } dmin = Math.min(dmin, d); cx += p.x / pts.length; cy += p.y / pts.length; }
      // strona: iloczyn wektorowy kierunku dziobu (psi: x = N cos, y = E sin → w układzie rysowania (sin psi, −cos psi)) i wektora od środka statku do ikonki (0 = na osi, dodatni = prawa burta)
      const fx = Math.sin(v.psi), fy = -Math.cos(v.psi), rx = cx - v.e, ry = cy + v.n, side = fx * ry - fy * rx, along = fx * rx + fy * ry;
      return { dmin: dmin / px, deep: deep / px, side, along: along / v.L, px };
    }, { idx, pts: m.pts, px: m.px });
  };
  for (const [zoom, name] of [[0.06, 'z daleka'], [0.1, 'średnio'], [0.5, 'z bliska'], [3, 'z bardzo bliska']]) {
    const g = await geo(big, zoom);
    ok(g.dmin <= 2.2 && g.deep <= 1.2, `${name} (zoom ${zoom}): ikonka dotyka kadłuba (odstęp ${g.dmin.toFixed(2)} px, wejście w kadłub ${g.deep.toFixed(2)} px)`, JSON.stringify(g));
    ok(g.along < -0.45 && Math.abs(g.side) / g.px <= 0.3 * wOf(await measure(big, zoom)), `${name}: za rufą, na osi statku (${(g.along * 100).toFixed(0)} % długości od środka, odchylenie od osi ${(g.side / g.px).toFixed(1)} px)`, JSON.stringify(g));
  }
  // przy każdym obrocie kamery (widok z mostka) ikonka dalej dotyka kadłuba i stoi prosto na ekranie
  for (const rot of [0.7, -2.3, 3.0]) {
    const g = await geo(big, 0.5, rot), m = await measure(big, 0.5, rot);
    const sh = m.shank, c = Math.cos(rot), s = Math.sin(rot), dx = sh[1].x - sh[0].x, dy = sh[1].y - sh[0].y, sx = dx * c - dy * s, sy = dx * s + dy * c;   // trzon po obrocie kamery
    ok(g.dmin <= 2.2 && g.deep <= 1.2, `kamera obrócona o ${rot} rad: ikonka dotyka kadłuba (${g.dmin.toFixed(2)} px, w kadłubie ${g.deep.toFixed(2)} px)`, JSON.stringify(g));
    ok(Math.abs(sx) < 0.02 * Math.abs(sy) && sy > 0, `kamera obrócona o ${rot} rad: trzon kotwicy pionowo na ekranie, uchwyt u góry (dx ${sx.toFixed(3)}, dy ${sy.toFixed(1)})`);
  }

  // ---------- 4. tylko statki na kotwicy, bez zatopionych ----------
  const quay = await measure(set.quay, 3), marina = await measure(set.marina, 3);
  ok(!quay.any, 'statek przy nabrzeżu (z bliska) nie ma znacznika kotwicy');
  ok(!marina.any, 'łódka w marinie (z bliska) nie ma znacznika kotwicy');
  await run({ i: big }, `K.app.sunk.add(a.i);`);
  const sunk = await measure(big, 0.5);
  ok(!sunk.any, 'zatopiony statek (crushes) nie ma znacznika');
  await run({ i: big }, `K.app.sunk.delete(a.i);`);
  const back = await measure(big, 0.5);
  ok(back.any, 'po cofnięciu czasu (statek wraca) znacznik też wraca');

  // ---------- 5. kolor: morski błękit (akcent interfejsu), dobry kontrast z morzem ----------
  const col = await page.evaluate(() => { const K = window.__kap, cs = getComputedStyle(document.documentElement); return { c: K.anchColor(), sea: cs.getPropertyValue('--sea').trim(), accent: cs.getPropertyValue('--accent').trim() }; });
  const lum = (n) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
  const seaN = parseInt(col.sea.replace('#', ''), 16), L1 = lum(col.c), L2 = lum(seaN), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  const r = col.c >> 16 & 255, gch = col.c >> 8 & 255, b = col.c & 255;
  ok(col.c === MAG && col.c === parseInt(col.accent.replace('#', ''), 16) && b > gch && gch > r && b - r > 80, `kolor znacznika to morski błękit (#${col.c.toString(16).padStart(6, '0')}, akcent motywu ${scheme})`);
  ok(ratio >= 3.5, `kontrast koloru znacznika z morzem ${col.sea}: ${ratio.toFixed(1)} : 1 (co najmniej 3,5)`);

  // ---------- 6. NPC cumujący na kotwicowisku ----------
  const npc = await page.evaluate(({ src, mag }) => {
    const K = window.__kap, T = window.T; K.NPC.manual = true; K.NPC.list.length = 0;
    const v = K.port.V.find((x) => x.place === 2 && x.L > 150); const s = { x: v.n + 600, y: v.e + 600 };
    T.cam({ n: s.x, e: s.y }, 0.4, 0);
    K.npcSpawnAt({ cls: 'feeder', g: 'ship', L: 120, B: 20, x: s.x, y: s.y, psi: 0.6, vc: 0, u0: 0, variant: 1, route: [[s.x, s.y], [s.x + 300, s.y]] });
    const q = K.NPC.list[K.NPC.list.length - 1]; q.a = 1; q.u = 0;
    const meas = () => { const r = eval(src); K.drawNpcs(r.g); return r.calls.filter((c) => (c.ls && c.ls[1] === mag) || (c.fs && c.fs[0] === mag)).length; };
    q.mode = 'sail'; q.slot = null; const sail = meas();
    q.mode = 'moor'; q.slot = { kind: 'quay', x: s.x, y: s.y, psi: 0.6 }; const quayN = meas();
    q.mode = 'moor'; q.slot = { kind: 'anch', x: s.x, y: s.y, psi: 0.6 }; const anch = meas();
    q.a = 0.5; const half = meas(); q.a = 1;
    K.NPC.list.length = 0; K.NPC.manual = false;
    return { sail, quayN, anch, half };
  }, { src: REC, mag: MAG });
  ok(npc.sail === 0 && npc.quayN === 0 && npc.anch >= 6, `NPC: znacznik ma tylko jednostka cumująca na kotwicowisku (płynie ${npc.sail}, przy nabrzeżu ${npc.quayN}, na kotwicy ${npc.anch} poleceń)`, JSON.stringify(npc));
  ok(npc.half >= 6, 'NPC wpływający lub odpływający (nieprzezroczystość 0,5) ma znacznik razem z kadłubem');

  // ---------- 7. koszt rysowania floty ----------
  const ms = await page.evaluate(() => {
    const K = window.__kap, g = K.cam.scene.gVes, out = [];
    for (const [id, zoom] of [['sin', 0.03], ['sin', 0.1], ['sin', 0.4], ['sha', 0.1], ['lax', 0.1]]) {
      K.startPort(id, 0); K.app.follow = false; const V = K.port.V.filter((v) => v.place === 2); if (!V.length) continue;
      const cx = V.reduce((a, v) => a + v.e, 0) / V.length, cy = -V.reduce((a, v) => a + v.n, 0) / V.length;
      K.view.cx = cx; K.view.cy = cy; K.view.zoom = zoom * K.dpr; K.view.fitShip = false; K.view.px = K.dpr / K.view.zoom; K.view.rot = 0;
      K.drawVessels(g); const t = performance.now(); for (let i = 0; i < 20; i++) K.drawVessels(g); out.push([id + '@' + zoom + ' (' + V.length + ')', +((performance.now() - t) / 20).toFixed(2)]);
    }
    return out;
  });
  ok(ms.every(([, t]) => t < 8), 'rysowanie floty ze znacznikami poniżej 8 ms na klatkę: ' + ms.map(([k, t]) => k + ' ' + t + ' ms').join(', '));

  const errs = logs.filter((l) => !noise(l));
  ok(errs.length === 0, `brak błędów w konsoli (${scheme})`, errs.slice(0, 5).join(' | '));
  await browser.close();
}

console.log(bad ? '\nBŁĘDY: ' + bad : '\nWszystko w porządku');
process.exit(bad ? 1 : 0);
