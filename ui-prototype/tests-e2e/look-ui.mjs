// Wygląd statku, konturów prognozy i śladu „jak na stronie startowej” (2026-12-11): ciemny kadłub ze stonowaną stalowoniebieską obwódką (od 2026-12-12 nie czerwoną: czerwień to kolizja), kolorowe kontenery i biała nadbudówka na kontenerowcu,
// złote kontury 30/60/90 s z ciągłej cienkiej linii, której krycie maleje z horyzontem (od 2026-12-12; wcześniej przerywane i jednakowo jasne), kropkowany tor, ramki w legendzie prognozy z tym samym krytiem. Ślad na wodzie zostaje dawny („pianka”).
// Sprawdza piksele głównej mapy w ciemnym i jasnym motywie oraz to, że `setLook(false)` przywraca dawny kadłub i pełne kontury. Znacznik z daleka (celownik) ma własny test, mark-ui.mjs.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node look-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('GPU stall') || l.includes('Failed to load resource') || l.includes('willReadFrequently') || l.includes('ERR_FAILED');

async function prep(page, { ship = 'panamax', secs = 60, pxL = 300 }) {
  await page.evaluate(([ship]) => { const K = window.__kap, A = K.app; K.NPC.seed = 0x2468ace | 0; A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; K.loadScenario(); }, [ship]);
  await page.waitForTimeout(900);                    // kadr „dopasuj do statku” po wczytaniu scenariusza przechodzi, zanim ustawimy skalę
  await page.evaluate(([secs, pxL]) => {
    const K = window.__kap, A = K.app; K.setLook(true); A.timeScale = 1; A.windSpd = 0;
    A.s.u = A.ship.vD * 0.9; K.setNu(0.65); A.rudder = 5; A.paused = false;
    for (let i = 0; i < secs * 10; i++) { A.contact = null; K.advance(0.1); }
    A.paused = true; A.predDirty = true;
    K.setHeadUp(false, false); K.view.zoom = Math.min(K.maxZoomCss() * K.dpr, pxL / A.ship.L * K.dpr); K.view.fitZoom = K.view.zoom;
    for (const id of ['#btnHud', '#btnMini']) { const b = document.querySelector(id); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); }
  }, [secs, pxL]);
  let prev = null;                                   // kamera podąża za statkiem z wygładzeniem: czekamy, aż pozycja na ekranie przestanie się zmieniać
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(350);
    const c = await page.evaluate(() => { const K = window.__kap, s = K.app.s; return K.worldToCss(s.y, -s.x).concat([K.view.zoom]); });
    if (prev && Math.abs(c[0] - prev[0]) < 0.2 && Math.abs(c[1] - prev[1]) < 0.2 && Math.abs(c[2] - prev[2]) < 1e-6) break;
    prev = c;
  }
  await page.waitForTimeout(300);
}

const grab = async (page) => (await page.screenshot()).toString('base64');
const inPage = (page, shot, fn, arg) => page.evaluate(async ([shot, fnSrc, arg]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
  return (new Function('c', 'img', 'arg', 'return (' + fnSrc + ')(c, img, arg)'))(c, img, arg);
}, [shot, fn.toString(), arg]);

