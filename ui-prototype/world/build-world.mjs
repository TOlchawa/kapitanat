// Natural Earth 50m land (domena publiczna) -> uproszczony zbiór lądów do mapy świata.
// Użycie: node build-world.mjs ne_50m_land.geojson world-land.json [tolerancja w stopniach]
// Wynik: { "u": 20, "rings": [[lon0,lat0,lon1,lat1,...], ...] } z współrzędnymi w jednostkach 1/20 stopnia.
import fs from 'fs';
const [, , inp = 'ne_50m_land.geojson', out = 'world-land.json', tolArg = '0.1'] = process.argv;
const tol = +tolArg, U = 20;
const gj = JSON.parse(fs.readFileSync(inp, 'utf8'));

function dp(pts, eps) {                                   // Douglas-Peucker, iteracyjnie
  const n = pts.length, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const st = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2; };

const rings = []; let inPts = 0;
for (const f of gj.features) {
  const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const p of polys) {
    const ring = p[0]; inPts += ring.length;                // tylko zewnętrzne kontury (jeziora pomijamy)
    if (area(ring) < 0.35) continue;                        // drobne wyspy poniżej ok. 0,35 stopnia kwadratowego
    const s = dp(ring, tol); if (s.length < 4) continue;
    const flat = []; let px = null, py = null;
    for (const [x, y] of s) { flat.push(Math.round(x * U), Math.round(Math.max(-85, Math.min(85, y)) * U)); }
    rings.push(flat);
  }
}
const json = JSON.stringify({ u: U, rings });
fs.writeFileSync(out, json);
console.log('wejście', inPts, 'punktów; wynik', rings.length, 'konturów,', rings.reduce((a, r) => a + r.length / 2, 0), 'punktów,', (json.length / 1024).toFixed(0), 'KB');
