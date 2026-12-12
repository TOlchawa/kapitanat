// Ilustracje gry kapitanat jako SVG (bez plików graficznych): sylwetki 17 statków na tle morza i nieba, „zdjęcie lotnicze” portu rysowane z prawdziwych
// kształtów portu z mapy gry, plakaty odblokowanych funkcji (rejsy, kanały, piraci) i awansu. Czyste funkcje zwracające tekst SVG, bez przeglądarki.
// build.mjs wkleja ten plik do template.html (bez słowa `export`), testy: node art.test.mjs.
// To rysunki, nie zdjęcia: gra jest jednym plikiem HTML bez zewnętrznych obrazków (licencje, rozmiar, praca offline).

let UID = 0;
const uid = () => 'a' + (++UID).toString(36);
const f1 = (x) => Math.round(x * 10) / 10;
const rect = (x, y, w, h, f, ex = '') => '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '" fill="' + f + '"' + ex + '/>';
const poly = (pts, f, ex = '') => '<polygon points="' + pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ') + '" fill="' + f + '"' + ex + '/>';
const circ = (x, y, r, f, ex = '') => '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" fill="' + f + '"' + ex + '/>';
const line = (x1, y1, x2, y2, s, w = 1.5, ex = '') => '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" stroke="' + s + '" stroke-width="' + w + '" stroke-linecap="round"' + ex + '/>';
const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export const BOX = [400, 110];       // pole rysunku statku; linia wodna na y = WL
const WL = 84;
const BOXES = ['#d9534f', '#f0ad4e', '#2f8fc7', '#4fa35b', '#2e5fa8', '#8e5ea2', '#d8d8d2', '#e8c33a', '#b8473f', '#3a9d9b'];
const WIN = '#2a3b4d', WHITE = '#f4f4ef', RED = '#a9362f', BLACK = '#232a31', GREY = '#8a949c', DGREY = '#5d6770';

// Kadłub z dziobem po prawej: lista punktów + paski (pas burtowy, kreska wodna) przycięte do kadłuba.
function hull(x0, x1, top, col, o = {}) {
  const bow = o.bow ?? 26, st = o.stern ?? 8, id = uid(), by = WL + 2;
  const pts = [[x0, top], [x1 - bow * 0.15, top], [x1 + (o.rake ?? 7), top - (o.sheer ?? 5)], [x1 - bow, by], [x0 + st, by], [x0 - 2, top + (by - top) * 0.4]];
  return '<clipPath id="' + id + '">' + poly(pts, '#000') + '</clipPath>' + poly(pts, col)
    + '<g clip-path="url(#' + id + ')">' + rect(x0 - 10, WL - 7, x1 - x0 + 40, 12, o.boot ?? RED) + (o.stripe ? rect(x0 - 10, top + 3, x1 - x0 + 40, 3, o.stripe) : '') + '</g>';
}
// Okna rzędem.
const windows = (x, y, w, n, h = 3) => { let s = ''; const g = w / n; for (let i = 0; i < n; i++) s += rect(x + i * g + g * 0.2, y, g * 0.6, h, WIN); return s; };
// Stos kontenerów: bay od x do x+w, tiers warstw po 6 px, ziarno koloru.
function stacks(x, w, base, tiers, seed, cw = 8) {
  const r = rnd(seed); let s = '';
  for (let i = 0; i < Math.floor(w / cw); i++) {
    const h = Math.max(1, tiers - (r() < 0.25 ? 1 : 0) - (r() < 0.1 ? 1 : 0));
    for (let j = 0; j < h; j++) s += rect(x + i * cw, base - (j + 1) * 6.4, cw - 0.8, 6, BOXES[Math.floor(r() * BOXES.length)]);
  }
  return s;
}
const funnel = (x, y, col, band) => poly([[x, y], [x + 13, y], [x + 11, y - 18], [x + 2, y - 18]], col) + rect(x + 2, y - 12, 9, 4, band);

