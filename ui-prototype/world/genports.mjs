// Generator map portów dla gry.
//
// ŹRÓDŁA DANYCH. Porty z plikiem `real/<id>.json` mają PRAWDZIWE kontury: woda, falochrony, pirsy i nabrzeża pochodzą z Overture Maps
// (warstwy base: water, infrastructure; dane pochodzą z OpenStreetMap, licencja ODbL), przetworzone skryptami w `real-src/`
// (patrz `real-src/README.md`). Współrzędne w tych plikach są już w układzie gry (x = północ, y = wschód, metry od punktu odniesienia
// portu), bez obrotu. Port bez pliku `real/<id>.json` dostaje stary SZKIC składany z prostych figur (generatory `harbour`, `bay`, `channel`
// z tabeli SPECS niżej): wymiary orientacyjne z wiedzy o prawdziwych portach, a nie z map.
//
// Układ lokalny szkiców (kanoniczny): x = północ (m), y = wschód (m). Statek wchodzi z morza (x < 0) kursem północnym.
// Na końcu szkic jest obracany o `bearing` (kurs podejścia, stopnie kompasowe), żeby kursy w grze były prawdopodobne.
//
// Format wyjściowy jednego portu (współrzędne po obrocie, w metrach, x = północ, y = wschód):
//   water:  [[ [x,y], ... ], ...]            wielokąty wody (suma); wszystko poza nimi jest lądem
//   land:   [{kind:'mole'|'pier'|'shore', poly}]  lądy nałożone na wodę (główki, pirsy, wyspy = `shore`)
//   berths: [{name,a,b,w}]                   odcinki nabrzeża do dobijania; w = jednostkowa normalna skierowana w stronę wody
//   quays:  [{a,b}]                          wszystkie krawędzie nabrzeży (rysowanie, rozpoznanie kontaktu z nabrzeżem)
//   lights: [{x,y,side}], axis: [[x,y],...], labels: [{text,x,y}]
//   scen:   [{id,name,type,hint,start,mission,wind,axis?}]
import fs from 'fs';

const D = Math.PI / 180;
const SEAM = 2;   // zakładka sąsiednich wielokątów wody, m
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const round1 = (v) => Math.round(v * 10) / 10;
const circle = (cx, cy, r, n = 24) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

// ramka odcinka kanału: początek P=(x,y), kierunek theta (stopnie kompasowe od północy); a = wzdłuż, l = w poprzek (+ = prawa burta)
function frame(P, thDeg) {
  const t = thDeg * D, c = Math.cos(t), s = Math.sin(t);
  return {
    pt: (a, l) => [P[0] + a * c - l * s, P[1] + a * s + l * c],
    lat: [-s, c], dir: [c, s],
    rect: (a0, a1, l0, l1) => [[a0, l0], [a1, l0], [a1, l1], [a0, l1]].map(([a, l]) => [P[0] + a * c - l * s, P[1] + a * s + l * c]),
  };
}

function newPort() { return { water: [], land: [], berths: [], quays: [], lights: [], axis: [], labels: [], focus: null }; }

/* ---------- port z falochronami i basenem (Gdynia, Pireus, Los Angeles, Jebel Ali, Kapsztad, Sydney, Gdańsk) ---------- */
function harbour(sp) {
  const P = newPort();
  const W = sp.basinW, Dp = sp.basinD, E = sp.mouth, lm = sp.mole, t = 70, SEAD = 4800, SY = 3800;
  // Baseny zachodzą na siebie o 2 m (SEAM): po obrocie i zaokrągleniu do 0,1 m współliniowe krawędzie sąsiednich prostokątów
  // rozjeżdżają się i zostawiają włosowatą szczelinę „lądu” w poprzek wejścia — kadłub trafiał w nią i zgłaszał kolizję.
  P.water.push(rect(-SEAD, 0, -SY, SY), rect(-SEAM, Dp, -W / 2, W / 2));
  P.land.push({ kind: 'mole', poly: rect(-lm, 60, -E / 2 - t, -E / 2) }, { kind: 'mole', poly: rect(-lm, 60, E / 2, E / 2 + t) });
  if (W / 2 > E / 2 + t) P.land.push({ kind: 'mole', poly: rect(0, 60, -W / 2, -E / 2 - t) }, { kind: 'mole', poly: rect(0, 60, E / 2 + t, W / 2) });
  if (sp.outer) P.land.push({ kind: 'mole', poly: rect(...sp.outer) });
  const np = sp.piers || 0, pw = sp.pierW || 100, pl = sp.pierL || 600;
  const slip = (W - np * pw) / (np + 1);
  for (let k = 0; k < np; k++) {
    const c = -W / 2 + slip * (k + 1) + pw * (k + 0.5);
    P.land.push({ kind: 'pier', poly: rect(Dp - pl, Dp + 20, c - pw / 2, c + pw / 2) });
    const n = Math.max(1, Math.floor((pl - 160) / (sp.berthLen || 330)));
    for (let i = 0; i < n; i++) {
      const seg = (pl - 160) / n, x0 = Dp - pl + 80 + i * seg, x1 = x0 + seg;
      P.berths.push({ name: 'Pirs ' + (k + 1) + ' wsch.' + (n > 1 ? ' ' + (i + 1) : ''), a: [x0, c + pw / 2], b: [x1, c + pw / 2], w: [0, 1] });
      P.berths.push({ name: 'Pirs ' + (k + 1) + ' zach.' + (n > 1 ? ' ' + (i + 1) : ''), a: [x0, c - pw / 2], b: [x1, c - pw / 2], w: [0, -1] });
    }
    P.quays.push({ a: [Dp - pl, c - pw / 2], b: [Dp - pl, c + pw / 2] });
  }
  if (np === 0) {
    const nb = sp.nNorth || 3, bl = sp.berthLen || 330, tot = nb * bl;
    for (let i = 0; i < nb; i++) P.berths.push({ name: 'Nabrzeże ' + (i + 1), a: [Dp, -tot / 2 + i * bl], b: [Dp, -tot / 2 + (i + 1) * bl], w: [-1, 0] });
  }
  if (Dp - 300 > 300) {
    P.berths.push({ name: 'Nabrzeże zach.', a: [150, -W / 2], b: [Dp - 150, -W / 2], w: [0, 1] });
    P.berths.push({ name: 'Nabrzeże wsch.', a: [150, W / 2], b: [Dp - 150, W / 2], w: [0, -1] });
  }
  P.quays.push({ a: [Dp, -W / 2], b: [Dp, W / 2] }, { a: [60, -W / 2], b: [Dp, -W / 2] }, { a: [60, W / 2], b: [Dp, W / 2] });
  P.lights.push({ x: -lm, y: -E / 2 - t / 2, side: 'port' }, { x: -lm, y: E / 2 + t / 2, side: 'stbd' });
  // oś podejścia (kreskowana linia pomocnicza): przy nieparzystej liczbie pirsów jeden stoi dokładnie na osi, więc kończymy przed nim
  const axEnd = np % 2 === 1 ? Math.min(Dp * 0.5, Dp - pl - 80) : Dp * 0.5;
  P.axis = sp.axis || [[-3500, 0], [0, 0], [axEnd, 0]];
  P.labels.push({ text: 'Wejście', x: -20, y: E / 2 + t + 170 });
  P.focus = [-2500, Dp + 150, -W / 2 - 250, W / 2 + 250];
  P.entry = sp.entry || { x: -2300, y: 0, psi: 0 };
  P.exitGate = [[-3300, -2600], [-3300, 2600]];
  return P;
}

