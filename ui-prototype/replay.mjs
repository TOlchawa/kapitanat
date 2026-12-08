// Powtórka manewru: zapis przebiegu (statek gracza, jednostki ruchu, liny) i odtwarzanie z interpolacją. Czyste funkcje, bez przeglądarki i bez Three.js.
// Zapis powstaje podczas gry (template.html: `advance`), a odtwarza go widok 3D (replay3d.mjs). Nie jest to „nagranie nastaw do ponownego policzenia”: zapisujemy stan
// statku co 0,1 s czasu symulacji (położenie, kurs, prędkości, ster, obroty, siły holowników), bo wtedy powtórka nie zależy od fizyki, losowości jednostek ruchu ani wersji gry.
// Interpolacja liniowa (kurs po najkrótszym łuku) przy tym kroku jest niewidoczna: najszybsza jednostka w grze (motorówka, ok. 12 m/s) przesuwa się o 1,2 m na próbkę.

export const RC = { DT: 0.1, NDT: 0.2, MAX_T: 3 * 3600, EPS: 1e-6 };     // EPS: tolerancja siatki czasu (suma kroków 1/60 s ma błąd rzędu 1e-10 po kilku minutach)
// kanały próbki statku gracza (tablica płaska o kroku K)
// Od 2026-12-08 po nastawach tb, ts, thr idzie po pięć liczb na rząd holowników (dziób od 12, rufa od 17): przezroczystość, położenie poprzeczne i wzdłużne środka grupy w układzie statku [m],
// kurs holownika względem statku [rad] i przezroczystość liny (stan z tugs.mjs: wygaszony albo bez miejsca = 0, ciągnący ma linę).
export const CH = { t: 0, x: 1, y: 2, psi: 3, u: 4, v: 5, r: 6, rud: 7, nu: 8, tb: 9, ts: 10, thr: 11, tg0: 12, tg1: 17 };
export const TG_N = 5;
const K = 22;
export { K };

const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// meta: dowolny opis przebiegu (port, statek, misja, wiatr); zapis go tylko przechowuje.
export function newRec(meta = {}) {
  return { meta, n: 0, a: new Float64Array(K * 1024), next: 0, nextN: 0, npc: new Map(), ev: [], lines: [], over: false, done: false, result: null, lnLast: -1e9, lnCnt: 0 };
}

// Próbka statku gracza. s: stan z sim.mjs (x, y, psi, u, v, r, rudder, nu, t), c: nastawy poleceń (tugBow, tugStern, thr: −1…1) i opcjonalnie tp: [dziób, rufa],
// każdy [vis, lat, lon, hd, ln] albo null (statek nie ma holowników w tej grupie).
// Zapisujemy co RC.DT s czasu symulacji (na granicy kroku fizyki, więc czasy są równe co do 1/60 s), pierwsza próbka od razu.
export function recSample(rec, s, c = {}) {
  if (!rec || rec.over || rec.done) return false;
  if (s.t + RC.EPS < rec.next) return false;
  if (s.t > RC.MAX_T) { rec.over = true; return false; }
  return push(rec, s, c);
}
function push(rec, s, c) {
  if ((rec.n + 1) * K > rec.a.length) { const b = new Float64Array(rec.a.length * 2); b.set(rec.a); rec.a = b; }
  const o = rec.n * K, a = rec.a;
  a[o] = s.t; a[o + 1] = s.x; a[o + 2] = s.y; a[o + 3] = s.psi; a[o + 4] = s.u; a[o + 5] = s.v; a[o + 6] = s.r;
  a[o + 7] = s.rudder || 0; a[o + 8] = s.nu || 0; a[o + 9] = c.tugBow || 0; a[o + 10] = c.tugStern || 0; a[o + 11] = c.thr || 0;
  for (let g = 0; g < 2; g++) { const q = c.tp && c.tp[g]; for (let k = 0; k < TG_N; k++) a[o + 12 + g * TG_N + k] = q ? q[k] : 0; }
  rec.n++;
  rec.next = (Math.floor(s.t / RC.DT + RC.EPS) + 1) * RC.DT;
  return true;
}

// Jednostki ruchu (NPC): osobny ślad dla każdej, próbkowany co RC.NDT s. q: {id, cls, key, g, L, B, x, y, psi, a, ol, variant}.
export function recNpc(rec, T, list) {
  if (!rec || rec.over || rec.done || T + RC.EPS < rec.nextN) return;
  rec.nextN = (Math.floor(T / RC.NDT + RC.EPS) + 1) * RC.NDT;
  for (const q of list) {
    let tr = rec.npc.get(q.id);
    if (!tr) { tr = { id: q.id, cls: q.cls, key: q.key, g: q.g, L: q.L, B: q.B, ol: q.ol, variant: q.variant, d: [] }; rec.npc.set(q.id, tr); }
    const d = tr.d, n = d.length;
    if (n && d[n - 5] >= T - 1e-9) continue;                       // ta sama chwila (po cofnięciu i ponownym biegu zapis jest obcięty)
    d.push(T, q.x, q.y, q.psi, q.a == null ? 1 : q.a);
  }
}