const SHIPS_ART = {
  motorowka: () => hull(40, 340, 66, WHITE, { bow: 80, stern: 14, boot: '#2f6aa8', rake: 24, sheer: 14 }) + poly([[110, 66], [150, 40], [235, 40], [262, 66]], '#e9eef2') + poly([[155, 44], [228, 44], [246, 62], [150, 62]], '#7fb5d6') + rect(100, 68, 230, 3, '#2f6aa8') + line(278, 66, 300, 46, DGREY, 2) + rect(60, 50, 40, 16, '#2f6aa8', ' rx="3"'),
  kuterek: () => hull(50, 340, 60, '#2f6aa8', { bow: 40, stern: 12, boot: RED, stripe: WHITE, sheer: 8 }) + rect(230, 36, 56, 24, WHITE) + windows(234, 41, 48, 4, 6) + line(262, 36, 262, 8, DGREY, 2) + line(262, 12, 310, 36, DGREY, 1) + line(262, 12, 160, 56, DGREY, 1) + rect(120, 46, 50, 14, '#e8a33a', ' rx="2"') + circ(80, 56, 4, '#e8c33a') + circ(95, 56, 4, '#e8c33a'),
  kuter: () => hull(40, 350, 56, '#1f5f7a', { bow: 50, stern: 12, boot: RED, stripe: '#f0ad4e', sheer: 10 }) + rect(240, 28, 62, 28, WHITE) + windows(244, 34, 54, 5, 6) + rect(250, 20, 40, 8, WHITE) + line(276, 20, 276, 0, DGREY, 2) + line(276, 4, 330, 30, DGREY, 1) + poly([[70, 56], [74, 20], [84, 20], [88, 56]], '#c64a3a') + line(79, 20, 79, 8, DGREY, 2) + rect(110, 40, 90, 16, '#d7a03a', ' rx="3"') + line(98, 56, 98, 24, DGREY, 2) + line(98, 24, 150, 40, DGREY, 1),
  barka: () => hull(30, 360, 66, '#4d5b66', { bow: 18, stern: 6, boot: RED, rake: 4, sheer: 2 }) + poly([[60, 66], [90, 38], [190, 32], [270, 38], [320, 66]], '#2b2f33') + rect(332, 42, 26, 24, WHITE) + windows(335, 47, 20, 3, 6) + line(345, 42, 345, 28, DGREY, 2) + rect(36, 56, 320, 3, '#f0ad4e'),
  holownik: () => hull(60, 330, 62, RED, { bow: 40, stern: 14, boot: BLACK, stripe: WHITE, sheer: 12 }) + rect(190, 30, 74, 32, WHITE) + windows(196, 38, 62, 5, 7) + rect(200, 22, 50, 8, WHITE) + funnel(160, 62, BLACK, '#e8c33a') + line(236, 22, 236, 4, DGREY, 2) + [0, 1, 2, 3, 4].map((i) => circ(72 + i * 14, 70, 5, '#222')).join('') + circ(330, 66, 5, '#222'),
  coaster: () => hull(30, 370, 60, '#1c4b6b', { bow: 36, stern: 10, boot: RED, stripe: WHITE, sheer: 8 }) + rect(50, 30, 52, 30, WHITE) + windows(54, 36, 44, 5, 6) + rect(58, 22, 36, 8, WHITE) + funnel(70, 30, '#c64a3a', WHITE) + rect(120, 52, 100, 8, '#335a73') + rect(230, 52, 100, 8, '#335a73') + line(180, 52, 180, 14, DGREY, 2) + line(180, 16, 215, 40, DGREY, 1.5) + line(300, 52, 300, 14, DGREY, 2) + line(300, 16, 335, 42, DGREY, 1.5),
  feeder: () => hull(20, 380, 62, '#274f6e', { bow: 36, stern: 10, stripe: WHITE }) + rect(46, 26, 40, 36, WHITE) + windows(50, 32, 32, 4, 6) + rect(52, 20, 28, 6, WHITE) + funnel(56, 26, '#274f6e', '#e8c33a') + stacks(100, 250, 62, 5, 11),
  panamax: () => hull(14, 386, 60, BLACK, { bow: 34, stern: 10, stripe: '#4fa35b' }) + rect(52, 20, 38, 40, WHITE) + windows(56, 26, 30, 4, 6) + rect(58, 14, 26, 6, WHITE) + funnel(60, 20, '#2f8fc7', WHITE) + stacks(100, 252, 60, 6, 23) + stacks(354, 24, 60, 3, 29),
  pctc: () => hull(16, 384, 70, '#e9e6dd', { bow: 30, stern: 8, boot: '#2e5fa8' }) + rect(40, 20, 330, 50, '#f2f0e8') + [0, 1, 2, 3, 4].map((i) => rect(40, 28 + i * 8, 330, 2.5, '#c9c6bb')).join('') + rect(40, 62, 330, 4, '#2e5fa8') + rect(330, 6, 40, 14, WHITE) + windows(334, 10, 32, 5, 5) + poly([[16, 70], [40, 56], [40, 70]], '#2e5fa8'),
  carrier: () => hull(10, 390, 64, '#7d8a93', { bow: 24, stern: 6, boot: '#3c464d', sheer: 3 }) + poly([[6, 50], [360, 50], [396, 58], [380, 64], [30, 64], [6, 58]], '#4c565d') + rect(10, 46, 372, 4, '#2b3338') + poly([[232, 50], [240, 20], [276, 20], [280, 50]], '#aab3b9') + rect(236, 14, 36, 6, '#aab3b9') + line(258, 14, 258, 0, DGREY, 2) + rect(244, 24, 28, 3, WIN) + [60, 100, 140, 330].map((x) => poly([[x, 48], [x + 18, 48], [x + 9, 40]], '#c9d1d6') + rect(x + 7, 38, 4, 10, '#c9d1d6')).join(''),
  carrierw: () => hull(8, 392, 62, '#6f7d87', { bow: 26, stern: 6, boot: '#34404a', sheer: 3 }) + poly([[2, 48], [366, 48], [398, 57], [382, 63], [26, 63], [2, 57]], '#46515a') + rect(6, 44, 380, 4, '#2b3338') + rect(40, 55, 300, 2, '#8e99a1') + poly([[222, 48], [232, 14], [284, 14], [290, 48]], '#aab3b9') + rect(228, 8, 52, 6, '#aab3b9') + line(250, 8, 250, 0, DGREY, 2) + line(268, 8, 268, 2, DGREY, 2) + rect(238, 20, 40, 3, WIN) + [50, 90, 130, 320].map((x) => poly([[x, 46], [x + 18, 46], [x + 9, 38]], '#c9d1d6') + rect(x + 7, 36, 4, 10, '#c9d1d6')).join(''),
  heavylift: () => hull(8, 394, 66, '#233b57', { bow: 22, stern: 6, boot: '#b13a2f', sheer: 2, stripe: '#e8c33a' }) + rect(334, 30, 48, 36, WHITE) + windows(338, 36, 40, 5, 6) + rect(340, 22, 34, 8, WHITE) + line(357, 22, 357, 8, DGREY, 2) + rect(92, 52, 220, 14, '#8a949c') + rect(92, 50, 220, 3, '#c9d1d6') + [118, 168, 232, 282].map((x) => rect(x, 6, 3, 46, '#aab3b9') + rect(x + 9, 6, 3, 46, '#aab3b9') + [0, 1, 2, 3, 4].map((i) => line(x + 1.5, 8 + i * 9, x + 10.5, 17 + i * 9, '#8a949c', 1)).join('') + rect(x - 2, 4, 16, 3, DGREY)).join('') + line(318, 52, 318, 24, DGREY, 2) + line(318, 26, 296, 50, DGREY, 1.5) + rect(24, 56, 48, 10, '#d6dadd') + rect(24, 56, 48, 3, '#b13a2f'),
  lngm: () => [128, 196, 264, 332].map((x) => circ(x, 48, 33, '#eceae2', ' stroke="#aeb6bb" stroke-width="1.4"') + line(x - 21, 37, x - 7, 29, WHITE, 3)).join('') + line(128, 15, 332, 15, DGREY, 1.5) + hull(10, 392, 58, '#26466b', { bow: 30, stern: 8, boot: RED, sheer: 4 }) + rect(94, 52, 280, 4, '#6a7580') + rect(30, 22, 40, 36, WHITE) + windows(34, 28, 32, 4, 6) + rect(36, 14, 28, 8, WHITE) + funnel(44, 22, RED, WHITE) + line(58, 14, 58, 0, DGREY, 2),
  lngq: () => hull(8, 394, 56, '#1d3d63', { bow: 28, stern: 8, boot: RED, sheer: 4 }) + rect(92, 46, 292, 10, '#7f8a92') + rect(92, 44, 292, 3, '#aeb7bd') + [136, 206, 276, 346].map((x) => poly([[x - 11, 46], [x - 8, 36], [x + 8, 36], [x + 11, 46]], '#eceae2') + rect(x - 5, 31, 10, 5, '#c9ced2')).join('') + line(92, 28, 384, 28, DGREY, 1.5) + [92, 160, 230, 300, 372].map((x) => line(x, 28, x, 44, DGREY, 1.5)).join('') + rect(26, 18, 46, 38, WHITE) + windows(30, 24, 38, 5, 6) + rect(32, 10, 34, 8, WHITE) + funnel(40, 18, RED, WHITE) + line(58, 10, 58, -2, DGREY, 2),
  vlcc: () => hull(10, 392, 62, '#2b2f33', { bow: 30, stern: 8, boot: RED, sheer: 4 }) + rect(34, 24, 38, 38, WHITE) + windows(38, 30, 30, 4, 6) + rect(40, 16, 26, 8, WHITE) + funnel(48, 24, RED, WHITE) + rect(76, 54, 300, 8, '#5d6770') + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => line(100 + i * 36, 54, 100 + i * 36, 44, '#c9ced2', 3) + line(100 + i * 36 - 6, 44, 100 + i * 36 + 6, 44, '#c9ced2', 2)).join('') + line(76, 50, 376, 50, '#c9ced2', 1.5) + rect(366, 46, 14, 8, GREY),
  ulcc: () => hull(6, 396, 58, '#1d2226', { bow: 28, stern: 6, boot: '#6b2020', sheer: 4 }) + rect(26, 16, 44, 42, WHITE) + windows(30, 22, 36, 5, 6) + rect(32, 8, 32, 8, WHITE) + funnel(40, 16, '#3a6ea5', WHITE) + rect(74, 50, 312, 8, '#4c565d') + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => line(96 + i * 32, 50, 96 + i * 32, 38, '#bfc6cb', 3) + line(96 + i * 32 - 6, 38, 96 + i * 32 + 6, 38, '#bfc6cb', 2)).join('') + line(74, 44, 386, 44, '#bfc6cb', 1.5),
  ulcv: () => hull(8, 392, 58, '#1c3d5a', { bow: 30, stern: 8, stripe: '#e8c33a' }) + rect(200, 14, 40, 44, WHITE) + windows(204, 20, 32, 5, 6) + rect(206, 8, 28, 6, WHITE) + funnel(160, 20, '#1c3d5a', '#e8c33a') + rect(160, 20, 13, 38, '#1c3d5a') + stacks(26, 132, 58, 8, 41) + stacks(250, 120, 58, 8, 47) + stacks(176, 22, 58, 8, 53),
};
export const SHIP_KEYS = Object.keys(SHIPS_ART);