/* ---------- port na otwartym wybrzeżu z pirsami i nabrzeżem (Singapur, Szanghaj, Algeciras) ---------- */
function bay(sp) {
  const P = newPort(); const SEAD = 4800, SY = 3800;
  P.water.push(rect(-SEAD, 0, -SY, SY));
  const q = sp.quay, bl = q.bl || 420;
  for (const b of sp.breakwaters || []) P.land.push({ kind: 'mole', poly: rect(...b) });
  const fingers = (sp.fingers || []).map((f) => ({ ...f }));
  for (const f of fingers) { P.land.push({ kind: 'pier', poly: rect(-f.l, 20, f.c - f.w / 2, f.c + f.w / 2) }); }
  const n = Math.floor((q.y1 - q.y0) / bl);
  let idx = 1;
  for (let i = 0; i < n; i++) {
    const y0 = q.y0 + i * bl, y1 = y0 + bl;
    if (fingers.some((f) => y1 > f.c - f.w / 2 - 20 && y0 < f.c + f.w / 2 + 20)) continue;
    P.berths.push({ name: 'Nabrzeże ' + idx++, a: [0, y0], b: [0, y1], w: [-1, 0] });
  }
  fingers.forEach((f, k) => {
    const nn = Math.max(1, Math.floor((f.l - 160) / bl)), seg = (f.l - 160) / nn;
    for (let i = 0; i < nn; i++) {
      const x0 = -f.l + 80 + i * seg, x1 = x0 + seg;
      P.berths.push({ name: 'Pirs ' + (k + 1) + ' wsch.' + (nn > 1 ? ' ' + (i + 1) : ''), a: [x0, f.c + f.w / 2], b: [x1, f.c + f.w / 2], w: [0, 1] });
      P.berths.push({ name: 'Pirs ' + (k + 1) + ' zach.' + (nn > 1 ? ' ' + (i + 1) : ''), a: [x0, f.c - f.w / 2], b: [x1, f.c - f.w / 2], w: [0, -1] });
    }
    P.quays.push({ a: [-f.l, f.c - f.w / 2], b: [-f.l, f.c + f.w / 2] });
  });
  P.quays.push({ a: [0, q.y0], b: [0, q.y1] });
  P.axis = [[-3500, sp.entry ? sp.entry.y : 0], [-600, sp.entry ? sp.entry.y : 0]];
  P.labels.push({ text: sp.label || 'Terminal', x: 520, y: (q.y0 + q.y1) / 2 });
  const lim = [Math.min(...P.berths.map((b) => Math.min(b.a[1], b.b[1]))) - 400, Math.max(...P.berths.map((b) => Math.max(b.a[1], b.b[1]))) + 400];
  P.focus = [-2500, 250, lim[0], lim[1]];
  P.entry = sp.entry || { x: -2300, y: 0, psi: 0 };
  P.exitGate = [[-3300, -2600], [-3300, 2600]];
  for (const b of sp.breakwaters || []) P.lights.push({ x: b[1], y: (b[2] + b[3]) / 2, side: 'stbd' });
  return P;
}