// Punkty w układzie statku (x do przodu w metrach, y na prawą burtę w metrach) → piksele ekranu; dla stanu `st` (domyślnie statek gracza)
const geom = (page) => page.evaluate(() => {
  const K = window.__kap, s = K.app.s, L = K.app.ship.L, B = K.app.ship.B;
  const at = (st, bx, by) => { const c = Math.cos(st.psi), sn = Math.sin(st.psi); return K.worldToCss(st.y + bx * sn + by * c, -(st.x + bx * c - by * sn)); };
  const pts = (st, k) => K.app.ship.outline.map(([bx, by]) => at(st, bx, by));
  const P = K.app.pred, ghosts = P ? P.marks.map((m) => ({ t: m.t, ring: pts(m.st) })) : [];
  const cs = getComputedStyle(document.documentElement), sw = document.querySelector('#pred .sw');
  return { L, B, px: K.view.px, at: { mid: at(s, -0.24 * L, 0), bridge: at(s, -0.31 * L, 0), strip: at(s, -0.37 * L, 0), sideP: at(s, 0, -B / 2), sideS: at(s, 0, B / 2), cargo: [-0.18, -0.06, 0.06, 0.18, 0.3].map((f) => at(s, f * L, 0)) },
    hull: pts(s), ghosts, sea: cs.getPropertyValue('--sea').trim(), dark: (() => { const c = parseInt(cs.getPropertyValue('--sea').trim().slice(1), 16); return (((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 + (c & 255) * 114) / 1000 < 110; })(),
    sw: sw ? { style: getComputedStyle(sw).borderTopStyle, op: sw.getAttribute('style') } : null, nsw: document.querySelectorAll('#pred .sw').length };
});

const hexRgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

async function scheme(name) {
  console.log('--- motyw ' + name + ' ---');
  const { browser, page, logs } = await open({ w: 1440, h: 900, scheme: name, ship: 'panamax', load: 'laden' });
  await prep(page, {});
  const real = await page.evaluate(() => { const K = window.__kap; return { alpha: { ...K.GHOST.alpha }, fill: { ...K.GHOST.fill }, dash: K.GHOST.dash, lw: K.GHOST.lw }; });
  await page.evaluate(() => { const K = window.__kap; K.GHOST.alpha = { 30: 0.85, 60: 0.85, 90: 0.85 }; K.GHOST.fill = { 30: 0.1, 60: 0.1, 90: 0.1 }; K.app.predDirty = true; });      // pomiar pikseli na mocnym krytiu (prawdziwe wartości są celowo bardzo blade); wartości i kolejność sprawdza kontrola liczb niżej
  await page.waitForTimeout(500);
  const G = await geom(page);
  const shot = await grab(page);
  const LOOK = await page.evaluate(() => ({ hd: window.__kap.LOOK.hullDark, hl: window.__kap.LOOK.hullLight, ed: window.__kap.LOOK.edge, el: window.__kap.LOOK.edgeLight }));
  const hullRgb = hexRgb(G.dark ? LOOK.hd : LOOK.hl), edgeRgb = hexRgb(G.dark ? LOOK.ed : LOOK.el);
  ok(!(edgeRgb[0] > edgeRgb[1] + 40 && edgeRgb[0] > edgeRgb[2] + 40), `${name}: kolor obwódki (${G.dark ? '#' + LOOK.ed.toString(16) : '#' + LOOK.el.toString(16)}) nie jest czerwony`);

  ok(G.dark === (name === 'dark'), `motyw ${name}: morze ${G.dark ? 'ciemne' : 'jasne'} (${G.sea})`);
  const px = await inPage(page, shot, (c, img, [G, hullRgb, edgeRgb]) => {
    const near = (p, r = 1) => { const d = c.getImageData(Math.round(p[0]) - r, Math.round(p[1]) - r, 2 * r + 1, 2 * r + 1).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; };
    const close = (a, b, tol) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= tol;
    const any = (p, f, r = 1) => near(p, r).some(f);
    const red = (q) => q[0] > 150 && q[0] > q[1] + 70 && q[0] > q[2] + 70;
    const gold = (q) => q[0] > 130 && q[0] > q[2] + 60 && q[1] > 60 && q[1] < q[0];
    const sat = (q) => Math.max(...q) - Math.min(...q) > 70;
    const cargoHits = G.at.cargo.filter((p) => any(p, sat, 5)).length;
    // pokrycie obrysu 30 s złotem: gęste próbkowanie po krawędziach pierścienia kadłuba
    const cover = (ring) => { let n = 0, hit = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < len; d += 1) { const t = d / len; n++; if (any([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], gold, 1)) hit++; } } return n ? hit / n : 0; };
    return {
      hullMid: near(G.at.mid, 0).some((q) => close(q, hullRgb, 24)),
      bridge: any(G.at.bridge, (q) => close(q, [0xee, 0xf3, 0xf4], 30), 0),
      strip: any(G.at.strip, (q) => close(q, [0x9f, 0xb3, 0xbb], 40), 0),
      edgeP: any(G.at.sideP, (q) => close(q, edgeRgb, 40), 2), edgeS: any(G.at.sideS, (q) => close(q, edgeRgb, 40), 2),
      cargoHits,
      ghosts: G.ghosts.map((g) => ({ t: g.t, cover: cover(g.ring) })),
    };
  }, [G, hullRgb, edgeRgb]);

  ok(px.hullMid, `${name}: kadłub między nadbudówką a ładownią ma ciemny kolor ${G.dark ? '#16303d' : '#22333b'}`);
  ok(px.edgeP && px.edgeS, `${name}: stonowana obwódka na obu burtach (lewa ${px.edgeP}, prawa ${px.edgeS})`);
  ok(px.bridge, `${name}: biała nadbudówka na rufie (#eef3f4)`);
  ok(px.strip, `${name}: szary pas na rufowym końcu nadbudówki (#9fb3bb)`);
  ok(px.cargoHits >= 3, `${name}: ładownia ma kolorowe kontenery (${px.cargoHits} z 5 punktów nasyconych)`);
  ok(px.ghosts.length === 3, `${name}: trzy kontury prognozy (30, 60, 90 s)`);
  const g30 = px.ghosts.find((g) => g.t === 30);
  ok(g30 && g30.cover > 0.9, `${name}: obrys 30 s jest ciągły, bez przerw (złoto na ${g30 ? Math.round(g30.cover * 100) : '?'} % obrysu; przerywany dawał ok. 60 %)`);
  // prawdziwe wartości: ciągła linia, krycie i wypełnienie maleją z horyzontem, ramki w legendzie mają to samo krycie (2026-12-12)
  ok(real.dash === null && real.lw >= 1 && real.lw <= 1.6, `${name}: kontury są ciągłe (dash ${JSON.stringify(real.dash)}), cienkie (${real.lw} px)`);
  ok(real.alpha[30] > real.alpha[60] && real.alpha[60] > real.alpha[90] && real.alpha[30] <= 0.4 && real.alpha[90] >= 0.08, `${name}: krycie maleje z horyzontem i jest delikatne (30 s ${real.alpha[30]}, 60 s ${real.alpha[60]}, 90 s ${real.alpha[90]})`);
  ok(real.fill[30] > real.fill[60] && real.fill[60] > real.fill[90] && real.fill[30] <= 0.06, `${name}: wypełnienie też maleje (${real.fill[30]}, ${real.fill[60]}, ${real.fill[90]})`);
  await page.evaluate((r) => { const K = window.__kap; K.GHOST.alpha = r.alpha; K.GHOST.fill = r.fill; K.app.predDirty = true; }, real);
  await page.waitForTimeout(500);
  const leg = await page.evaluate(() => [...document.querySelectorAll('#pred .sw')].map((e) => ({ st: getComputedStyle(e).borderTopStyle, gp: e.style.getPropertyValue('--gp') })));
  ok(leg.length === 3 && leg.every((e) => e.st === 'solid') && leg[0].gp === Math.round(real.alpha[30] * 100) + '%' && leg[2].gp === Math.round(real.alpha[90] * 100) + '%' && parseInt(leg[0].gp) > parseInt(leg[1].gp) && parseInt(leg[1].gp) > parseInt(leg[2].gp), `${name}: legenda prognozy ma trzy ciągłe ramki z krytiem konturów (${leg.map((e) => e.gp).join(', ')})`);
  // dawny wygląd po setLook(false): kadłub jasny w ciemnym motywie, brak nowej obwódki, kontury pełne
  await page.evaluate(() => { window.__kap.setLook(false); window.__kap.app.predDirty = true; });
  await page.waitForTimeout(700);
  const shot2 = await grab(page), G2 = await geom(page);
  const px2 = await inPage(page, shot2, (c, img, [G, edgeRgb]) => {
    const near = (p, r = 1) => { const d = c.getImageData(Math.round(p[0]) - r, Math.round(p[1]) - r, 2 * r + 1, 2 * r + 1).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; };
    const close = (a, b, tol) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= tol;
    const gold = (q) => q[0] > 130 && q[0] > q[2] + 60 && q[1] > 60 && q[1] < q[0];
    const any = (p, f, r = 1) => near(p, r).some(f);
    const ring = G.ghosts.find((g) => g.t === 30).ring; let n = 0, hit = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < len; d += 1) { const t = d / len; n++; if (any([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], gold, 1)) hit++; } }
    return { edge: any(G.at.sideP, (q) => close(q, edgeRgb, 10), 2) || any(G.at.sideS, (q) => close(q, edgeRgb, 10), 2), cover: hit / n };   // ciasna tolerancja: pośrednie piksele krawędzi morze–kadłub nie są obwódką
  }, [G2, edgeRgb]);
  ok(!px2.edge, `${name}: setLook(false) usuwa nową obwódkę`);
  ok(px2.cover > 0.9, `${name}: setLook(false) przywraca pełny obrys konturu (${Math.round(px2.cover * 100)} %)`);

  const errs = logs.filter((l) => /^error|PAGEERROR/.test(l) && !noise(l));
  ok(errs.length === 0, `${name}: bez błędów w konsoli`, errs.slice(0, 3).join(' | '));
  await browser.close();
}