// Scena: niebo, słońce, chmury, morze z falami; statek (grupa SVG w polu BOX) wstawiony na linię wodną.
export function scene(inner, { w = 480, h = 270, label = '', tone = 'day', scale = 0.84 } = {}) {
  const id = uid(), dusk = tone === 'dusk', night = tone === 'night';
  const sky = night ? ['#0b1830', '#20375c'] : dusk ? ['#3b4f7a', '#f3a76a'] : ['#6fb7ea', '#e3f3fb'], sea = night ? ['#16365a', '#0a1a30'] : dusk ? ['#2d5878', '#10304a'] : ['#2c78ae', '#0e3d66'];
  const sx = scale * w / 480, ox = (w - BOX[0] * sx) / 2, oy = h * 0.66 - WL * sx;
  return '<svg class="art" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label.replace(/"/g, '&quot;') + '" xmlns="http://www.w3.org/2000/svg">'
    + '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>'
    + '<linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sea[0] + '"/><stop offset="1" stop-color="' + sea[1] + '"/></linearGradient></defs>'
    + '<rect width="' + w + '" height="' + h + '" fill="url(#' + id + 's)"/>'
    + (night ? '' : circ(w * 0.78, h * 0.2, 22, dusk ? '#ffd9a0' : '#fff6cf', ' opacity=".9"') + '<g fill="#fff" opacity=".75"><ellipse cx="' + w * 0.2 + '" cy="' + h * 0.17 + '" rx="42" ry="9"/><ellipse cx="' + (w * 0.2 + 26) + '" cy="' + (h * 0.17 - 7) + '" rx="26" ry="8"/><ellipse cx="' + w * 0.55 + '" cy="' + h * 0.3 + '" rx="34" ry="7"/></g>')
    + (night ? '<g fill="#fff" opacity=".8">' + [[40, 30], [120, 60], [210, 24], [300, 48], [380, 28], [430, 70], [70, 90]].map(([x, y]) => circ(x, y, 1.2, '#fff')).join('') + circ(w * 0.8, h * 0.2, 14, '#e9eef7') + '</g>' : '')
    + '<rect y="' + h * 0.66 + '" width="' + w + '" height="' + (h * 0.34) + '" fill="url(#' + id + 'w)"/>'
    + '<g transform="translate(' + f1(ox) + ' ' + f1(oy) + ') scale(' + sx + ')">' + inner + '</g>'
    + '<path d="M0 ' + (h * 0.66 + 2) + ' q 20 -5 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>'
    + '<path d="M0 ' + (h * 0.78) + ' q 24 -6 48 0 t 48 0 t 48 0 t 48 0 t 48 0 t 48 0 t 48 0 t 48 0 t 48 0 t 48 0" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2.4"/>'
    + '<path d="M0 ' + (h * 0.9) + ' q 30 -7 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3"/>'
    + '</svg>';
}
// Statek na scenie: key z SHIP_KEYS (statek nieznany: pusty rysunek morza).
export function shipArt(key, opts = {}) {
  const f = SHIPS_ART[key];
  return scene(f ? f() : '', { w: opts.w, h: opts.h, label: opts.label || key, tone: opts.tone || 'day', scale: opts.scale ?? (key === 'motorowka' || key === 'kuterek' || key === 'kuter' || key === 'holownik' || key === 'barka' ? 1.12 : 1.1) });
}