/* ---------- kanał lub ujście rzeki z dokami po bokach (Rotterdam, Hamburg, Port Said, Suez, Panama, Santos, Nowy Jork) ---------- */
function channel(sp) {
  const P = newPort(); const w = sp.w, SEAD = 4800, SY = 3800;
  const sea = sp.sea !== false;
  const S0 = sea ? [0, 0] : [-3000, 0];
  const len1 = sp.len1 + (sea ? 0 : 3000), th2 = sp.bend || 0, len2 = sp.len2 || 0;
  const f1 = frame(S0, 0), P1 = f1.pt(len1, 0), f2 = frame(P1, th2);
  if (sea) P.water.push(rect(-SEAD, 0, -SY, SY));
  P.water.push(f1.rect(-SEAM, len1, -w / 2, w / 2));
  if (len2 > 0) { P.water.push(f2.rect(-SEAM, len2, -w / 2, w / 2), circle(P1[0], P1[1], w / 2)); }
  const frames = { 1: { f: f1, off: sea ? 0 : 3000 }, 2: { f: f2, off: 0 } };
  const endP = len2 > 0 ? f2.pt(len2, 0) : P1, endTh = len2 > 0 ? th2 : 0;
  if (sea) {
    if (sp.wallL) P.land.push({ kind: 'mole', poly: rect(-sp.wallL, 120, -w / 2 - 70, -w / 2) });
    if (sp.wallR) P.land.push({ kind: 'mole', poly: rect(-sp.wallR, 120, w / 2, w / 2 + 70) });
    if (sp.wallL) P.lights.push({ x: -sp.wallL, y: -w / 2 - 35, side: 'port' });
    if (sp.wallR) P.lights.push({ x: -sp.wallR, y: w / 2 + 35, side: 'stbd' });
  }
  (sp.docks || []).forEach((d, i) => {
    const { f, off } = frames[d.seg || 1], s0 = d.s + off, side = d.side;
    const l0 = side > 0 ? w / 2 - 6 : -w / 2 - d.dd, l1 = side > 0 ? w / 2 + d.dd : -w / 2 + 6;
    P.water.push(f.rect(s0, s0 + d.dw, l0, l1));
    const far = side * (w / 2 + d.dd), nrm = [-side * f.lat[0], -side * f.lat[1]];
    const nb = Math.max(1, Math.min(3, Math.floor((d.dw - 120) / (sp.berthLen || 360)))), seg = (d.dw - 120) / nb;
    for (let k = 0; k < nb; k++) P.berths.push({ name: (d.name || 'Dok ' + (i + 1)) + (nb > 1 ? ' ' + (k + 1) : ''), a: f.pt(s0 + 60 + k * seg, far), b: f.pt(s0 + 60 + (k + 1) * seg, far), w: nrm });
    P.quays.push({ a: f.pt(s0, far), b: f.pt(s0 + d.dw, far) }, { a: f.pt(s0, side * (w / 2)), b: f.pt(s0, far) }, { a: f.pt(s0 + d.dw, side * (w / 2)), b: f.pt(s0 + d.dw, far) });
    const lc = f.pt(s0 + d.dw / 2, side * (w / 2 + d.dd + 90));
    P.labels.push({ text: d.name || 'Dok ' + (i + 1), x: lc[0], y: lc[1] });
  });
  const fe = frame(endP, endTh);
  P.farGate = [fe.pt(-330, -w / 2 - 120), fe.pt(-330, w / 2 + 120)];   // 330 m przed końcem toru: dziób największego statku (ULCV, połowa 200 m) musi jeszcze być na wodzie
  P.axis = [[sea ? -3500 : -3000, 0], P1, ...(len2 > 0 ? [endP] : [])];
  if (sea) P.labels.push({ text: 'Wejście', x: -60, y: w / 2 + 260 });
  const xs = [-1700, ...P.water.flat().map((p) => p[0])].filter((v) => v > -4000), ys = P.water.slice(sea ? 1 : 0).flat().map((p) => p[1]);
  P.focus = [sea ? -2500 : -2800, Math.max(...P.water.slice(sea ? 1 : 0).flat().map((p) => p[0])) + 150, Math.min(...ys) - 250, Math.max(...ys) + 250];
  P.entry = { x: sea ? -2300 : -2500, y: 0, psi: 0 };
  P.exitGate = sea ? [[-3300, -2600], [-3300, 2600]] : [[-2850, -w * 0.9], [-2850, w * 0.9]];
  P.transit = true;
  return P;
}

/* ---------- finalizacja: obrót o kurs podejścia, zaokrąglenia, scenariusze ---------- */
function rotator(bearingDeg) {
  const a = bearingDeg * D, c = Math.cos(a), s = Math.sin(a);
  return { p: ([x, y]) => [round1(x * c - y * s), round1(x * s + y * c)], v: ([x, y]) => [Math.round((x * c - y * s) * 1000) / 1000, Math.round((x * s + y * c) * 1000) / 1000] };
}

