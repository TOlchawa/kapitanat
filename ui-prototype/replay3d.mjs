// Powtórka manewru w 3D (uproszczona): scena Three.js z kamerą orbitalną nad statkiem. Moduł nie zna gry: dostaje Three.js (ładowany leniwie przez przeglądarkę),
// canvas, zapis przebiegu (replay.mjs) i opis portu, a oddaje sterownik sceny (czas, kamera, rysowanie). Świat gry: x = północ, y = wschód [m], kurs ψ zgodnie z ruchem wskazówek.
// Świat 3D: X = wschód, Y = w górę, Z = −północ (północ jest „w głąb ekranu”), woda na Y = 0, górna krawędź nabrzeża na Y = QUAY_H.
// Wygląd: trzy wersje do wyboru (docs/powtorka-3d.md): `maket` (płaskie kolory z palety gry, domyślny), `real` (słońce, cienie, mgła) i `tech` (rysunek techniczny z konturami).
// Ta sama scena służy też widokowi z mostka (docs/widok-z-mostka.md, bridge.mjs): `cfg.eye` albo `setEye` ustawia kamerę w oku kapitana na statku gracza (bez rysowania domu, w którym stoi),
// a `cfg.bounds` mówi, jaki obszar portu budować, gdy zapis dopiero powstaje (na żywo droga statku jest jeszcze krótka).

export const QUAY_H = 2.2;
const XF = 150000;                       // o ile przedłużamy wodę poza brzeg okna danych portu (jak w 2D: morze i ujścia ciągną się dalej)
const TILE = 100;                        // bok kafla siatki na wodzie i lądzie [m]

// ---------- wymiary i proporcje statku (bez Three.js, testowalne) ----------
// Z bryły 2D (obrys, dekoracje) robimy 3D: kadłub = wyciągnięty obrys od stępki (−T) do pokładu (nadwodzie F), nadbudówki i ładunek = prostopadłościany z `decor`.
export function shipDims(key, L, B, T, Tl) {
  const small = L < 40, tank = key === 'vlcc' || key === 'ulcc' || key === 'tanker';
  let F = Math.max(0.9, (tank ? 0.026 : 0.03) * L, small ? 0.06 * L : 0);        // nadwodzie załadowanego statku
  let D = (Tl == null ? T : Tl) + F;                                              // wysokość boczna kadłuba
  if (key === 'carrier' || key === 'carrierw') { D = (Tl == null ? T : Tl) + 0.06 * L; }                // pokład lotniczy ok. 20 m nad wodą (65 stóp, SlashGear; 2026-12-13); wcześniej 0,09 L = 30 m
  if (key === 'lngm' || key === 'lngq') { D = 27; }                                                 // wysokość boczna z danych stoczni (gazowce Moss 289,5 m: 27 m); nadwodzie: 15,6 m załadowany, 17,5 m w balaście
  if (key === 'heavylift') { D = 15.5; }                                          // wysokość boczna z danych producenta (Vanguard: 15,5 m); nadwodzie wychodzi z zanurzenia (4,6 m załadowany, 8 m w balaście)
  F = Math.max(0.6, D - T);                                                       // w balaście kadłub wynurza się
  const cont = key === 'feeder' || key === 'panamax' || key === 'ulcv';
  return {
    F, D, cont, tank,
    bridgeH: small ? Math.max(1.5, Math.min(6, 0.19 * L)) : Math.max(6, Math.min(30, 0.07 * L)),
    contH: Math.max(3, Math.min(22, 0.04 * L)),
    hatchH: Math.max(0.7, Math.min(2.2, 0.012 * L)),
    blockH: Math.max(4, Math.min(24, 0.1 * L)),                                   // PCTC: pudełko garażu
    mode: key === 'pctc' ? 'block' : key === 'carrier' || key === 'carrierw' ? 'deck' : key === 'heavylift' ? 'rig' : key === 'lngm' ? 'sphere' : cont ? 'cont' : tank ? 'tank' : 'hatch',
  };
}

// ---------- palety wyglądu ----------
const hexN = (h) => parseInt(String(h).replace('#', ''), 16);
const mix = (a, b, t) => { const A = hexN(a), Bc = hexN(b), c = (s) => Math.round(((A >> s) & 255) + (((Bc >> s) & 255) - ((A >> s) & 255)) * t); return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1); };
const HUES = ['#b5624d', '#4c78a8', '#c9a24a', '#6a9a6e', '#9aa5ab', '#4a9a9a'];
export function paletteFor(look, css, dark) {
  const c = css || {};
  if (look === 'tech') return dark
    ? { bg: '#082238', fog: '#082238', water: '#0d3556', land: '#103f66', stone: '#1a5684', cope: '#9fd8ff', wall: '#14507c', hull: '#16507d', deck: '#1c608f', bridge: '#1c608f', hulls: ['#16507d'], conts: ['#1c608f'], line: '#9fd8ff', edge: '#9fd8ff', grid: '#3f86b8', foam: '#cfeaff', player: '#7fc6ff', mark: '#ffd166', sun: 1, hemi: 1 }
    : { bg: '#f4f7f9', fog: '#f4f7f9', water: '#dde9f0', land: '#ffffff', stone: '#eef1f3', cope: '#1e2d36', wall: '#e9eef1', hull: '#ffffff', deck: '#ffffff', bridge: '#ffffff', hulls: ['#ffffff'], conts: ['#f3f5f6'], line: '#1e2d36', edge: '#1e2d36', grid: '#8bb0c4', foam: '#ffffff', player: '#ffffff', mark: '#c4302b', sun: 1, hemi: 1 };
  if (look === 'real') return dark
    ? { bg: '#16293a', fog: '#16293a', water: '#0d3144', land: '#363c38', stone: '#4b5350', cope: '#6b7773', wall: '#424a47', hull: '#8a3a30', deck: '#5b645f', bridge: '#c9d2d4', hulls: ['#7a4a40', '#3f5f7f', '#8d7a45', '#456a52', '#6a757b', '#2f6f6f'], conts: ['#9c4a3a', '#3d6a9a', '#a3873a', '#4f7f58', '#7a8a90', '#3d8a8a'], line: '#ffd166', edge: '#000000', grid: '#2a566a', foam: '#d8eef7', player: '#d9473a', mark: '#ffd166', sun: 0.55, hemi: 0.6 }
    : { bg: '#bcd6e8', fog: '#bcd6e8', water: '#2b7a99', land: '#a7a392', stone: '#8d8c84', cope: '#c9c6ba', wall: '#7d7d77', hull: '#b5362c', deck: '#cfc8b8', bridge: '#f4f4f0', hulls: ['#7f4b42', '#3f6a92', '#a68a45', '#4f7f58', '#7a858b', '#357f7f'], conts: ['#b5624d', '#4c78a8', '#c9a24a', '#6a9a6e', '#9aa5ab', '#4a9a9a'], line: '#ffd166', edge: '#000000', grid: '#3f93b4', foam: '#ffffff', player: '#c9382d', mark: '#ffd166', sun: 1.05, hemi: 0.85 };
  const sea = c.sea || (dark ? '#0b1a22' : '#d2e6ee'), land = c.land || (dark ? '#1b2623' : '#e6dfc8'), stone = c.stone || (dark ? '#3a4a47' : '#a39c85'), acc = c.accent || (dark ? '#4cc3e3' : '#0a6987');
  const water = mix(sea, acc, dark ? 0.16 : 0.22);
  return {
    bg: mix(water, dark ? '#000000' : '#ffffff', dark ? 0.25 : 0.45), fog: mix(water, dark ? '#000000' : '#ffffff', dark ? 0.25 : 0.45), water, land, stone, cope: mix(stone, dark ? '#ffffff' : '#000000', 0.25), wall: mix(stone, dark ? '#000000' : '#000000', 0.18),
    hull: acc, deck: mix(c.deck || '#566b74', '#ffffff', dark ? 0.0 : 0.55), bridge: dark ? '#dbe6ea' : '#f3f6f7',
    hulls: HUES.map((h) => mix(h, dark ? '#445058' : '#aab4b9', 0.35)), conts: HUES.map((h) => mix(h, dark ? '#445058' : '#c8d0d3', 0.15)),
    line: dark ? '#f0b23c' : '#b45f00', edge: '#000000', grid: mix(water, dark ? '#ffffff' : '#000000', 0.12), foam: '#ffffff', player: dark ? mix(acc, '#000000', 0.15) : mix(acc, '#000000', 0.1), mark: dark ? '#4fd18b' : '#1c8749', sun: 0.9, hemi: dark ? 0.75 : 0.95,
  };
}