await scheme('dark');
await scheme('light');

// Statki bez kontenerów (tankowiec, holownik) też mają nowy kadłub, ale bez kolorowych kontenerów; ULCV je ma
{
  console.log('--- inne statki ---');
  const { browser, page } = await open({ w: 1440, h: 900, scheme: 'dark', ship: 'vlcc', load: 'laden' });
  await prep(page, { ship: 'vlcc', secs: 30, pxL: 300 });
  const G = await geom(page), shot = await grab(page);
  const r = await inPage(page, shot, (c, img, [G, edgeRgb]) => {
    const near = (p, r = 1) => { const d = c.getImageData(Math.round(p[0]) - r, Math.round(p[1]) - r, 2 * r + 1, 2 * r + 1).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; };
    const close = (a, b, tol) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= tol;
    const sat = (q) => Math.max(...q) - Math.min(...q) > 70;
    return { edge: near(G.at.sideP, 2).some((q) => close(q, edgeRgb, 40)) || near(G.at.sideS, 2).some((q) => close(q, edgeRgb, 40)), cargo: G.at.cargo.filter((p) => near(p, 5).some(sat)).length };
  }, [G, hexRgb(0x8aa3af)]);
  ok(r.edge, 'tankowiec: stonowana obwódka kadłuba');
  ok(r.cargo === 0, `tankowiec: brak kolorowych kontenerów (${r.cargo} punktów nasyconych z 5)`);
  await browser.close();
}