function finalize(spec, P) {
  const R = rotator(spec.bearing);
  const out = {
    id: spec.id, name: spec.name, country: spec.country, lat: spec.lat, lon: spec.lon, kind: spec.kind, diff: spec.diff, rec: spec.rec, fit: spec.fit || null,
    note: spec.note, bearing: spec.bearing, fidelity: 'szkic',
    water: P.water.map((poly) => poly.map(R.p)),
    land: P.land.map((l) => ({ kind: l.kind, poly: l.poly.map(R.p) })),
    berths: P.berths.map((b) => ({ name: b.name, a: R.p(b.a), b: R.p(b.b), w: R.v(b.w) })),
    quays: P.quays.map((q) => ({ a: R.p(q.a), b: R.p(q.b) })),
    lights: P.lights.map((l) => { const [x, y] = R.p([l.x, l.y]); return { x, y, side: l.side }; }),
    axis: P.axis.map(R.p),
    labels: P.labels.map((l) => { const [x, y] = R.p([l.x, l.y]); return { text: l.text, x, y }; }),
  };
  const [fx0, fx1, fy0, fy1] = P.focus;
  const corners = [[fx0, fy0], [fx1, fy0], [fx1, fy1], [fx0, fy1]].map(R.p);
  out.focus = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1]))].map(round1);
  const all = [...out.water.flat(), ...out.land.flatMap((l) => l.poly)];
  out.bounds = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))].map((v) => Math.round(v / 10) * 10);
  const e = R.p([P.entry.x, P.entry.y]);
  const tIdx = spec.target ?? 0;
  const tName = out.berths[tIdx].name;
  const gate = (g) => g.map(R.p);
  const wind = spec.wind;                                // [skąd (kompas rzeczywisty), m/s]
  out.scen = [
    { id: 'entry', name: 'Wejście do portu', type: 'entry', start: { type: 'abs', x: e[0], y: e[1], psi: round1(((P.entry.psi + spec.bearing) % 360 + 360) % 360), tel: 6 },
      mission: { type: 'berth', berth: tIdx }, wind,
      hint: 'Wejdź do portu ' + spec.name + ' i zacumuj przy: ' + tName.replace(/\.$/, '') + '. Limit dobicia zależy od statku (podaje go karta Dobijanie). ' + spec.note },
    { id: 'exit', name: 'Wyjście z portu', type: 'exit', start: { type: 'berth', berth: tIdx, gap: 2.5, tel: 4 },
      mission: { type: 'gate', gate: gate(P.exitGate) }, wind,
      hint: 'Statek stoi przy: ' + tName.replace(/\.$/, '') + '. Odejdź od nabrzeża, wyprowadź statek i przekrocz zieloną linię na morzu bez kolizji. ' + spec.note },
  ];
  if (P.transit) {
    out.farGate = gate(P.farGate);
    out.scen.push({ id: 'transit', name: 'Przejście kanału', type: 'transit', start: { type: 'abs', x: e[0], y: e[1], psi: round1(((P.entry.psi + spec.bearing) % 360 + 360) % 360), tel: 6 },
      mission: { type: 'gate', gate: gate(P.farGate) }, wind,
      hint: 'Przejdź odcinek toru do zielonej linii na jego końcu, trzymając środek. Blisko brzegu statek jest przyciągany do niego, a dziób odpychany, a efekt rośnie z prędkością. ' + spec.note });
  }
  out.wind = wind;
  return out;
}