// ---------- scalanie brył w jedną siatkę z kolorami wierzchołków ----------
function acc() { return { p: [], n: [], c: [], tris: 0 }; }
function addGeo(THREE, A, geo, color, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  const pos = g.attributes.position, cnt = pos.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  A.p.push(pos.array); A.n.push(g.attributes.normal.array);
  if (color === 'own') { A.c.push(g.attributes.color.array); A.tris += cnt / 3; g.dispose(); return; }        // kolory wierzchołków już w siatce (statek z buildShipGeo)
  const col = new Float32Array(cnt * 3), cs = Array.isArray(color) ? color : null;     // tablica = kolor osobno dla grup (0: pokrywy, 1: boki)
  if (cs && g.groups && g.groups.length) {
    for (const gr of g.groups) { const k = cs[Math.min(gr.materialIndex || 0, cs.length - 1)]; for (let i = gr.start; i < gr.start + gr.count; i++) { col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; } }
  } else { const k = cs ? cs[0] : color; for (let i = 0; i < cnt; i++) { col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; } }
  A.c.push(col); A.tris += cnt / 3;
  g.dispose();
}
function finish(THREE, A) {
  const cat = (arrs) => { let n = 0; for (const a of arrs) n += a.length; const out = new Float32Array(n); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(cat(A.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(A.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(cat(A.c), 3));
  g.computeBoundingSphere(); g.userData.tris = A.tris;
  return g;
}

// ---------- bryła statku ----------
// sp: { key, L, B, T, Tl, outline: [[bx, by]…] (dziób = +bx, prawa burta = +by), decor: [{ x0, x1, w, kind, y0?, y1? }…], variant, player, hideBridge? (indeks wpisu decor pominięty przy rysowaniu) }
// Zwraca BufferGeometry w układzie statku (dziób w −Z, prawa burta w +X, woda na Y = 0) z kolorami wierzchołków.
export function buildShipGeo(THREE, sp, P) {
  const { L, B, T } = sp, dm = shipDims(sp.key, L, B, T, sp.Tl), A = acc(), C = (h) => new THREE.Color(h), half = B / 2;
  const hullC = sp.player ? P.player : P.hulls[(sp.variant || 0) % P.hulls.length], deckC = sp.player ? P.deck : mix(P.deck, '#808a90', 0.25);
  const shape = new THREE.Shape(sp.outline.map(([bx, by]) => new THREE.Vector2(by, bx)));
  const hull = new THREE.ExtrudeGeometry(shape, { depth: dm.D, bevelEnabled: false, curveSegments: 1, steps: 1 });
  hull.rotateX(-Math.PI / 2); hull.translate(0, -T, 0);
  addGeo(THREE, A, hull, [C(deckC), C(hullC)]); hull.dispose();
  const box = (bx0, bx1, by0, by1, h, color, y0 = dm.F) => {
    const g = new THREE.BoxGeometry(Math.max(0.05, by1 - by0), h, Math.max(0.05, bx1 - bx0));
    g.translate((by0 + by1) / 2, y0 + h / 2, -(bx0 + bx1) / 2); addGeo(THREE, A, g, color); g.dispose();
  };
  const dec = sp.decor || [];
  dec.forEach((d, k) => {
    if (k === sp.hideBridge) return;                                   // widok z mostka: dom, w którym stoi kamera, nie jest rysowany
    const x0 = d.x0 * L, x1 = d.x1 * L;
    if (d.kind === 'bridge') {
      const y0 = d.y0 != null ? d.y0 * half : -d.w * half, y1 = d.y1 != null ? d.y1 * half : d.w * half, h = dm.bridgeH * (sp.key === 'carrier' || sp.key === 'carrierw' ? 1.5 : sp.key === 'heavylift' && d.x0 < 0.3 ? 0.5 : 1);   // statek ciężarowy: niskie kasztele na rogach pokładu, wysoka nadbudówka tylko na dziobie
      box(x0, x1, y0, y1, h, C(P.bridge));
      if (L > 30 && sp.key !== 'carrier' && sp.key !== 'carrierw') box(x0 + (x1 - x0) * 0.15, x1 - (x1 - x0) * 0.15, y0 * 0.7, y1 * 0.7, Math.max(0.8, h * 0.22), C(mix(P.bridge, '#000000', 0.18)), dm.F + h);   // sterówka nad nadbudówką
    } else if (d.kind === 'line') {
      const w = d.w * half * (d.w < 0.1 ? 0.25 : 1); box(x0, x1, -w, w, dm.mode === 'tank' ? 0.9 : 0.5, C(mix(deckC, '#000000', 0.25)));
    } else if (d.kind === 'sphere') {                                  // kula zbiornika Moss: sfera osadzona w pokładzie (wystaje ok. 0,65 średnicy)
      const r = Math.min((x1 - x0) / 2, d.w * half), g = new THREE.SphereGeometry(r, 20, 14);
      g.translate(0, dm.F + 0.3 * r, -(x0 + x1) / 2); addGeo(THREE, A, g, C(mix(P.bridge, '#ffffff', 0.25))); g.dispose();
    } else if (dm.mode === 'cont') {                                    // rząd ładowni: trzy stosy kontenerów w poprzek, każdy innej wysokości i barwy
      const w = d.w * half, n = 3, sw = (2 * w) / n;
      for (let i = 0; i < n; i++) {
        const hh = dm.contH * (0.65 + 0.35 * (((k * 7 + i * 3 + (sp.variant || 0)) % 5) / 4));
        box(x0, x1, -w + i * sw + 0.12, -w + (i + 1) * sw - 0.12, hh, C(P.conts[(k * 2 + i + (sp.variant || 0)) % P.conts.length]));
      }
    } else if (dm.mode === 'rig') {                                     // platforma na pokładzie: kadłub platformy, cztery podniesione nogi kratownicowe (bryły), żuraw i heliport
      const w = d.w * half, ph = 9, lw = 3.6, lh = 0.3 * L, rc = C(mix(P.bridge, hullC, 0.2)), lc = C(mix(deckC, '#000000', 0.35));
      box(x0, x1, -w, w, ph, rc);
      for (const fx of [0.14, 0.86]) for (const fy of [-0.72, 0.72]) { const lx = x0 + (x1 - x0) * fx, ly = w * fy; box(lx - lw / 2, lx + lw / 2, ly - lw / 2, ly + lw / 2, lh, lc, dm.F + ph); }
      box(x0 + (x1 - x0) * 0.46, x0 + (x1 - x0) * 0.56, w * 0.5, w * 0.78, 0.14 * L, C(P.bridge), dm.F + ph);
      box(x1 - 14, x1 - 2, -w * 0.15, w * 0.15, 3, C(mix(P.bridge, '#000000', 0.25)), dm.F + ph);
    } else if (dm.mode === 'block') box(x0, x1, -d.w * half, d.w * half, dm.blockH, C(mix(P.bridge, hullC, 0.35)));
    else if (dm.mode === 'deck') box(x0, x1, -d.w * half, d.w * half, 0.7, C(mix(deckC, '#000000', 0.15)));
    else box(x0, x1, -d.w * half, d.w * half, dm.hatchH, C(mix(deckC, '#000000', 0.12)));
  });
  return finish(THREE, A);
}

// Teren: woda (płaszczyzna), lądy i nabrzeża z dokładnych konturów portu. Lądem jest wszystko poza pierścieniami wody, więc górę lądu robimy jednym kształtem (duży prostokąt
// z dziurami = woda); pierścienie wody dotykające brzegu okna danych przesuwamy o XF na zewnątrz (woda ciągnie się dalej jak w 2D). Ściany i obrzeże nabrzeży powstają z
// `P.edges` (odcinki ≤ 25 m między wodą a lądem, policzone dla kontaktu), z pominięciem obrysów statków stojących.
export function buildTerrain(THREE, P, kindAt, KV) {
  const X = P.ext, on = (v, w) => Math.abs(v - w) < 0.05, V2 = (n, e) => new THREE.Vector2(e, n);
  const rings = P.water.map((ring) => {
    const pts = ring.map(([n, e]) => [n, e]), m = pts.length;
    if (X) {
      const dn = new Float64Array(m), de = new Float64Array(m);
      for (let k = 0; k < m; k++) {
        const a = ring[k], b = ring[(k + 1) % m];
        const s = on(a[0], X[1]) && on(b[0], X[1]) ? ['n', 1] : on(a[0], X[0]) && on(b[0], X[0]) ? ['n', -1] : on(a[1], X[3]) && on(b[1], X[3]) ? ['e', 1] : on(a[1], X[2]) && on(b[1], X[2]) ? ['e', -1] : null;
        if (!s) continue;
        for (const i of [k, (k + 1) % m]) { if (s[0] === 'n') dn[i] = s[1] * XF; else de[i] = s[1] * XF; }
      }
      for (let k = 0; k < m; k++) { pts[k][0] += dn[k]; pts[k][1] += de[k]; }
    }
    return pts;
  });
  const R0 = XF * 3, outer = new THREE.Shape([new THREE.Vector2(-R0, -R0), new THREE.Vector2(R0, -R0), new THREE.Vector2(R0, R0), new THREE.Vector2(-R0, R0)]);
  for (const r of rings) outer.holes.push(new THREE.Path(r.map(([n, e]) => V2(n, e))));
  const top = new THREE.ShapeGeometry(outer); top.rotateX(-Math.PI / 2); top.translate(0, QUAY_H, 0);
  // wyspy, główki, pirsy z danych (nałożone na wodę)
  const isl = { land: [], stone: [] };
  for (const l of P.L) {
    if (!l.p || l.p.length < 3) continue;
    const g = new THREE.ShapeGeometry(new THREE.Shape(l.p.map(([n, e]) => V2(n, e)))); g.rotateX(-Math.PI / 2); g.translate(0, QUAY_H + (l.k === 'shore' ? 0.012 : 0.024), 0);
    (l.k === 'shore' ? isl.land : isl.stone).push(g);
  }
  const mergeSimple = (arr) => {
    if (!arr.length) return null;
    const A = acc(); const k = new THREE.Color(1, 1, 1);
    for (const g of arr) { addGeo(THREE, A, g, k); g.dispose(); }
    const out = finish(THREE, A); out.deleteAttribute('color'); return out;
  };
  // ściany i obrzeże
  const wp = [], wn = [], cp = [], cn = [];
  let nEdges = 0;
  for (const [a, b] of P.edges || []) {
    const dn = b[0] - a[0], de = b[1] - a[1], Ln = Math.hypot(dn, de); if (Ln < 1e-6) continue;
    const pn = -de / Ln, pe = dn / Ln, mn = (a[0] + b[0]) / 2, me = (a[1] + b[1]) / 2;
    const k1 = kindAt(mn + pn * 0.8, me + pe * 0.8), k2 = kindAt(mn - pn * 0.8, me - pe * 0.8), w1 = k1 === 0 || k1 === KV, w2 = k2 === 0 || k2 === KV;
    if (w1 === w2) continue;
    const ln = w1 ? [-pn, -pe] : [pn, pe];            // normalna w stronę lądu (n, e)
    const ax = a[1], az = -a[0], bx = b[1], bz = -b[0], nx = -ln[1], nz = ln[0];   // normalna w stronę wody w układzie 3D: (x = e, z = −n)
    const y1 = QUAY_H, y0 = -1.2;
    wp.push(ax, y1, az, bx, y1, bz, bx, y0, bz, ax, y1, az, bx, y0, bz, ax, y0, az);
    for (let i = 0; i < 6; i++) wn.push(nx, 0, nz);
    const cw = 0.9, cx = ln[1] * cw, cz = -ln[0] * cw, yc = QUAY_H + 0.03;
    cp.push(ax, yc, az, bx, yc, bz, bx + cx, yc, bz + cz, ax, yc, az, bx + cx, yc, bz + cz, ax + cx, yc, az + cz);
    for (let i = 0; i < 6; i++) cn.push(0, 1, 0);
    nEdges++;
  }
  const mk = (p, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; };
  return { top, land: mergeSimple(isl.land), stone: mergeSimple(isl.stone), walls: wp.length ? mk(wp, wn) : null, cope: cp.length ? mk(cp, cn) : null, edges: nEdges, rings: rings.length };
}

// Siatka na kaflach 100 m (tekstura 256 px): delikatna faktura i linie siatki na granicach kafla (ułatwiają ocenę prędkości i odległości).
function gridTex(THREE, base, line, noise, kind, lines = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  let s = kind === 'water' ? 12345 : 777; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.globalAlpha = noise;
  for (let i = 0; i < 150; i++) { const x = rnd() * 256, y = rnd() * 256, w = 6 + rnd() * 26; g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#000000'; g.globalAlpha = noise * (0.3 + rnd() * 0.7); if (kind === 'water') g.fillRect(x, y, w, 1.4); else g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3); }
  if (lines) { g.globalAlpha = 0.7; g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- ślad z piany ----------
function newWake(THREE, maxPts) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(maxPts * 2 * 3), col = new Float32Array(maxPts * 2 * 4), idx = [];
  for (let i = 0; i < maxPts - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx); g.setDrawRange(0, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return { geo: g, pos, col, max: maxPts };
}
function fillWake(w, pts, L, B, tNow, life, foam) {
  const n = Math.min(pts.length, w.max); let o = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[pts.length - n + i], age = tNow - p.t, c = Math.cos(p.psi), s = Math.sin(p.psi);
    const sx = p.y - 0.46 * L * s, sn = p.x - 0.46 * L * c;                         // rufa (e, n)
    const hw = 0.5 * B * (0.85 + 0.05 * age) + 0.2, k = Math.max(0, 1 - age / life), a = Math.min(1, Math.max(0, (p.v - 0.6) / 3.2)) * Math.pow(k, 1.3) * 0.75;
    // prostopadle do kursu: (n, e) → (−s, c) w prawo od dziobu
    const rx = sx + c * hw, rn = sn - s * hw, lx = sx - c * hw, ln = sn + s * hw;
    w.pos[o * 6] = lx; w.pos[o * 6 + 1] = 0.07; w.pos[o * 6 + 2] = -ln; w.pos[o * 6 + 3] = rx; w.pos[o * 6 + 4] = 0.07; w.pos[o * 6 + 5] = -rn;
    for (let q = 0; q < 2; q++) { const j = o * 8 + q * 4; w.col[j] = foam.r; w.col[j + 1] = foam.g; w.col[j + 2] = foam.b; w.col[j + 3] = a * (i === 0 ? 0 : 1); }
    o++;
  }
  w.geo.attributes.position.needsUpdate = true; w.geo.attributes.color.needsUpdate = true;
  w.geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
}

// ---------- scena ----------
// cfg: { R (replay.mjs), rec, port, kindAt(n, e), KV, ship: { key, L, B, T, Tl, outline, decor }, vesselSpec(v) → { key, L, B, T, outline, decor, variant }, tugs: { nF, nA, bx },
//        mission: { type, berth, gate }, look, css, dark, dpr, w, h, bounds?: [n0, n1, e0, e1] (obszar do zbudowania zamiast drogi z zapisu), eye?: { x, y, h, house, yaw, pitch, fov } (kamera w oku, patrz setEye) }
export function createReplay3D(THREE, canvas, cfg) {
  const R = cfg.R, rec = cfg.rec, P = cfg.port, ship = cfg.ship, t0 = performance.now();
  let look = cfg.look || 'maket', dark = !!cfg.dark, pal = paletteFor(look, cfg.css, dark), W = cfg.w || 800, H = cfg.h || 600, dpr = Math.min(cfg.dpr || 1, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  const camera = new THREE.PerspectiveCamera(50, W / H, 0.5, 1e5);
  const Lmax = ship.L, bounds = cfg.bounds || R.recBounds(rec);
  const span = Math.max(bounds[1] - bounds[0], bounds[3] - bounds[2]);
  const cam = { yaw: 0, pitch: 38 * Math.PI / 180, dist: 0, tx: 0, tz: 0, chase: false, dMin: Math.max(8, 0.7 * Lmax), dMax: Math.min(6000, Math.max(500, 60 * Lmax, 1.6 * span)) };
  cam.dist = Math.max(cam.dMin * 1.5, Math.min(cam.dMax, 3.2 * Lmax + 25));
  const view = { psi: 0, x: 0, z: 0 };                           // statek gracza w chwili t (świat 3D)
  let terr = null, scene = null, light = null, sun = null, water = null, landTex = null, waterTex = null, landTop = null;
  let playerObj = null, tugObjs = [], statics = null, wakes = [], npcObjs = new Map(), lineObjs = [], marks = [], disposeList = [];
  let curT = rec.n ? R.recStart(rec) : 0, stats = { tris: 0, terrainMs: 0, edges: 0, statics: 0 };
  let eye = cfg.eye ? { x: 0, y: 0, h: 3, house: -1, yaw: 0, pitch: 0, fov: 70, ...cfg.eye } : null, sky = null;     // widok z mostka: oko w układzie statku (x dziób +, y prawa burta +, h nad wodą [m]), kąty w stopniach

  const col = (h) => new THREE.Color(h);
  const mat = (color, o = {}) => {
    if (look === 'tech') { const { shiny, ...r } = o; return new THREE.MeshBasicMaterial({ color, ...r }); }
    if (look === 'real' && o.shiny) { const { shiny, ...r } = o; return new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x667788, ...r }); }
    const { shiny, ...r } = o; return new THREE.MeshLambertMaterial({ color, ...r });
  };
  const own = (x) => { disposeList.push(x); return x; };
  const edgesOf = (geo, parent) => { if (look !== 'tech') return; const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), own(new THREE.LineBasicMaterial({ color: pal.edge }))); parent.add(e); };

  function terrainOnce() {
    if (terr) return;
    const a = performance.now();
    terr = buildTerrain(THREE, P, cfg.kindAt, cfg.KV);
    stats.terrainMs = performance.now() - a; stats.edges = terr.edges;
  }

  function placeVessel(obj, n, e, psi) { obj.position.set(e, 0, -n); obj.rotation.y = -psi; }
  function makeVessel(spec, player) {
    const g = buildShipGeo(THREE, { ...spec, player, hideBridge: player && eye && eye.house >= 0 ? eye.house : undefined }, pal);
    const m = own(mat(0xffffff, { vertexColors: look !== 'tech', transparent: !player, polygonOffset: look === 'tech', polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    if (look === 'tech') m.color.set(player ? pal.player : pal.hull);
    const mesh = new THREE.Mesh(g, m); own(g);
    mesh.castShadow = look === 'real'; mesh.receiveShadow = look === 'real';
    const root = new THREE.Group(); root.add(mesh); edgesOf(g, root);
    // obrys piany przy kadłubie (tylko gdy płynie): kontur powiększony o ok. 0,5 m i szersze zakończenie
    const sh = new THREE.Shape(spec.outline.map(([bx, by]) => new THREE.Vector2(by * 1.0, bx * 1.0))), hg = new THREE.ShapeGeometry(sh); hg.rotateX(-Math.PI / 2); hg.translate(0, 0.045, 0);
    const kz = 1 + 1.6 / Math.max(spec.L, 6), kx = 1 + 1.4 / Math.max(spec.B, 2), hm = own(new THREE.MeshBasicMaterial({ color: pal.foam, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const halo = new THREE.Mesh(own(hg), hm); halo.scale.set(kx, 1, kz); halo.renderOrder = 2;
    root.add(halo); scene.add(root);
    return { root, mesh, halo, m, hm, wake: null, L: spec.L, B: spec.B };
  }
  function makeWakeFor(L, B) {
    const w = newWake(THREE, 170), m = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    const mesh = new THREE.Mesh(own(w.geo), m); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
    return { w, mesh, L, B };
  }

  function build() {
    // zwolnij poprzedni wygląd (geometria terenu zostaje w pamięci podręcznej)
    for (const o of disposeList) o.dispose && o.dispose();
    disposeList = []; wakes = []; npcObjs = new Map(); tugObjs = []; lineObjs = []; marks = []; playerObj = null; statics = null;
    if (scene) scene.clear();
    pal = paletteFor(look, cfg.css, dark);
    scene = new THREE.Scene();
    scene.background = col(pal.bg);
    sky = null;
    const fogFar = Math.max(2500, cam.dMax * 1.7); scene.fog = new THREE.Fog(pal.fog, fogFar * 0.3, fogFar); cam.fogFar = fogFar;
    renderer.shadowMap.enabled = look === 'real'; renderer.shadowMap.type = THREE.PCFShadowMap;
    // światła
    light = null; sun = null;
    if (look !== 'tech') {
      light = new THREE.HemisphereLight(look === 'real' ? 0xdfeeff : 0xffffff, look === 'real' ? 0x556677 : 0x8a9aa4, pal.hemi * (look === 'real' ? 1.7 : 2.0)); scene.add(light);
      sun = new THREE.DirectionalLight(0xfff4e0, pal.sun * (look === 'real' ? 2.2 : 1.5)); sun.position.set(-0.5, 0.8, 0.35).multiplyScalar(400); scene.add(sun); scene.add(sun.target);
      if (look === 'real') { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; const e = Math.min(400, 1.4 * Lmax + 80); sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 10; sc.far = 1500; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4; }
    }
    // teren
    terrainOnce();
    waterTex = own(gridTex(THREE, pal.water, pal.grid, look === 'tech' ? 0.0 : 0.10, 'water')); landTex = own(gridTex(THREE, pal.land, mix(pal.land, dark ? '#ffffff' : '#000000', 0.12), look === 'tech' ? 0.0 : 0.05, 'land'));
    landTex.repeat.set(1 / TILE, 1 / TILE);
    const WS = Math.ceil((cam.fogFar * 1.6) / TILE) * TILE, wg = own(new THREE.PlaneGeometry(WS * 2, WS * 2)); wg.rotateX(-Math.PI / 2);
    waterTex.repeat.set(WS * 2 / TILE, WS * 2 / TILE);
    const wm = own(mat(0xffffff, { map: waterTex, shiny: true })); water = new THREE.Mesh(wg, wm); water.receiveShadow = look === 'real'; scene.add(water); cam.WS = WS;
    const lm = own(mat(0xffffff, { map: landTex })); landTop = new THREE.Mesh(terr.top, lm); landTop.receiveShadow = look === 'real'; scene.add(landTop);
    const flat = (g, c, off = 0) => { if (!g) return; const m = own(mat(c, { polygonOffset: true, polygonOffsetFactor: -1 - off, polygonOffsetUnits: -1 - off })); const me = new THREE.Mesh(g, m); me.receiveShadow = look === 'real'; scene.add(me); };
    flat(terr.land, pal.land, 0); flat(terr.stone, pal.stone, 1);
    if (terr.walls) { const m = own(mat(pal.wall, { side: THREE.DoubleSide })); const me = new THREE.Mesh(terr.walls, m); me.receiveShadow = look === 'real'; scene.add(me); }
    if (terr.cope) { const m = own(mat(pal.cope, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); scene.add(new THREE.Mesh(terr.cope, m)); }
    stats.tris = 0;
    // statki stojące (jedna siatka, kolory wierzchołków)
    if (P.V && P.V.length && cfg.vesselSpec) {
      const A = acc(), pad = 3200; let cnt = 0;
      for (const v of P.V) {
        if (v.n < bounds[0] - pad || v.n > bounds[1] + pad || v.e < bounds[2] - pad || v.e > bounds[3] + pad) continue;
        const sp = cfg.vesselSpec(v), g = buildShipGeo(THREE, { ...sp, player: false }, pal);
        const mt = new THREE.Matrix4().makeRotationY(-v.psi).setPosition(v.e, 0, -v.n);
        addGeo(THREE, A, g, 'own', mt); g.dispose(); cnt++;
      }
      if (cnt) {
        const sg = finish(THREE, A), sm = own(mat(0xffffff, { vertexColors: look !== 'tech', polygonOffset: look === 'tech', polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        if (look === 'tech') sm.color.set(pal.hull);
        const me = new THREE.Mesh(sg, sm); me.castShadow = look === 'real'; me.receiveShadow = look === 'real'; own(sg); scene.add(me);
        if (look === 'tech') edgesOf(sg, me);
        stats.statics = cnt; stats.tris += sg.userData.tris;
      }
    }
    // statek gracza, holowniki, liny
    playerObj = makeVessel(ship, true); stats.tris += playerObj.mesh.geometry.userData.tris;
    playerObj.wake = makeWakeFor(ship.L, ship.B); wakes.push(playerObj.wake);
    if (cfg.tugs && (cfg.tugs.nF || cfg.tugs.nA) && cfg.tugSpec) {
      const tow = look === 'tech' ? pal.line : ((cfg.css && cfg.css.assist) || (dark ? '#a094ff' : '#5a49cf'));       // lina holownicza: kolor pomocy bocznej z gry
      const mk = (grp, i, n) => {
        const v = makeVessel({ ...cfg.tugSpec, variant: 4 }, false); v.root.visible = false; v.m.opacity = 1; v.m.transparent = true;
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
        const lm = own(new THREE.LineBasicMaterial({ color: tow, transparent: true, opacity: 1 })), line = new THREE.Line(own(lg), lm); line.frustumCulled = false; line.visible = false; scene.add(line);
        return { v, grp, i, n, line, lm };
      };
      for (let i = 0; i < cfg.tugs.nF; i++) tugObjs.push(mk('b', i, cfg.tugs.nF));
      for (let i = 0; i < cfg.tugs.nA; i++) tugObjs.push(mk('s', i, cfg.tugs.nA));
    }
    for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const l = new THREE.Line(own(g), own(new THREE.LineBasicMaterial({ color: pal.line }))); l.frustumCulled = false; l.visible = false; scene.add(l); lineObjs.push(l); }
    // cele zadania: stanowisko przy nabrzeżu i linia celu
    const ms = cfg.mission || {};
    if (ms.type === 'berth' && ms.berth >= 0 && P.berths[ms.berth]) {
      const b = P.berths[ms.berth], w = b.w, ln = [-w[0], -w[1]], d = 3.2, p = [], q = [];
      const A = [b.a[1], -b.a[0]], Bq = [b.b[1], -b.b[0]], dx = ln[1] * d, dz = -ln[0] * d, y = QUAY_H + 0.06;
      p.push(A[0], y, A[1], Bq[0], y, Bq[1], Bq[0] + dx, y, Bq[1] + dz, A[0], y, A[1], Bq[0] + dx, y, Bq[1] + dz, A[0] + dx, y, A[1] + dz);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
      const m = own(new THREE.MeshBasicMaterial({ color: pal.mark, side: THREE.DoubleSide, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); const mk1 = new THREE.Mesh(own(g), m); scene.add(mk1); marks.push(mk1);
    }
    if (ms.type === 'gate' && ms.gate) {
      const [ga, gb] = ms.gate, A = [ga[1], -ga[0]], Bq = [gb[1], -gb[0]], hgt = 22;
      const p = [A[0], 0.1, A[1], Bq[0], 0.1, Bq[1], Bq[0], hgt, Bq[1], A[0], 0.1, A[1], Bq[0], hgt, Bq[1], A[0], hgt, A[1]];
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const m = own(new THREE.MeshBasicMaterial({ color: pal.mark, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false })); const gm = new THREE.Mesh(own(g), m); scene.add(gm); marks.push(gm);
      for (const q of [A, Bq]) { const pg = new THREE.CylinderGeometry(0.7, 0.7, hgt, 8); pg.translate(q[0], hgt / 2, q[1]); const pm = new THREE.Mesh(own(pg), own(new THREE.MeshBasicMaterial({ color: pal.mark }))); scene.add(pm); marks.push(pm); }
    }
    if (eye) addSky();
    setTime(curT);
  }

  // ---------- czas i kamera ----------
  const pose = {}, trail = [];
  function setTime(t) {
    curT = Math.max(R.recStart(rec), Math.min(t, R.recEnd(rec)));
    const p = R.poseAt(rec, curT, pose); if (!p) return;
    placeVessel(playerObj.root, p.x, p.y, p.psi);
    view.psi = p.psi; view.x = p.y; view.z = -p.x;
    const sp = Math.hypot(p.u, p.v);
    playerObj.hm.opacity = Math.min(0.75, Math.max(0, (sp - 0.4) / 3.0) * 0.8);
    playerObj.halo.visible = sp > 0.3;
    R.trailOf(rec, curT, 80, 0.5, trail); fillWake(playerObj.wake.w, trail, ship.L, ship.B, curT, 80, col(pal.foam));
    // holowniki: położenie, kurs i przezroczystość z zapisu (stan z tugs.mjs w grze, ten sam co w 2D): pchający stoi po stronie przeciwnej do siły dziobem do burty,
    // ciągnący po stronie siły na linie, wygaszony albo bez miejsca jest ukryty, a obchodząc statek płynie wokół dziobu lub rufy
    const c = Math.cos(p.psi), s = Math.sin(p.psi), T = cfg.tugs || {}, half = (T.len || 28) / 2;
    for (const t of tugObjs) {
      const gi = t.grp === 'b' ? 0 : 1, q = p.tg[gi], o = t.v.root, on = q.vis > 0.02;
      o.visible = on; t.line.visible = false; if (!on) continue;
      const lon = q.lon + (t.i - (t.n - 1) / 2) * (T.spacing || 14), lat = q.lat;
      placeVessel(o, p.x + lon * c - lat * s, p.y + lon * s + lat * c, p.psi + q.hd);
      t.v.m.opacity = q.vis; t.v.hm.opacity = 0;
      if (q.ln > 0.02) {                                                                // lina: od burty (±połowa szerokości kadłuba) do rufy holownika
        const hw = (T.hw && T.hw[gi]) || ship.B / 2, ys = Math.sign(lat) * hw, lonS = lon - half * Math.cos(q.hd), latS = lat - half * Math.sin(q.hd);
        const a = t.line.geometry.attributes.position.array, hy = Math.max(1.2, dm0.F * 0.6 + 0.6);
        a[0] = p.y + lon * s + ys * c; a[1] = hy; a[2] = -(p.x + lon * c - ys * s); a[3] = p.y + lonS * s + latS * c; a[4] = 2.2; a[5] = -(p.x + lonS * c - latS * s);
        t.line.geometry.attributes.position.needsUpdate = true; t.lm.opacity = q.ln; t.line.visible = true;
      }
    }
    // liny
    const ln = R.linesAt(rec, curT);
    lineObjs.forEach((o, i) => {
      const q = ln[i]; o.visible = !!q; if (!q) return;
      const ax = p.y + q[0] * s + q[1] * c, an = p.x + q[0] * c - q[1] * s, a = o.geometry.attributes.position.array;
      a[0] = ax; a[1] = Math.max(1.2, dm0.F * 0.6 + 0.6); a[2] = -an; a[3] = q[3]; a[4] = QUAY_H + 0.4; a[5] = -q[2];
      o.geometry.attributes.position.needsUpdate = true;
    });
    // jednostki ruchu
    const seen = new Set();
    for (const q of R.npcAt(rec, curT)) {
      const tr = q.tr; seen.add(tr.id);
      let o = npcObjs.get(tr.id);
      if (!o) {
        const spec = cfg.npcSpec(tr); o = makeVessel(spec, false); o.wake = makeWakeFor(tr.L, tr.B); o.tr = tr; npcObjs.set(tr.id, o); wakes.push(o.wake);
      }
      o.root.visible = true; placeVessel(o.root, q.x, q.y, q.psi); o.m.opacity = Math.max(0.0, q.a); o.root.visible = q.a > 0.03;
      const tp = R.npcTrail(tr, curT, 60, 0.5, o.tmp || (o.tmp = [])); fillWake(o.wake.w, tp, tr.L, tr.B, curT, 60, col(pal.foam)); o.wake.mesh.visible = true;
      const v = tp.length ? tp[tp.length - 1].v : 0; o.hm.opacity = Math.min(0.7, Math.max(0, (v - 0.4) / 3.0) * 0.8) * q.a; o.halo.visible = v > 0.3;
    }
    for (const [id, o] of npcObjs) if (!seen.has(id)) { o.root.visible = false; o.wake.mesh.visible = false; }
    updateCamera();
  }
  const dm0 = shipDims(ship.key, ship.L, ship.B, ship.T, ship.Tl);

  // ---------- widok z mostka: kamera w oku kapitana i niebo ----------
  // Niebo to duża kula z kolorami wierzchołków (horyzont w kolorze mgły, wyżej ciemniejszy błękit), idzie za kamerą; bez niej za horyzontem byłby jednolity kolor tła.
  function addSky() {
    const g = new THREE.SphereGeometry(1, 28, 14), pos = g.attributes.position, c = new Float32Array(pos.count * 3), h = col(pal.fog), z = col(mix(pal.fog, dark ? '#05101a' : '#2f6faa', 0.55)), k = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const e = Math.max(0, Math.min(1, pos.getY(i))); k.copy(h).lerp(z, Math.pow(e, 0.6)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    sky = new THREE.Mesh(own(g), own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false })));
    sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  function updateEye() {
    const root = playerObj.root, D = Math.PI / 180, yw = eye.yaw * D, pt = eye.pitch * D, cp = Math.cos(pt);
    root.updateMatrixWorld(true);
    _v.set(eye.y, eye.h, -eye.x); root.localToWorld(_v);                                                                 // oko: dziób to −Z statku, prawa burta +X
    _w.set(eye.y + Math.sin(yw) * cp * 100, eye.h + Math.sin(pt) * 100, -eye.x - Math.cos(yw) * cp * 100); root.localToWorld(_w);
    const far = cam.fogFar * 1.4;
    if (camera.fov !== eye.fov || camera.near !== 0.3 || camera.far !== far) { camera.fov = eye.fov; camera.near = 0.3; camera.far = far; camera.updateProjectionMatrix(); }
    camera.position.copy(_v); camera.lookAt(_w);
    if (water) { const S = TILE; water.position.set(Math.round(_v.x / S) * S, 0, Math.round(_v.z / S) * S); }
    if (sun) { sun.target.position.set(_v.x, 0, _v.z); sun.position.set(_v.x - 200, 320, _v.z + 140); sun.target.updateMatrixWorld(); }
    if (sky) { sky.position.copy(_v); sky.scale.setScalar(far * 0.85); }
  }
  function swapPlayerGeo() {                                          // kadłub gracza z domem albo bez niego (przy zmianie trybu bez przebudowy sceny)
    const g = buildShipGeo(THREE, { ...ship, player: true, hideBridge: eye && eye.house >= 0 ? eye.house : undefined }, pal), old = playerObj.mesh.geometry;
    playerObj.mesh.geometry = own(g); old.dispose();
  }
  function setEye(on, o = {}) {
    if (!on) {
      if (!eye) return;
      eye = null; swapPlayerGeo(); if (sky) { scene.remove(sky); sky = null; }
      camera.fov = 50; camera.near = 0.5; camera.far = 1e5; camera.updateProjectionMatrix(); updateCamera(); return;
    }
    const was = !!eye;
    eye = { x: 0, y: 0, h: 3, house: -1, yaw: 0, pitch: 0, fov: 70, ...(was ? eye : {}), ...o };
    if (!was) { swapPlayerGeo(); if (!sky) addSky(); }
    updateCamera();
  }
  function eyeView(o) { if (!eye) return; if (o.yaw != null) eye.yaw = o.yaw; if (o.pitch != null) eye.pitch = o.pitch; if (o.fov != null) eye.fov = o.fov; updateEye(); }

  function updateCamera() {
    if (eye) { updateEye(); return; }
    const yaw = cam.yaw + (cam.chase ? -view.psi : 0), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const tx = view.x + cam.tx, tz = view.z + cam.tz, ty = Math.max(0, dm0.F * 0.5);
    applyCam(tx + cam.dist * cp * Math.sin(yaw), ty + cam.dist * sp, tz + cam.dist * cp * Math.cos(yaw), tx, ty, tz, cam.dist);
    cam.eyeYaw = yaw;
  }
  // Ustawia kamerę (położenie, cel, płaszczyzny odcięcia) oraz to, co za nią podąża: kafel wody i słońce z cieniami. Wspólne dla podglądu i eksportu klatek.
  function applyCam(px, py, pz, tx, ty, tz, dist) {
    camera.position.set(px, py, pz);
    camera.near = Math.max(0.3, Math.min(60, dist / 60)); camera.far = cam.fogFar * 1.4 + dist * 2; camera.updateProjectionMatrix();
    camera.lookAt(tx, ty, tz);
    if (water) { const S = TILE; water.position.set(Math.round(tx / S) * S, 0, Math.round(tz / S) * S); }
    if (sun) { sun.target.position.set(tx, 0, tz); sun.position.set(tx - 200, 320, tz + 140); sun.target.updateMatrixWorld(); }
  }
  function render() { renderer.render(scene, camera); }
  function resize(w, h, d) {
    W = w; H = h; if (d) { dpr = Math.min(d, 2); renderer.setPixelRatio(dpr); }
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // ---------- eksport klatek (film dla modelu wideo, export.mjs) ----------
  // exportBegin przełącza renderer na rozmiar klipu (razy ss) i zdejmuje to, co przeszkadza w materiale dla modelu: linie siatki 100 m na wodzie i lądzie, znaczniki celu zadania.
  // exportPlan liczy kamerę dla wszystkich klatek (podąża / nieruchoma / obrót) i zakres głębi, exportFrame rysuje jedną klatkę (kolor albo głębia: bliżej = jaśniej),
  // exportEnd przywraca podgląd. Kamera podglądu (kąt, odległość, przesunięcie, tryb za statkiem) jest punktem wyjścia, a użytkownik nie traci swojego widoku.
  let ex = null, dmat = null;
  // `dark`, `css`: paleta (jasna albo nocna) na czas eksportu, niezależnie od motywu gry; po eksporcie wraca poprzednia.
  function exportBegin({ w, h, ss = 1, dark: dk, css }) {
    if (ex) exportEnd();
    ex = { w, h, ss, W, H, dpr, aspect: camera.aspect, t: curT, maps: null, dark0: dark, css0: cfg.css, rebuilt: false };
    renderer.setPixelRatio(1); renderer.setSize(w * ss, h * ss, false); camera.aspect = w / h;
    if ((dk !== undefined && !!dk !== dark) || (css && JSON.stringify(css) !== JSON.stringify(cfg.css))) {          // inna paleta niż w podglądzie: przebuduj scenę (teren zostaje w pamięci)
      if (dk !== undefined) dark = !!dk;
      if (css) cfg.css = css;
      build(); ex.rebuilt = true;
    }
    const wt = gridTex(THREE, pal.water, pal.grid, look === 'tech' ? 0.0 : 0.10, 'water', false), lt = gridTex(THREE, pal.land, mix(pal.land, dark ? '#ffffff' : '#000000', 0.12), look === 'tech' ? 0.0 : 0.05, 'land', false);
    wt.repeat.copy(waterTex.repeat); lt.repeat.copy(landTex.repeat);
    ex.maps = { water: water.material.map, land: landTop.material.map, wt, lt };
    water.material.map = wt; landTop.material.map = lt;
  }
  function exportEnd() {
    if (!ex) return;
    ex.maps.wt.dispose(); ex.maps.lt.dispose();
    if (ex.rebuilt) { dark = ex.dark0; cfg.css = ex.css0; build(); } else { water.material.map = ex.maps.water; landTop.material.map = ex.maps.land; }
    renderer.setPixelRatio(ex.dpr); renderer.setSize(ex.W, ex.H, false); camera.aspect = ex.aspect; camera.updateProjectionMatrix();
    const t = ex.t; ex = null; setTime(t); render();
  }
  // Kamera każdej klatki: punkt na orbicie wokół statku (jak w podglądzie; przy węższym kadrze niż ekran odsunięta, żeby szerokość widoku się zgadzała). Tryb `static`: kamera
  // stoi tam, gdzie była w pierwszej klatce, i tylko obraca się za statkiem; `orbit`: obrót wokół statku o orbitRad rad w ciągu klipu. Głębia: near/far obejmują statek z niewielkim zapasem (dalej czerń).
  // `fit` (ułamek 0…1): odległość dobrana tak, żeby długość statku zajmowała tyle szerokości kadru, niezależnie od przybliżenia podglądu; bez `fit` odległość z podglądu.
  function exportPlan(times, { mode = 'follow', orbitRad = 0, fit = null } = {}) {
    const n = times.length, aspE = ex ? ex.w / ex.h : camera.aspect, aspV = ex ? ex.aspect : camera.aspect;
    const dist = fit ? Math.max(4, Math.min(cam.dMax, ship.L / (fit * 2 * Math.tan(camera.fov * Math.PI / 360) * aspE))) : cam.dist * Math.max(1, aspV / aspE);
    const poses = [], p = {}, ty = Math.max(0, dm0.F * 0.5), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    let anchor = null, dmin = 1e18, dmax = 0;
    for (let i = 0; i < n; i++) {
      R.poseAt(rec, times[i], p);
      const tx = p.y + cam.tx, tz = -p.x + cam.tz, k = n > 1 ? i / (n - 1) : 0;
      const yaw = cam.yaw + (cam.chase ? -p.psi : 0) + (mode === 'orbit' ? orbitRad * k : 0);
      let pos = [tx + dist * cp * Math.sin(yaw), ty + dist * sp, tz + dist * cp * Math.cos(yaw)];
      if (mode === 'static') { if (!anchor) anchor = pos; pos = anchor; }
      const d = Math.hypot(pos[0] - tx, pos[1] - ty, pos[2] - tz); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
      poses.push({ pos, target: [tx, ty, tz], dist: d });
    }
    return { poses, near: Math.max(0.5, dmin - 0.35 * ship.L), far: dmax + 0.9 * ship.L, fov: camera.fov };   // zakres głębi ciasny wokół statku, żeby nadwodzie (kilkanaście metrów) dawało czytelny kontrast
  }
  function exportFrame({ t, pose, pass = 'rgb', near = 1, far = 1000 }) {
    if (!ex) throw new Error('exportBegin przed exportFrame');
    setTime(t);
    applyCam(pose.pos[0], pose.pos[1], pose.pos[2], pose.target[0], pose.target[1], pose.target[2], pose.dist);
    const depthPass = pass === 'depth', hid = [...marks];
    if (depthPass) { for (const wk of wakes) hid.push(wk.mesh); if (playerObj) hid.push(playerObj.halo); for (const o of npcObjs.values()) hid.push(o.halo); for (const o of tugObjs) hid.push(o.v.halo); }
    const was = hid.map((o) => o.visible); hid.forEach((o) => { o.visible = false; });
    const bg = scene.background, fog = scene.fog;
    try {
      if (depthPass) {
        if (!dmat) dmat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uNear: { value: 1 }, uFar: { value: 1000 } },
          vertexShader: 'varying float vD; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'uniform float uNear; uniform float uFar; varying float vD; void main() { float d = clamp((vD - uNear) / (uFar - uNear), 0.0, 1.0); gl_FragColor = vec4(vec3(1.0 - d), 1.0); }' });
        dmat.uniforms.uNear.value = near; dmat.uniforms.uFar.value = far;
        scene.background = new THREE.Color(0x000000); scene.fog = null; scene.overrideMaterial = dmat;
      }
      renderer.render(scene, camera);
    } finally { scene.overrideMaterial = null; scene.background = bg; scene.fog = fog; hid.forEach((o, i) => { o.visible = was[i]; }); }
  }
  // Małe podglądy wybranych klatek klipu (adresy JPEG) do okna eksportu; rysowane i przywracane w jednym zadaniu, więc podgląd na ekranie nie mruga.
  function exportPreview({ w, h, times, mode, orbitRad, fit, dark: dk, css, picks = [0, 0.5, 1], pass = 'rgb' }) {
    exportBegin({ w, h, ss: 1, dark: dk, css });
    try {
      const ep = exportPlan(times, { mode, orbitRad, fit }), out = [];
      for (const k of picks) { const i = Math.round(k * (times.length - 1)); exportFrame({ t: times[i], pose: ep.poses[i], pass }); out.push(renderer.domElement.toDataURL('image/jpeg', 0.82)); }
      return out;
    } finally { exportEnd(); }
  }
  // sterowanie kamerą
  const clampCam = () => { cam.pitch = Math.max(6 * Math.PI / 180, Math.min(88 * Math.PI / 180, cam.pitch)); cam.dist = Math.max(cam.dMin, Math.min(cam.dMax, cam.dist)); };
  const api = {
    cam, stats, get look() { return look; }, get time() { return curT; }, get eyeOn() { return !!eye; }, THREE, renderer, camera, setEye, eyeView,
    dbgMarks: () => marks.map((m) => m.visible), setTime, render, resize, exportBegin, exportPlan, exportFrame, exportEnd, exportPreview,
    orbit(dyaw, dpitch) { cam.yaw += dyaw; cam.pitch += dpitch; clampCam(); updateCamera(); },
    zoom(k) { cam.dist *= k; clampCam(); updateCamera(); },
    pan(dx, dz) { const y = cam.eyeYaw || 0; cam.tx += dx * Math.cos(y) + dz * Math.sin(y); cam.tz += -dx * Math.sin(y) + dz * Math.cos(y); updateCamera(); },
    recenter() { cam.tx = cam.tz = 0; updateCamera(); },
    preset(name) { if (name === 'top') cam.pitch = 86 * Math.PI / 180; else if (name === 'low') cam.pitch = 11 * Math.PI / 180; else cam.pitch = 38 * Math.PI / 180; clampCam(); updateCamera(); },
    setChase(on) { if (on === cam.chase) return; cam.yaw = on ? cam.eyeYaw + view.psi : cam.eyeYaw; cam.chase = on; updateCamera(); },
    setLook(l) { if (l === look) return; look = l; build(); },
    setDark(d) { if (d === dark) return; dark = d; build(); },
    screenOf(n, e, h = 0) { const v = new THREE.Vector3(e, h, -n).project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; },
    dispose() { if (ex) exportEnd(); if (dmat) { dmat.dispose(); dmat = null; } for (const o of disposeList) o.dispose && o.dispose(); disposeList = []; if (scene) scene.clear(); if (terr) for (const k of ['top', 'land', 'stone', 'walls', 'cope']) if (terr[k]) terr[k].dispose(); terr = null; renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* kontekst już zwolniony */ } },
    buildMs: 0,
  };
  build(); updateCamera();
  api.buildMs = performance.now() - t0;
  return api;
}