// Kontenery nie mogą się pojawiać ani znikać przy zmianie zoomu (2026-12-12: skrajny kontener przy dziobie migał, bo test „czy się mieści” używał odstępu zależnego od px na ekranie)
{
  console.log('--- kontenery a zoom ---');
  const { browser, page } = await open({ w: 1440, h: 900, scheme: 'dark', ship: 'panamax', load: 'laden' });
  await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const K = window.__kap, A = K.app, out = {};
    for (const key of ['ulcv', 'panamax', 'feeder']) {
      A.shipKey = key; A.loading = 'laden'; document.querySelector('#selShip').value = key; K.loadScenario();
      await new Promise((r) => setTimeout(r, 300));
      const px0 = K.view.px, sigs = [];
      for (const px of [0.05, 0.12, 0.3, 0.7, 1.5, 3, 6]) {
        K.view.px = px;
        let ci = 0; const cols = []; let last = 0, sizes = [];
        const g = { fillStyle(c) { last = c; }, fillPoints(p) { cols.push(last); const xs = p.map((q) => q.x), ys = p.map((q) => q.y); sizes.push(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))); } };
        for (const d of A.ship.decor) if (d.kind !== 'line' && d.kind !== 'bridge') ci += K.drawContainers(g, A.ship, A.s, d, ci);
        sigs.push({ px, n: cols.length, sig: cols.join(','), big: Math.max(0, ...sizes) });
      }
      K.view.px = px0;
      out[key] = sigs;
    }
    return out;
  });
  for (const [key, a] of Object.entries(r)) {
    ok(a[0].n > 10, `${key}: kontenery są rysowane (${a[0].n})`);
    const same = a.every((x) => x.sig === a[0].sig);
    ok(same, `${key}: te same kontenery (liczba i kolory) przy każdym zoomie (${a.map((x) => x.px + ' m/px: ' + x.n).join(', ')})`);
    ok(a.every((x) => x.big > 0), `${key}: kontenery mają niezerowy rozmiar przy każdym zoomie`);
  }
  await browser.close();
}

console.log(bad ? `\n${bad} sprawdzeń nie przeszło` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