/* ---------- porty z prawdziwych danych (real/<id>.json, patrz real-src/) ---------- */
function loadReal(id) {
  try { return JSON.parse(fs.readFileSync(new URL('./real/' + id + '.json', import.meta.url), 'utf8')); } catch { return null; }
}
// Opisy prawdziwych portów (zastępują opisy szkiców): to, co widać na mapie.
const REAL_INFO = {
  rtm: { kind: 'ujście rzeki i doki', note: 'Maasmond: wejście między długimi falochronami, dalej Nieuwe Waterweg i doki Europoortu. Kontury z OpenStreetMap.' },
  ham: { kind: 'rzeka i baseny', note: 'Elba w górę rzeki do Köhlbrandu i basenów Waltershofer Hafen: wąski, kręty tor, bez morza. Kontury z OpenStreetMap.' },
  gdn: { kind: 'nabrzeża na zatoce', note: 'Port Północny nad Zatoką Gdańską: nabrzeża otwarte na zatokę, falochrony, na zachodzie wąski tor Martwej Wisły. Kontury z OpenStreetMap.' },
  gdy: { kind: 'awanport i baseny', note: 'Gdynia: awanport osłonięty falochronem i ciasne baseny portowe z pirsami. Kontury z OpenStreetMap.' },
  alg: { kind: 'zatoka z falochronem', note: 'Zatoka Algeciras: długi falochron równoległy do półwyspu Isla Verde z nabrzeżem kontenerowym. Kontury z OpenStreetMap.' },
  pir: { kind: 'port z falochronami', note: 'Pireus: pirsy terminali kontenerowych w północnej części Zatoki Sarońskiej, podejście od południa obok wyspy Psyttalia. Kontury z OpenStreetMap.' },
  psd: { kind: 'kanał', note: 'Port Said: północne wejście do Kanału Sueskiego między falochronami, dalej długie nabrzeże Port Said Wschodni wzdłuż kanału. Kontury z OpenStreetMap.' },
  suz: { kind: 'kanał', note: 'Suez (Port Taufiq): południowe wejście do kanału od Zatoki Sueskiej i baseny portowe. Kontury z OpenStreetMap.' },
  sin: { kind: 'nabrzeża na cieśninie', note: 'Singapur (Pasir Panjang): terminale na sztucznych półwyspach nad Cieśniną Singapurską, dużo otwartej wody. Kontury z OpenStreetMap.' },
  sha: { kind: 'nabrzeża na wyspie', note: 'Szanghaj (Yangshan): terminale głębokowodne na wyspie, otwarta woda od strony morza. Kontury z OpenStreetMap.' },
  lax: { kind: 'port z falochronami', note: 'Los Angeles i Long Beach: wejście między długimi falochronami San Pedro Bay, dalej duże baseny wewnętrzne. Kontury z OpenStreetMap.' },
  nyc: { kind: 'tor wodny', note: 'Nowy Jork (Newark): od Upper Bay przez Kill Van Kull (ostre zakręty), potem Zatoka Newark i terminale Port Newark i Elizabeth. Kontury z OpenStreetMap.' },
  bal: { kind: 'kanał', note: 'Balboa: pacyficzne wejście do Kanału Panamskiego pod Mostem Ameryk, nabrzeża Balboa po zachodniej stronie. Kontury z OpenStreetMap.' },
  cri: { kind: 'kanał', note: 'Cristóbal: wejście do Zatoki Limón między dwoma falochronami, potem tor w stronę śluz Gatún (Kanał Panamski). Kontury z OpenStreetMap.' },
  sts: { kind: 'ujście rzeki', note: 'Santos: długi, kręty tor estuarium z terminalami po obu brzegach i zakrętem przy ujściu. Kontury z OpenStreetMap.' },
  jea: { kind: 'port z falochronami', note: 'Jebel Ali: kanał wejściowy między falochronami i dwa duże baseny z długimi nabrzeżami. Kontury z OpenStreetMap.' },
  cpt: { kind: 'port z falochronami', note: 'Kapsztad: Zatoka Stołowa, tor do Duncan Dock i Ben Schoeman Dock; silny wiatr południowo-wschodni. Kontury z OpenStreetMap.' },
  syd: { kind: 'port w zatoce', note: 'Botany Bay: wejście między cyplami, dalej nabrzeża Port Botany na północnym brzegu zatoki. Kontury z OpenStreetMap.' },
};
// Statki, które przeszły tor pilotem skryptowym (world/make-fit.mjs z wyników tests-e2e/route-fit.mjs); brak wpisu = przeszły wszystkie.
const FIT = (() => { try { return JSON.parse(fs.readFileSync(new URL('./real/fit.json', import.meta.url), 'utf8')); } catch { return {}; } })();
function finalizeReal(spec, R) {
  const info = REAL_INFO[spec.id] || {};
  const psi0 = round1(((R.entry.psi % 360) + 360) % 360);
  const out = {
    id: spec.id, name: spec.name, country: spec.country, lat: R.lat, lon: R.lon, kind: info.kind || spec.kind, diff: spec.diff, rec: spec.rec, fit: FIT[spec.id] || null,
    note: info.note || spec.note, bearing: Math.round(psi0), fidelity: 'osm',
    water: R.water, land: R.land, berths: R.berths, quays: R.quays, lights: R.lights || [], axis: R.axis, labels: R.labels, focus: R.focus,
  };
  const all = [...out.water.flat(), ...out.land.flatMap((l) => l.poly)];
  out.bounds = R.ext || [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))].map((v) => Math.round(v / 10) * 10);
  // Naturalne krawędzie mapy: `ext` to okno z prawdziwymi danymi (okno gry + margines), `decor` to woda tylko do rysowania (jeziora, odcięte baseny; nie żeglowna).
  // Poza `ext` gra przedłuża wodę i ląd, które dotykają jego brzegu, do końca mapy (patrz „Krawędzie mapy” w template.html).
  if (R.ext) { out.ext = R.ext; out.decor = R.decor || []; out.win = R.win || out.bounds; }   // win = dawne bounds (obwiednia okna gry); narzędzia okna gry (make-vessels.py) czytają je
  const tIdx = R.target ?? 0, tName = out.berths[tIdx].name, wind = spec.wind;
  const start = { type: 'abs', x: R.entry.x, y: R.entry.y, psi: psi0, tel: 6 };
  const side = R.exitFlip ? 'prawą' : 'lewą';
  out.scen = [
    { id: 'entry', name: 'Wejście do portu', type: 'entry', start, mission: { type: 'berth', berth: tIdx }, wind,
      hint: 'Wejdź do portu ' + spec.name + ' i zacumuj przy: ' + tName + '. Limit dobicia zależy od statku (podaje go karta Dobijanie). ' + out.note },
    { id: 'exit', name: 'Wyjście z portu', type: 'exit', start: { type: 'berth', berth: tIdx, gap: 2.5, tel: 4, flip: !!R.exitFlip },
      mission: { type: 'gate', gate: R.exitGate }, wind,
      hint: 'Statek stoi przy: ' + tName + ', burtą ' + side + ' do nabrzeża. Odejdź od nabrzeża, wyprowadź statek i przekrocz zieloną linię na torze lub na morzu bez kolizji. ' + out.note },
  ];
  if (R.farGate) {
    out.farGate = R.farGate;
    out.scen.push({ id: 'transit', name: 'Przejście toru', type: 'transit', start, mission: { type: 'gate', gate: R.farGate }, wind, axis: R.transitAxis,
      hint: 'Przejdź tor do zielonej linii na jego końcu, trzymając środek. Blisko brzegu statek jest przyciągany do niego, a dziób odpychany, a efekt rośnie z prędkością. ' + out.note });
  }
  out.wind = wind;
  return out;
}