// „Zdjęcie lotnicze” portu: woda, ląd i nabrzeża z danych portu (współrzędne w metrach: n = północ, e = wschód; mapa północą do góry).
export function portArt(P, { w = 480, h = 270, label = '' } = {}) {
  const id = uid();
  const win = P.focus && P.focus.length === 4 ? P.focus : P.win, [n0, n1, e0, e1] = win;
  const asp = w / h, bt0 = (P.berths || [])[0];
  // środek obrazu: pierwsze nabrzeże (tam statek dobija); szerokość: z okna ćwiczenia, ale w granicach 1,5–4,2 km, żeby coś było widać
  const cn = bt0 ? (bt0.a[0] + bt0.b[0]) / 2 : (n0 + n1) / 2, ce = bt0 ? (bt0.a[1] + bt0.b[1]) / 2 : (e0 + e1) / 2;
  const hw = Math.max(1500, Math.min(4200, Math.max((e1 - e0) / 2, ((n1 - n0) / 2) * asp) * 0.95)), hh = hw / asp;
  const X = (e) => f1(((e - ce) / hw / 2 + 0.5) * w), Y = (n) => f1((0.5 - (n - cn) / hh / 2) * h);
  const path = (ring) => 'M' + ring.map(([n, e]) => X(e) + ' ' + Y(n)).join('L') + 'Z';
  const water = (P.water || []).map(path).join(''), decor = (P.decor || []).map((d) => path(d.p)).join('');
  const land = (P.land || []).filter((l) => l.kind === 'shore').map((l) => path(l.poly)).join('');
  const stone = (P.land || []).filter((l) => l.kind !== 'shore').map((l) => path(l.poly)).join('');
  const quays = (P.quays || []).map((q) => '<path d="M' + X(q.a[1]) + ' ' + Y(q.a[0]) + 'L' + X(q.b[1]) + ' ' + Y(q.b[0]) + '"/>').join('');
  const bt = (P.berths || [])[0];
  const mark = bt ? (() => { const mx = X((bt.a[1] + bt.b[1]) / 2), my = Y((bt.a[0] + bt.b[0]) / 2); return circ(mx, my, 9, 'none', ' stroke="#ffd34d" stroke-width="3"') + circ(mx, my, 3.2, '#ffd34d'); })() : '';
  return '<svg class="art" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + (label || P.name).replace(/"/g, '&quot;') + '" xmlns="http://www.w3.org/2000/svg">'
    + '<defs><linearGradient id="' + id + 'w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f84b8"/><stop offset="1" stop-color="#1a5a8c"/></linearGradient>'
    + '<pattern id="' + id + 'p" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#c9bd96"/><circle cx="1.6" cy="2" r="0.9" fill="#b7aa80"/><circle cx="5.2" cy="5.4" r="0.9" fill="#d6cba6"/></pattern></defs>'
    + '<rect width="' + w + '" height="' + h + '" fill="url(#' + id + 'p)"/>'
    + '<path d="' + water + decor + '" fill="url(#' + id + 'w)" stroke="#a7d6ee" stroke-width="5" stroke-linejoin="round" stroke-opacity=".7" fill-rule="evenodd"/>'
    + '<path d="' + water + decor + '" fill="url(#' + id + 'w)" fill-rule="evenodd"/>'
    + '<path d="' + land + '" fill="url(#' + id + 'p)" stroke="#8f8560" stroke-width="1.6" fill-rule="evenodd"/>'
    + '<path d="' + stone + '" fill="#9aa0a4" stroke="#6b7176" stroke-width="1.2"/>'
    + '<g stroke="#3d454b" stroke-width="2.4" stroke-linecap="round" fill="none">' + quays + '</g>' + mark
    + '</svg>';
}