// Zdarzenia (kolizja, zacumowanie, wejście holowników…): znacznik na osi czasu i napis.
export function recEvent(rec, t, type, text = '') { if (rec && !rec.over) rec.ev.push({ t, type, text }); }

// Liny cumownicze: lista [ax, ay, pn, pe, napięcie 0…1] (ax, ay: klucz na burcie, pn, pe: pachołek). Zapis przy zmianie liczby lin i raz na 0,5 s, póki są.
export function recLines(rec, t, lines) {
  if (!rec || rec.over || rec.done) return;
  const cnt = lines.length;
  if (cnt === 0 && rec.lnCnt === 0) return;
  if (cnt === rec.lnCnt && t - rec.lnLast < 0.5) return;
  rec.lnLast = t; rec.lnCnt = cnt;
  rec.lines.push({ t, l: lines.map((q) => q.slice()) });
}

// Koniec przebiegu: ostatnia próbka dokładnie w chwili zaliczenia (bez względu na siatkę 0,1 s) i opis wyniku.
export function recFinish(rec, s, c = {}, result = null) {
  if (!rec || rec.done) return;
  const n = rec.n, last = n ? rec.a[(n - 1) * K] : -1;
  if (s.t > last + 1e-6 && !rec.over) push(rec, s, c);
  rec.done = true; rec.result = result;
}

// Cofnięcie czasu w grze: odrzucamy wszystko, co zapisano po chwili t (przebieg do niej zostaje, dalsza gra dopisuje się od niej).
export function recTrunc(rec, t) {
  if (!rec) return;
  let lo = 0, hi = rec.n;
  while (lo < hi) { const m = (lo + hi) >> 1; if (rec.a[m * K] <= t + 1e-9) lo = m + 1; else hi = m; }
  rec.n = lo; rec.next = lo ? (Math.floor(rec.a[(lo - 1) * K] / RC.DT + RC.EPS) + 1) * RC.DT : 0;
  rec.nextN = Math.min(rec.nextN, Math.ceil(t / RC.NDT) * RC.NDT);
  for (const [id, tr] of rec.npc) {
    let n = tr.d.length / 5; while (n > 0 && tr.d[(n - 1) * 5] > t + 1e-9) n--;
    tr.d.length = n * 5; if (!n) rec.npc.delete(id);
  }
  rec.ev = rec.ev.filter((e) => e.t <= t + 1e-9);
  rec.lines = rec.lines.filter((e) => e.t <= t + 1e-9);
  rec.lnCnt = rec.lines.length ? rec.lines[rec.lines.length - 1].l.length : 0; rec.lnLast = rec.lines.length ? rec.lines[rec.lines.length - 1].t : -1e9;
  rec.done = false; rec.result = null; rec.over = false;
}

export const recStart = (rec) => (rec && rec.n ? rec.a[0] : 0);
export const recEnd = (rec) => (rec && rec.n ? rec.a[(rec.n - 1) * K] : 0);
export const recDur = (rec) => recEnd(rec) - recStart(rec);

// Stan statku gracza w chwili t (czas symulacji): interpolacja między sąsiednimi próbkami. Zwraca ten sam obiekt `out`, jeśli go podano.
export function poseAt(rec, t, out = {}) {
  const n = rec.n, a = rec.a;
  if (!n) return null;
  let lo = 0, hi = n - 1;
  if (t <= a[0]) { hi = 0; lo = 0; }
  else if (t >= a[hi * K]) lo = hi;
  else { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m * K] <= t) lo = m; else hi = m; } }
  const i = lo * K, j = Math.min(lo + 1, n - 1) * K, t0 = a[i], t1 = a[j];
  const f = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0, mix = (c) => a[i + c] + (a[j + c] - a[i + c]) * f;
  out.t = Math.max(a[0], Math.min(t, a[(n - 1) * K]));
  out.x = mix(1); out.y = mix(2); out.psi = a[i + 3] + wrapPi(a[j + 3] - a[i + 3]) * f;
  out.u = mix(4); out.v = mix(5); out.r = mix(6); out.rud = mix(7); out.nu = mix(8);
  out.tb = a[i + 9] + (a[j + 9] - a[i + 9]) * f; out.ts = a[i + 10] + (a[j + 10] - a[i + 10]) * f; out.thr = a[i + 11] + (a[j + 11] - a[i + 11]) * f;
  const tg = out.tg || (out.tg = [{}, {}]);                   // holowniki: [dziób, rufa] = { vis, lat, lon, hd, ln }
  for (let g = 0; g < 2; g++) { const q = tg[g], b = 12 + g * TG_N; q.vis = mix(b); q.lat = mix(b + 1); q.lon = mix(b + 2); q.hd = mix(b + 3); q.ln = mix(b + 4); }
  out.i = lo;
  return out;
}