/* ---------- port ćwiczebny: dokładnie ten sam układ co w pierwszym prototypie ---------- */
function practice() {
  const P = newPort();
  P.water.push(rect(-7000, -60, -7000, 7000), rect(-62, 2, -200, 200), rect(0, 900, -700, 700));   // wejście zachodzi na morze i basen o 2 m
  P.land.push({ kind: 'mole', poly: rect(-60, 0, -700, -200) }, { kind: 'mole', poly: rect(-60, 0, 200, 700) });
  P.berths.push({ name: 'Nabrzeże 1', a: [900, -260], b: [900, 260], w: [-1, 0] });
  P.quays.push({ a: [900, -700], b: [900, 700] });
  P.lights.push({ x: -30, y: -200, side: 'port' }, { x: -30, y: 200, side: 'stbd' });
  P.axis = [[-3000, 0], [-60, 0]];
  P.labels.push({ text: 'Wejście', x: -140 + 0, y: 70 });
  P.focus = [-1250, 950, -950, 950];
  P.entry = { x: -720, y: -130, psi: 8 };
  P.exitGate = [[-3300, -2600], [-3300, 2600]];
  const o = finalize({ id: 'cw', name: 'Port ćwiczebny', country: 'basen szkoleniowy', lat: null, lon: null, kind: 'basen', diff: 1, rec: 'dowolny statek', note: '', bearing: 0, wind: [250, 0] }, P);
  // morze rozciąga się dalej na zachód, północ i południe (woda dotyka krawędzi okna), za basenem jest ląd
  o.win = o.bounds; o.ext = [-7000, 3000, -7000, 7000]; o.bounds = o.ext; o.decor = [];
  o.scen = [
    { id: 'wejscie', name: 'Wejście do portu', type: 'entry', start: { type: 'abs', x: -720, y: -130, psi: 8, tel: 6 }, mission: { type: 'berth', berth: 0 }, wind: [250, 0],
      hint: 'Statek zbliża się do wejścia. Przełóż ster i patrz, jak kontury zakręcają. Zwróć uwagę, że ster zmienia kurs z opóźnieniem: zanim kadłub zacznie skręcać, mija kilkadziesiąt sekund.' },
    { id: 'basen', name: 'Obrót w basenie', type: 'practice', start: { type: 'abs', x: 430, y: 0, psi: 90, tel: 4 }, mission: { type: 'none' }, wind: [250, 0],
      hint: 'Statek stoi w basenie. Ustaw holownik dziobowy w prawo, a rufowy w lewo: siły się znoszą, zostaje czysty moment obrotowy. Kontury po 30 s są prawie w tym samym miejscu, ale po 90 s kadłub jest obrócony.' },
    { id: 'dobicie', name: 'Dobijanie do nabrzeża', type: 'entry', start: { type: 'berth', berth: 0, gap: 60, tel: 4 }, mission: { type: 'berth', berth: 0 }, wind: [0, 6],
      hint: 'Statek stoi 60 m od nabrzeża, burtą lewą do niego. Wiatr z lądu znosi go od nabrzeża. Dociśnij holownikami (suwak w lewo) i dobij z prędkością boczną do 0,15 m/s i kątem do 6°.' },
    { id: 'wyjscie', name: 'Wyjście z portu', type: 'exit', start: { type: 'berth', berth: 0, gap: 2.5, tel: 4 }, mission: { type: 'gate', gate: [[-3300, -2600], [-3300, 2600]] }, wind: [180, 4],
      hint: 'Statek stoi burtą lewą przy nabrzeżu, a wiatr z południa dociska go do kei. Najpierw odepchnij cały kadłub (suwaki holowników w prawo; statek z jednym holownikiem pomaga sobie sterem dziobowym). Dopiero gdy będzie wyraźnie od kei, obracaj dziób w prawo (dziób w prawo, rufa w lewo), bo przy obrocie rufa wychodzi w stronę nabrzeża. Przy małej prędkości ster działa słabo, więc w basenie obracaj holownikami, a sterem dopiero gdy statek nabierze ruchu. Wyjdź przez wejście: ma tylko 400 m szerokości.' },
  ];
  return o;
}