// Rejestr portów dla `render` (spec { type: 'port', id }): w grze wywołuje się raz z listą PORTS; w testach z world/ports.json.
let PORT_LIST = [];
export function registerPorts(list) { PORT_LIST = list || []; }
// Jeden punkt wejścia dla okien i kart: spec = { type: 'ship', key } | { type: 'port', id } (albo { type: 'port', port: obiekt }) | { type: 'poster', key };
// opts: { w, h, label, tone }. Zwraca tekst SVG (zawsze poprawny: nieznany spec daje samo morze).
export function render(spec, opts = {}) {
  const o = { ...opts };
  if (!spec) return scene('', o);
  if (spec.type === 'ship') return shipArt(spec.key, o);
  if (spec.type === 'port') { const P = spec.port || PORT_LIST.find((q) => q.id === spec.id); return P ? portArt(P, o) : scene('', o); }
  if (spec.type === 'poster') return featureArt(spec.key, o);
  return scene('', o);
}

// Plakaty funkcji: rejs krótki / daleki / kanał / piraci / awans. Proste, czytelne symbole na scenie morskiej albo mapie.
export function featureArt(id, opts = {}) {
  const label = opts.label || '', base = { w: opts.w, h: opts.h, label };
  const sea = (inner, tone) => scene(inner, { ...base, tone, scale: 1.0 });
  const route = (x0, x1, dots) => '<path d="M' + x0 + ' 60 Q ' + (x0 + x1) / 2 + ' ' + (60 - Math.abs(x1 - x0) * 0.35) + ' ' + x1 + ' 60" fill="none" stroke="#ffd34d" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/>' + dots.map(([x, y]) => circ(x, y, 7, '#ff6b4a', ' stroke="#fff" stroke-width="2"')).join('');
  if (id === 'short') return sea(SHIPS_ART.feeder() + route(60, 340, [[60, 60], [340, 60]]), 'day');
  if (id === 'long') return sea(SHIPS_ART.panamax() + route(30, 372, [[30, 60], [372, 60]]) + '<g fill="#fff" opacity=".9"><circle cx="200" cy="2" r="2"/></g>', 'dusk');
  if (id === 'canal') {
    const dune = (x, k) => poly([[x, 86], [x + k * 0, 56], [x + k * 70, 46], [x + k * 140, 60], [x + k * 190, 86]], '#d6c58f') + poly([[x + k * 20, 86], [x + k * 80, 58], [x + k * 150, 70], [x + k * 200, 86]], '#c3b078');
    const palm = (x) => line(x, 60, x + 2, 40, '#6b4a2b', 3) + '<g stroke="#3f7a3a" stroke-width="2.5" stroke-linecap="round"><path d="M' + (x + 2) + ' 40 q-12 -2 -16 8M' + (x + 2) + ' 40 q10 -4 18 4M' + (x + 2) + ' 40 q-4 -10 -12 -10M' + (x + 2) + ' 40 q6 -10 14 -8"/></g>';
    return scene(dune(-30, 1) + dune(430, -1) + palm(30) + palm(60) + palm(352) + '<g transform="translate(78 20) scale(.64)">' + SHIPS_ART.ulcv() + '</g>', { ...base, tone: 'day', scale: 1.0 });
  }
  if (id === 'pirates') {
    const skiff = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')">' + poly([[0, 0], [46, 0], [56, -8], [44, 6], [4, 6]], '#2b2f33') + rect(18, -10, 12, 10, '#7a6a55') + line(24, -10, 24, -34, '#2b2f33', 2) + poly([[24, -34], [44, -28], [24, -22]], '#111') + circ(32, -29, 3.2, '#fff') + '</g>';
    return sea(SHIPS_ART.vlcc() + skiff(10, 92, 1.6) + skiff(300, 104, 1.3) + skiff(130, 108, 1.0), 'dusk');
  }
  if (id === 'rank') {
    const star = (cx, cy, r) => poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; }), '#ffd34d', ' stroke="#b8860b" stroke-width="2" stroke-linejoin="round"');
    return sea('<g>' + star(200, 40, 34) + star(130, 52, 22) + star(270, 52, 22) + rect(110, 76, 180, 8, '#ffd34d') + '</g>', 'dusk');
  }
  return sea('', 'day');
}
