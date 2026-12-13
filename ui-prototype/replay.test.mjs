// Testy zapisu powtórki (replay.mjs): node replay.test.mjs
import assert from 'assert';
import * as R from './replay.mjs';
import { shipDims } from './replay3d.mjs';

let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ' (' + a + ' vs ' + b + ')');

// Pomocnik: symulowany statek jadący prosto na wschód 5 m/s z krokiem 1/60 s
const mk = (t) => ({ t, x: 100, y: 5 * t, psi: Math.PI / 2, u: 5, v: 0, r: 0, rudder: 0.1, nu: 0.5 });

{ // próbkowanie co 0,1 s, pierwsza próbka od razu
  const rec = R.newRec({ port: 'x' });
  let pushed = 0;
  for (let k = 0; k <= 600; k++) if (R.recSample(rec, mk(k / 60), { tugBow: 0.25 })) pushed++;
  ok(pushed === 101, 'próbek w 10 s: ' + pushed);
  ok(rec.n === 101, 'rec.n = 101');
  near(R.recDur(rec), 10, 0.02, 'czas trwania');
  near(R.recStart(rec), 0, 1e-9, 'start');
}
{ // interpolacja
  const rec = R.newRec();
  for (let k = 0; k <= 600; k++) R.recSample(rec, mk(k / 60), {});
  const p = R.poseAt(rec, 3.33);
  near(p.y, 5 * 3.33, 0.2, 'interpolowane y');
  near(p.x, 100, 1e-9, 'x stałe');
  near(p.u, 5, 1e-9, 'u');
  const a = R.poseAt(rec, -5), b = R.poseAt(rec, 99);
  near(a.t, 0, 1e-9, 'przed początkiem: t przycięte'); near(b.t, R.recEnd(rec), 1e-9, 'po końcu: t przycięte');
  near(b.y, 5 * R.recEnd(rec), 0.2, 'po końcu: ostatnia pozycja');
}
{ // kurs: łuk przez 0/360°
  const rec = R.newRec();
  R.recSample(rec, { t: 0, x: 0, y: 0, psi: 350 * Math.PI / 180, u: 1, v: 0, r: 0 }, {});
  R.recSample(rec, { t: 0.1, x: 0, y: 0, psi: 370 * Math.PI / 180, u: 1, v: 0, r: 0 }, {});
  const p = R.poseAt(rec, 0.05), d = ((p.psi * 180 / Math.PI) % 360 + 360) % 360;
  near(d, 0, 0.01, 'kurs po najkrótszym łuku (350°→10° daje 0°)');
}
{ // cofnięcie czasu: obcięcie i dalszy zapis bez dziur
  const rec = R.newRec();
  for (let k = 0; k <= 300; k++) R.recSample(rec, mk(k / 60), {});
  R.recEvent(rec, 1, 'a'); R.recEvent(rec, 4, 'b');
  R.recLines(rec, 1, [[1, 2, 3, 4, 0.1]]); R.recLines(rec, 4.2, [[1, 2, 3, 4, 0.1]]);
  R.recNpc(rec, 0, [{ id: 1, cls: 'kuter', L: 10, B: 3, x: 0, y: 0, psi: 0, a: 1 }]); R.recNpc(rec, 4.8, [{ id: 1, cls: 'kuter', L: 10, B: 3, x: 5, y: 5, psi: 0, a: 1 }, { id: 2, cls: 'kuter', L: 10, B: 3, x: 5, y: 5, psi: 0, a: 1 }]);
  R.recTrunc(rec, 2.0);
  ok(R.recEnd(rec) <= 2.0 + 1e-9 && R.recEnd(rec) > 1.9, 'po obcięciu koniec ≈ 2 s: ' + R.recEnd(rec));
  ok(rec.ev.length === 1 && rec.ev[0].t === 1, 'zdarzenia po obcięciu');
  ok(rec.lines.length === 1, 'liny po obcięciu');
  ok(rec.npc.size === 1 && rec.npc.get(1).d.length === 5, 'ślady NPC po obcięciu (jeden z pierwszą próbką, drugi znika)');
  let c = 0;
  for (let k = 120; k <= 300; k++) if (R.recSample(rec, mk(k / 60), {})) c++;
  ok(R.recEnd(rec) > 4.9, 'zapis idzie dalej po cofnięciu');
  const T = rec.a.length; ok(T > 0, 'bufor');
  // brak podwójnych próbek: czasy rosnące
  let mono = true; for (let i = 1; i < rec.n; i++) if (!(rec.a[i * R.K] > rec.a[(i - 1) * R.K])) mono = false;
  ok(mono, 'czasy próbek ściśle rosnące po cofnięciu');
}
{ // koniec przebiegu: ostatnia próbka w chwili zaliczenia
  const rec = R.newRec();
  for (let k = 0; k <= 62; k++) R.recSample(rec, mk(k / 60), {});          // 1,0333 s
  R.recFinish(rec, mk(63 / 60), {}, { ok: true });
  near(R.recEnd(rec), 63 / 60, 1e-9, 'ostatnia próbka dokładnie w chwili końca');
  ok(rec.done && rec.result.ok, 'zapis zamknięty z wynikiem');
  ok(!R.recSample(rec, mk(2), {}), 'po zamknięciu nie dopisuje');
  R.recFinish(rec, mk(100), {}, { ok: false });
  ok(rec.result.ok === true, 'drugie zamknięcie nic nie zmienia');
}
{ // jednostki ruchu: interpolacja i widoczność tylko w czasie zapisu
  const rec = R.newRec();
  for (let k = 0; k <= 50; k++) R.recNpc(rec, k * 0.2 + 5, [{ id: 7, cls: 'kuter', key: 'kuter', g: 'fish', L: 12, B: 4, x: k * 2, y: 10, psi: 0, a: Math.min(1, k / 5), ol: [] }]);
  ok(R.npcAt(rec, 1).length === 0, 'przed pojawieniem się: brak');
  ok(R.npcAt(rec, 5.1).length === 1, 'po pojawieniu się: jest');
  const q = R.npcAt(rec, 6.0)[0]; near(q.x, 10, 0.5, 'x NPC interpolowane'); ok(q.a >= 0.9, 'przezroczystość');
  ok(R.npcAt(rec, 40).length === 0, 'po zniknięciu: brak');
  const tr = R.npcTrail(rec.npc.get(7), 8, 5, 0.5); ok(tr.length === 7 && tr[tr.length - 1].v > 5, 'ślad NPC z prędkością');
}
{ // liny
  const rec = R.newRec();
  R.recLines(rec, 1, [[1, 1, 2, 2, 0.3], [1, -1, 2, 3, 0.1]]); R.recLines(rec, 1.2, [[1, 1, 2, 2, 0.3], [1, -1, 2, 3, 0.1]]); R.recLines(rec, 1.6, [[1, 1, 2, 2, 0.4], [1, -1, 2, 3, 0.1]]);
  ok(rec.lines.length === 2, 'liny zapisywane co 0,5 s, nie co próbkę: ' + rec.lines.length);
  R.recLines(rec, 3, []); R.recLines(rec, 3.2, []); ok(rec.lines.length === 3, 'puste liny zapisane raz (zdjęcie)');
  ok(R.linesAt(rec, 0.5).length === 0 && R.linesAt(rec, 2).length === 2 && R.linesAt(rec, 3.5).length === 0, 'linesAt');
}
{ // ślad i podsumowanie, granice
  const rec = R.newRec();
  for (let k = 0; k <= 1200; k++) R.recSample(rec, mk(k / 60), { tugStern: -0.5 });
  const tr = R.trailOf(rec, 15, 10, 0.5);
  ok(tr.length === 21 && Math.abs(tr[0].t - 5) < 1e-9, 'ślad: 20 odstępów + bieżąca: ' + tr.length);
  const sm = R.recSummary(rec); near(sm.dur, 20, 0.02, 'podsumowanie: czas'); near(sm.dist, 100, 0.5, 'podsumowanie: droga'); near(sm.vmax, 5, 1e-9, 'vmax');
  const b = R.recBounds(rec); near(b[0], 100, 1e-9, 'granice n'); near(b[3], 100, 0.2, 'granice e');
  ok(R.poseAt(R.newRec(), 1) === null, 'pusty zapis: null');
}
{ // siatka czasu mimo błędu sumy kroków 1/60 s: równo co 0,1 s także po kilkuset sekundach (dawniej po ok. 470 s próbki zdwajały się)
  const rec = R.newRec(); let t = 0;
  for (let k = 0; k < 1500 * 60; k++) { t += 1 / 60; R.recSample(rec, { t, x: 0, y: 0, psi: 0, u: 0, v: 0, r: 0 }, {}); }
  ok(Math.abs(rec.n - 15000) <= 2, 'w 1500 s równo 15000 próbek: ' + rec.n);
  let worst = 0; for (let i = 2; i < rec.n; i++) worst = Math.max(worst, Math.abs(rec.a[i * R.K] - rec.a[(i - 1) * R.K] - 0.1));
  ok(worst < 0.02, 'odstępy między próbkami 0,1 s ±0,02: ' + worst);
}
{ // wzrost bufora i limit czasu
  const rec = R.newRec();
  for (let k = 0; k < 5000; k++) R.recSample(rec, mk(k * 0.1), {});
  ok(rec.n === 5000 && rec.a.length >= 5000 * R.K, 'bufor rośnie');
  ok(!R.recSample(rec, mk(R.RC.MAX_T + 5), {}) && rec.over, 'po limicie czasu zapis się zatrzymuje');
}
{ // holowniki: pozycja, obrót, przezroczystość i lina grupy w próbce (dziób i rufa), interpolacja, brak grupy = zera
  const rec = R.newRec(), out = {};
  R.recSample(rec, mk(0), { tugBow: 0.5, tp: [[1, -30, 57, 1.5, 0], null] });
  R.recSample(rec, mk(0.1), { tugBow: 0.5, tp: [[0.5, -10, 60, 0.5, 1], [0.2, 20, -57, -1, 0.5]] });
  ok(rec.n === 2 && R.K === 22 && R.CH.tg1 - R.CH.tg0 === R.TG_N, 'dwie próbki, dwa rzędy po pięć kanałów');
  let p = R.poseAt(rec, 0, out);
  ok(p.tg[0].vis === 1 && p.tg[0].lat === -30 && p.tg[0].lon === 57 && p.tg[0].hd === 1.5 && p.tg[0].ln === 0, 'dziób: wartości z próbki');
  ok(p.tg[1].vis === 0 && p.tg[1].lat === 0, 'brak rzędu rufowego: zera');
  p = R.poseAt(rec, 0.05, out);
  near(p.tg[0].vis, 0.75, 1e-9, 'interpolacja przezroczystości'); near(p.tg[0].lat, -20, 1e-9, 'interpolacja położenia poprzecznego'); near(p.tg[0].hd, 1, 1e-9, 'interpolacja kursu holownika'); near(p.tg[0].ln, 0.5, 1e-9, 'interpolacja liny');
  near(p.tg[1].vis, 0.1, 1e-9, 'rufa: przezroczystość'); ok(p.tg === out.tg, 'obiekt wyniku jest używany ponownie');
  R.recTrunc(rec, 0.04);
  ok(rec.n === 1, 'cofnięcie ścina także kanały holowników');
}
{   // nowe statki (plan 2026-12-11): szeroki lotniskowiec ma pokład lotniczy jak dzisiejszy, statek ciężarowy ma własny tryb „rig” (platforma z nogami na płaskim pokładzie)
  const cw = shipDims('carrierw', 333, 52, 12, 12), c = shipDims('carrier', 333, 41, 11.3, 11.3);
  ok(cw.mode === 'deck' && c.mode === 'deck' && Math.abs(cw.D - c.D - 0.7) < 1e-9, 'lotniskowiec szerokokadłubowy: tryb pokładu, wysokość boczna z długości (0,06 L nad zanurzeniem)');
  ok(Math.abs(cw.F - 0.06 * 333) < 1e-9 && cw.F > 19 && cw.F < 21, 'pokład lotniskowca ok. 20 m nad wodą (65 stóp), nie 30 m');
  const hl = shipDims('heavylift', 275, 70, 10.94, 10.94), hb = shipDims('heavylift', 275, 70, 7.5, 7.5);
  ok(hl.mode === 'rig' && hb.mode === 'rig' && hl.D === 15.5 && hb.D === 15.5, 'statek ciężarowy: tryb „rig”, wysokość boczna 15,5 m (dane Vanguarda)');
  ok(Math.abs(hl.F - 4.56) < 0.01 && Math.abs(hb.F - 8) < 0.01, 'nadwodzie: 4,6 m załadowany, 8 m w balaście');
}
{   // gazowiec Moss: tryb „sphere” (cztery kule nad pokładem), wysokość boczna 27 m z danych stoczni, nadwodzie zależy od zanurzenia
  const lg = shipDims('lngm', 289.5, 49, 11.4, 11.4), lb = shipDims('lngm', 289.5, 49, 9.5, 11.4);
  ok(lg.mode === 'sphere' && lb.mode === 'sphere' && lg.D === 27 && lb.D === 27, 'gazowiec Moss: tryb „sphere”, wysokość boczna 27 m');
  ok(Math.abs(lg.F - 15.6) < 0.01 && Math.abs(lb.F - 17.5) < 0.01, 'nadwodzie gazowca: 15,6 m załadowany, 17,5 m w balaście');
  const qf = shipDims('lngq', 315, 50, 12, 12), qb = shipDims('lngq', 315, 50, 9.6, 12);
  ok(qf.mode === 'hatch' && qf.D === 27 && Math.abs(qf.F - 15) < 0.01 && Math.abs(qb.F - 17.4) < 0.01, 'Q-Flex: płaski pokład (tryb ładowni), wysokość boczna 27 m, nadwodzie 15 m / 17,4 m');
}
console.log('replay.test.mjs: ' + n + ' sprawdzeń OK');