/* ============ TABELA PORTÓW (wymiary orientacyjne) ============ */
const SPECS = [
  { id: 'rtm', name: 'Rotterdam', country: 'Holandia', lat: 51.96, lon: 4.07, kind: 'ujście rzeki', diff: 4, rec: 'PCTC lub ULCV', bearing: 100, wind: [230, 7], gen: channel,
    p: { w: 430, len1: 2600, bend: -15, len2: 2600, wallL: 1500, wallR: 1500, docks: [{ seg: 2, s: 900, side: 1, dw: 1300, dd: 320, name: 'Calandkanaal' }, { seg: 2, s: 2200, side: -1, dw: 1000, dd: 280, name: 'Beerhaven' }] },
    target: 0, note: 'Nieuwe Waterweg: długi tor z falochronami przy ujściu, zakręt i doki po bokach.' },
  { id: 'ham', name: 'Hamburg', country: 'Niemcy', lat: 53.53, lon: 9.95, kind: 'rzeka', diff: 4, rec: 'PCTC', bearing: 110, wind: [270, 6], gen: channel,
    p: { sea: false, w: 330, len1: 2400, bend: 20, len2: 3500, docks: [{ seg: 2, s: 1200, side: -1, dw: 1500, dd: 330, name: 'Waltershofer Hafen' }, { seg: 2, s: 2800, side: 1, dw: 900, dd: 260, name: 'Dok wschodni' }] },
    target: 0, note: 'Elba: wąski tor rzeczny bez morza, zakręt i dok na lewym brzegu.' },
  { id: 'gdn', name: 'Gdańsk (Port Północny)', country: 'Polska', lat: 54.40, lon: 18.70, kind: 'port z falochronami', diff: 2, rec: 'feeder lub PCTC', bearing: 185, wind: [260, 6], gen: harbour,
    p: { basinW: 800, basinD: 900, mouth: 300, mole: 900, nNorth: 3, berthLen: 330 },
    target: 1, note: 'Szerokie podejście, ale wejście między głowami ma tylko ok. 300 m.' },
  { id: 'gdy', name: 'Gdynia', country: 'Polska', lat: 54.53, lon: 18.55, kind: 'port z falochronami', diff: 3, rec: 'feeder lub PCTC', bearing: 215, wind: [270, 6], gen: harbour,
    p: { basinW: 1300, basinD: 1100, mouth: 330, mole: 1200, piers: 3, pierW: 90, pierL: 520, berthLen: 260, outer: [-1500, -1440, -2600, -500] },
    target: 2, note: 'Ciasny basen z trzema pirsami; wejście osłania dodatkowy falochron.' },
  { id: 'alg', name: 'Algeciras', country: 'Hiszpania', lat: 36.13, lon: -5.43, kind: 'zatoka z falochronem', diff: 3, rec: 'PCTC lub VLCC', bearing: 335, wind: [90, 8], gen: bay,
    p: { quay: { y0: -1200, y1: 1200, bl: 400 }, breakwaters: [[-1500, -1380, -2600, 400]], entry: { x: -2300, y: 900, psi: 0 }, label: 'Terminal' },
    target: 3, note: 'Długi falochron równoległy do nabrzeża: trzeba opłynąć jego koniec i skręcić w ciasną strefę między falochronem a nabrzeżem.' },
  { id: 'pir', name: 'Pireus', country: 'Grecja', lat: 37.94, lon: 23.62, kind: 'port z falochronami', diff: 3, rec: 'PCTC', bearing: 315, wind: [350, 8], gen: harbour,
    p: { basinW: 1600, basinD: 1000, mouth: 420, mole: 700, piers: 2, pierW: 110, pierL: 650, berthLen: 300 },
    target: 0, note: 'Duży basen z pirsami kontenerowymi i silny wiatr z północy.' },
  { id: 'psd', name: 'Port Said (Kanał Sueski)', country: 'Egipt', lat: 31.27, lon: 32.31, kind: 'kanał', diff: 3, rec: 'PCTC lub VLCC', bearing: 180, wind: [320, 5], gen: channel,
    p: { w: 280, len1: 6000, wallL: 2200, wallR: 1400, docks: [{ seg: 1, s: 3800, side: 1, dw: 1400, dd: 260, name: 'Port Fuad' }, { seg: 1, s: 5100, side: -1, dw: 800, dd: 220, name: 'Mijanka' }] },
    target: 0, note: 'Północne wejście do Kanału Sueskiego: długie falochrony i wąski tor. Skrócony odcinek.' },
  { id: 'suz', name: 'Sueskie (Port Taufik)', country: 'Egipt', lat: 29.93, lon: 32.56, kind: 'kanał', diff: 3, rec: 'PCTC lub VLCC', bearing: 340, wind: [350, 7], gen: channel,
    p: { w: 280, len1: 7000, wallL: 1500, wallR: 900, docks: [{ seg: 1, s: 5200, side: -1, dw: 1200, dd: 240, name: 'Port Taufik' }] },
    target: 0, note: 'Południowe wejście do Kanału Sueskiego od strony Zatoki Sueskiej. Skrócony odcinek.' },
  { id: 'sin', name: 'Singapur (Pasir Panjang)', country: 'Singapur', lat: 1.27, lon: 103.77, kind: 'nabrzeże na otwartym wybrzeżu', diff: 2, rec: 'ULCV', bearing: 20, wind: [220, 3], gen: bay,
    p: { quay: { y0: -1800, y1: 1800, bl: 450 }, breakwaters: [[-700, -640, -1500, -250]], entry: { x: -2300, y: 600, psi: 0 }, label: 'Terminal kontenerowy' },
    target: 4, note: 'Długie nabrzeże terminalu; trudność to rozmiar statku i podejście wzdłuż toru.' },
  { id: 'sha', name: 'Szanghaj (Yangshan)', country: 'Chiny', lat: 30.62, lon: 122.07, kind: 'nabrzeże na wyspie', diff: 2, rec: 'ULCV', bearing: 80, wind: [130, 6], gen: bay,
    p: { quay: { y0: -2000, y1: 2000, bl: 450 }, entry: { x: -2300, y: -500, psi: 0 }, label: 'Terminal głębokowodny' },
    target: 5, note: 'Głębokowodny terminal na wyspie, otwarta woda przed nabrzeżem.' },
  { id: 'lax', name: 'Los Angeles', country: 'USA', lat: 33.72, lon: -118.27, kind: 'port z falochronami', diff: 3, rec: 'PCTC lub ULCV', bearing: 350, wind: [260, 4], gen: harbour,
    p: { basinW: 2200, basinD: 1500, mouth: 380, mole: 1200, piers: 4, pierW: 120, pierL: 800, berthLen: 380, outer: [-1600, -1500, -2600, 300], entry: { x: -2300, y: 1000, psi: 0 },
      axis: [[-3500, 1000], [-2000, 1000], [-1550, 550], [-1250, 150], [-1000, 0], [0, 0], [650, 0]] },
    target: 1, note: 'Zewnętrzny falochron trzeba opłynąć od wschodu, potem wejść między głowami do dużego basenu z pirsami.' },
  { id: 'nyc', name: 'Nowy Jork (Newark)', country: 'USA', lat: 40.66, lon: -74.10, kind: 'tor wodny', diff: 4, rec: 'PCTC', fit: ['feeder', 'pctc'], bearing: 300, wind: [300, 6], gen: channel,
    p: { sea: false, w: 330, len1: 3000, bend: 60, len2: 2600, docks: [{ seg: 2, s: 1300, side: -1, dw: 1500, dd: 320, name: 'Port Newark' }, { seg: 2, s: 2300, side: 1, dw: 700, dd: 220, name: 'Dok Elizabeth' }] },
    target: 0, note: 'Ostry zakręt toru o ok. 60° tuż przed dokami.' },
  { id: 'bal', name: 'Balboa (Kanał Panamski)', country: 'Panama', lat: 8.95, lon: -79.57, kind: 'kanał', diff: 3, rec: 'PCTC', bearing: 330, wind: [20, 4], gen: channel,
    p: { w: 280, len1: 4200, bend: -20, len2: 3000, wallR: 2000, docks: [{ seg: 2, s: 1500, side: 1, dw: 1100, dd: 220, name: 'Balboa' }] },
    target: 0, note: 'Pacyficzne wejście do Kanału Panamskiego: tor z zakrętem i długą groblą po jednej stronie.' },
  { id: 'cri', name: 'Cristóbal (Kanał Panamski)', country: 'Panama', lat: 9.35, lon: -79.91, kind: 'kanał', diff: 4, rec: 'feeder lub PCTC', bearing: 160, wind: [40, 5], gen: channel,
    p: { w: 260, len1: 5000, wallL: 2300, wallR: 1500, docks: [{ seg: 1, s: 2800, side: 1, dw: 1100, dd: 300, name: 'Cristóbal' }] },
    target: 0, note: 'Atlantyckie wejście do Kanału Panamskiego: bardzo wąski tor, bez miejsca na błąd.' },
  { id: 'sts', name: 'Santos', country: 'Brazylia', lat: -23.97, lon: -46.30, kind: 'ujście rzeki', diff: 4, rec: 'PCTC', fit: ['feeder', 'pctc'], bearing: 345, wind: [180, 5], gen: channel,
    p: { w: 250, len1: 4000, bend: 40, len2: 3500, wallL: 600, wallR: 600, docks: [{ seg: 2, s: 800, side: 1, dw: 900, dd: 70, name: 'Cais Valongo' }, { seg: 2, s: 2000, side: 1, dw: 900, dd: 70, name: 'Cais Macuco' }] },
    target: 0, note: 'Wąski tor estuarium z zakrętem; nabrzeża ciągną się wzdłuż prawego brzegu.' },
  { id: 'jea', name: 'Jebel Ali (Dubaj)', country: 'ZEA', lat: 25.01, lon: 55.06, kind: 'port z falochronami', diff: 2, rec: 'ULCV', bearing: 140, wind: [320, 6], gen: harbour,
    p: { basinW: 2600, basinD: 1800, mouth: 500, mole: 1500, piers: 5, pierW: 150, pierL: 1000, berthLen: 400 },
    target: 4, note: 'Bardzo duży, szeroki basen z pięcioma pirsami; dobry port na pierwsze duże statki.' },
  { id: 'cpt', name: 'Kapsztad', country: 'RPA', lat: -33.91, lon: 18.43, kind: 'port z falochronami', diff: 3, rec: 'PCTC', bearing: 165, wind: [140, 12], gen: harbour,
    p: { basinW: 1000, basinD: 1300, mouth: 420, mole: 800, piers: 2, pierW: 100, pierL: 500, berthLen: 300 },
    target: 1, note: 'Silny wiatr z południowego wschodu wieje przez cały basen i znosi statek w stronę pirsów.' },
  { id: 'syd', name: 'Sydney (Botany Bay)', country: 'Australia', lat: -33.97, lon: 151.21, kind: 'port w zatoce', diff: 3, rec: 'PCTC lub ULCV', bearing: 290, wind: [130, 5], gen: harbour,
    p: { basinW: 1500, basinD: 1000, mouth: 450, mole: 1400, nNorth: 3, berthLen: 380 },
    target: 1, note: 'Wejście przez długi odcinek między głowami, potem przestronny basen portowy.' },
];