// Jednostki ruchu widoczne w chwili t: tablica {tr, x, y, psi, a}. Ślad zaczyna się i kończy tam, gdzie zapis (jednostka pojawiła się i zniknęła).
export function npcAt(rec, t) {
  const out = [];
  for (const tr of rec.npc.values()) {
    const d = tr.d, n = d.length / 5; if (!n) continue;
    if (t < d[0] - 1e-9 || t > d[(n - 1) * 5] + RC.NDT) continue;
    let lo = 0, hi = n - 1;
    if (t >= d[hi * 5]) lo = hi; else if (t <= d[0]) hi = 0; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m * 5] <= t) lo = m; else hi = m; }
    const i = lo * 5, j = Math.min(lo + 1, n - 1) * 5, t0 = d[i], t1 = d[j], f = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
    out.push({ tr, x: d[i + 1] + (d[j + 1] - d[i + 1]) * f, y: d[i + 2] + (d[j + 2] - d[i + 2]) * f, psi: d[i + 3] + wrapPi(d[j + 3] - d[i + 3]) * f, a: d[i + 4] + (d[j + 4] - d[i + 4]) * f });
  }
  return out;
}

// Liny w chwili t: ostatni zapis nie późniejszy niż t (pusty zapis zdejmuje liny).
export function linesAt(rec, t) {
  let r = null;
  for (let i = rec.lines.length - 1; i >= 0; i--) if (rec.lines[i].t <= t + 1e-9) { r = rec.lines[i]; break; }
  return r ? r.l : [];
}

// Ślad statku gracza: pozycje z ostatnich `span` s przed t co `step` s (od najstarszej do najnowszej), z prędkością do rysowania piany.
export function trailOf(rec, t, span, step, out = []) {
  out.length = 0;
  const t0 = Math.max(recStart(rec), t - span), p = {};
  for (let q = t0; q < t; q += step) { poseAt(rec, q, p); out.push({ t: q, x: p.x, y: p.y, psi: p.psi, v: Math.hypot(p.u, p.v) }); }
  poseAt(rec, t, p); out.push({ t, x: p.x, y: p.y, psi: p.psi, v: Math.hypot(p.u, p.v) });
  return out;
}
export function npcTrail(tr, t, span, step, out = []) {
  out.length = 0;
  const d = tr.d, n = d.length / 5; if (!n) return out;
  const at = (q) => {
    let lo = 0, hi = n - 1;
    if (q >= d[hi * 5]) lo = hi; else if (q <= d[0]) hi = 0; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m * 5] <= q) lo = m; else hi = m; }
    const i = lo * 5, j = Math.min(lo + 1, n - 1) * 5, f = d[j] > d[i] ? Math.max(0, Math.min(1, (q - d[i]) / (d[j] - d[i]))) : 0;
    return { t: q, x: d[i + 1] + (d[j + 1] - d[i + 1]) * f, y: d[i + 2] + (d[j + 2] - d[i + 2]) * f, psi: d[i + 3] + wrapPi(d[j + 3] - d[i + 3]) * f };
  };
  const tEnd = Math.min(t, d[(n - 1) * 5]);
  for (let q = Math.max(d[0], t - span); q < tEnd; q += step) out.push(at(q));
  out.push(at(tEnd));
  for (let k = 1; k < out.length; k++) out[k].v = Math.hypot(out[k].x - out[k - 1].x, out[k].y - out[k - 1].y) / Math.max(1e-6, out[k].t - out[k - 1].t);
  if (out.length) out[0].v = out.length > 1 ? out[1].v : 0;
  return out;
}

// Opis do paska powtórki: czas trwania, droga statku, największa prędkość, liczba zapisanych jednostek ruchu.
export function recSummary(rec) {
  let dist = 0, vmax = 0;
  for (let i = 0; i < rec.n; i++) {
    const o = i * K; vmax = Math.max(vmax, Math.hypot(rec.a[o + 4], rec.a[o + 5]));
    if (i) dist += Math.hypot(rec.a[o + 1] - rec.a[o - K + 1], rec.a[o + 2] - rec.a[o - K + 2]);
  }
  return { dur: recDur(rec), dist, vmax, n: rec.n, npc: rec.npc.size };
}

// Prostokąt ograniczający drogę statku [n0, n1, e0, e1] (do doboru obszaru, który trzeba zbudować w 3D).
export function recBounds(rec) {
  let a = 1e18, b = -1e18, c = 1e18, d = -1e18;
  for (let i = 0; i < rec.n; i++) { const x = rec.a[i * K + 1], y = rec.a[i * K + 2]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }
  return rec.n ? [a, b, c, d] : [0, 0, 0, 0];
}