const ports = [practice()];
for (const sp of SPECS) {
  const R = loadReal(sp.id);
  if (R) { ports.push(finalizeReal(sp, R)); continue; }
  const P = sp.gen(sp.p);
  const out = finalize({ ...sp, kind: sp.kind }, P);
  ports.push(out);
}

/* ---------- kontrola poprawności (czy start jest w wodzie, czy przed nabrzeżem jest woda) ---------- */
const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const isWater = (P, pt) => !P.land.some((l) => inPoly(pt, l.poly)) && P.water.some((w) => inPoly(pt, w));
let bad = 0;
for (const P of ports) {
  const issues = [];
  for (const sc of P.scen) {
    if (sc.start.type === 'abs' && !isWater(P, [sc.start.x, sc.start.y])) issues.push('start ' + sc.id + ' nie jest w wodzie');
    if (sc.mission.type === 'gate') { const g = sc.mission.gate, m = [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2]; if (!isWater(P, m)) issues.push('środek linii celu ' + sc.id + ' poza wodą'); }
  }
  P.berths.forEach((b) => {
    const m = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2];
    for (const d of [4, 20, 40]) if (!isWater(P, [m[0] + b.w[0] * d, m[1] + b.w[1] * d])) issues.push('przed ' + b.name + ' brak wody w odległości ' + d + ' m');
    if (isWater(P, [m[0] - b.w[0] * 4, m[1] - b.w[1] * 4])) issues.push('za ' + b.name + ' jest woda (nabrzeże nie jest krawędzią lądu)');
  });
  if (P.farGate) { const m = [(P.farGate[0][0] + P.farGate[1][0]) / 2, (P.farGate[0][1] + P.farGate[1][1]) / 2]; if (!isWater(P, m)) issues.push('środek linii końca kanału poza wodą'); }
  console.log(P.id.padEnd(4), P.name.padEnd(28), 'nabrzeży', String(P.berths.length).padStart(2), 'wielokątów', P.water.length + P.land.length, issues.length ? '⚠ ' + issues.join('; ') : 'ok');
  bad += issues.length;
}
fs.writeFileSync(new URL('./ports.json', import.meta.url), JSON.stringify(ports));
console.log(ports.length, 'portów,', bad, 'problemów;', (JSON.stringify(ports).length / 1024).toFixed(0), 'KB');
