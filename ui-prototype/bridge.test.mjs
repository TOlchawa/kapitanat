// Testy widoku 3D z mostka (bridge.mjs): node bridge.test.mjs
import assert from 'assert';
import fs from 'fs';
import * as B from './bridge.mjs';
import { shipDims } from './replay3d.mjs';
import { SHIPS } from '../ship-sim-prototype/sim.mjs';

let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ' (' + a + ' vs ' + b + ')');

// `decorFor` bierzemy wprost z szablonu gry (funkcja jest samowystarczalna), więc test wykryje rozjazd z rysunkiem statków
const tpl = fs.readFileSync(new URL('./template.html', import.meta.url), 'utf8');
const decorFor = new Function(tpl.match(/^function decorFor[\s\S]*?^}/m)[0] + '; return decorFor;')();
const eyeOf = (k, load = 'laden') => { const s = SHIPS[k], T = s.loading[load].T, Tl = s.loading.laden.T, dm = shipDims(k, s.L, s.B, T, Tl); return { s, dm, e: B.eyeFor(k, s.L, s.B, dm, decorFor(k, load)) }; };

{   // każdy statek ma oko w kadłubie, nad pokładem, w domu oznaczonym `bridge`
  const keys = Object.keys(SHIPS); ok(keys.length >= 17, 'statków w grze: ' + keys.length);
  for (const k of keys) for (const load of ['laden', 'ballast']) {
    const { s, dm, e } = eyeOf(k, load), dec = decorFor(k, load);
    ok(e.house >= 0 && dec[e.house].kind === 'bridge', k + ' ' + load + ': oko w domu nawigacyjnym');
    ok(Math.abs(e.x) <= s.L / 2 && Math.abs(e.y) <= s.B / 2 + 1e-9, k + ': oko w obrysie kadłuba (x ' + e.x.toFixed(1) + ', y ' + e.y.toFixed(1) + ')');
    ok(e.h > dm.F + 0.5 && e.h < 80, k + ': wysokość oka nad pokładem i rozsądna (' + e.h.toFixed(1) + ' m, nadwodzie ' + dm.F.toFixed(1) + ' m)');
  }
}
{   // wartości z tabeli planu (część 3.2)
  const u = eyeOf('ulcv'); near(u.e.x, -42, 0.1, 'ULCV: oko w przednim z dwóch domów'); near(u.e.y, 0, 1e-9, 'ULCV: na osi'); near(u.e.h, 43.1, 0.2, 'ULCV: oko 43 m');
  ok(decorFor('ulcv', 'laden')[u.e.house].x0 === -0.14, 'ULCV: dom nawigacyjny to przedni (x0 = −0,14), nie tylny z kominem');
  const c = eyeOf('carrier'), cw = eyeOf('carrierw');
  ok(c.e.h === 40 && cw.e.h === 40, 'lotniskowce: wysokość oka ręczna 40 m'); near(c.e.y, 0.81 * c.s.B / 2, 0.01, 'lotniskowiec: wyspa na prawej burcie (' + c.e.y.toFixed(1) + ' m od osi)'); near(cw.e.y, 0.81 * cw.s.B / 2, 0.01, 'szeroki lotniskowiec: wyspa jeszcze dalej od osi');
  const hv = eyeOf('heavylift'); near(hv.e.x, (0.36 + 0.47) / 2 * hv.s.L, 0.01, 'statek ciężarowy: sterówka na dziobie'); ok(hv.e.y > 0, 'statek ciężarowy: z prawej burty');
  const m = eyeOf('lngm'); ok(m.e.h === 58, 'Moss: oko 58 m (ponad kule 41,6 m, ślepy sektor < 500 m)');
  const mo = eyeOf('motorowka'); ok(mo.e.h < 4 && mo.e.x > 0, 'motorówka: oko niskie, w kabinie z przodu (' + mo.e.h.toFixed(1) + ' m)');
  const bl = eyeOf('ulcv', 'ballast'); ok(bl.e.h > u.e.h, 'balast: statek wyżej na wodzie, więc oko wyżej niż załadowany');
}
{   // horyzont
  near(B.horizonKm(43), 23.4, 0.1, 'horyzont z 43 m ≈ 23,4 km'); ok(B.horizonKm(-1) === 0, 'horyzont nie liczy pierwiastka z ujemnej');
}
{   // pole widzenia
  near(B.fovFor(360, 430), 75, 1e-9, 'telefon pionowo: pionowo 75°'); near(B.hFovOf(75, 360, 430), 64.5, 1, 'telefon pionowo: poziomo ok. 65°');
  near(B.hFovOf(B.fovFor(1440, 900), 1440, 900), 72, 0.01, 'komputer: poziomo 72°');
  const v = B.fovFor(704, 285); near(v, 40, 1e-9, 'krótki telefon poziomo: pionowo co najmniej 40°'); ok(B.hFovOf(v, 704, 285) > 80 && B.hFovOf(v, 704, 285) <= 100, 'krótki telefon poziomo: poziomo 80–100° (' + B.hFovOf(v, 704, 285).toFixed(1) + '°)');
  ok(B.hFovOf(B.fovFor(2000, 400), 2000, 400) <= 100.0001, 'bardzo szeroki kadr: poziomo najwyżej 100°');
  ok(B.fovFor(0, 0) > 0, 'zerowy kadr nie psuje pola');
}
{   // lornetka
  near(B.binoFov(72, 7), 11.85, 0.05, '72° przy 7× ≈ 11,9°'); ok(B.binoFov(72, 3) > B.binoFov(72, 7) && B.binoFov(72, 7) > B.binoFov(72, 12), 'większy zoom = węższe pole');
  ok(B.clampZoom(1) === 3 && B.clampZoom(50) === 12 && B.clampZoom(7) === 7, 'zoom 3×–12×');
  ok(B.binoFov(72, 100) === B.binoFov(72, 12), 'zoom ponad zakres jest ucinany');
}
{   // rozglądanie
  const l = B.dragLook({ yaw: 0, pitch: 0 }, 100, 0, 75, 430); ok(l.yaw < 0, 'przeciągnięcie w prawo obraca widok w lewo (świat jedzie za palcem)'); near(l.yaw, -100 * 75 / 430, 1e-9, 'kąt na piksel = pole / wysokość');
  const z = B.dragLook({ yaw: 0, pitch: 0 }, 100, 0, 12, 430); ok(Math.abs(z.yaw) < Math.abs(l.yaw) / 5, 'przy zoomie obrót jest wolniejszy');
  const e = B.dragLook({ yaw: 95, pitch: 20 }, -9999, -9999, 75, 430); ok(e.yaw === 100 && e.pitch === -35, 'przeciągnięcie ponad zakres jest ucinane (±100°, −35°)');
  const f = B.dragLook({ yaw: 0, pitch: 0 }, 0, 9999, 75, 430); ok(f.pitch === 25, 'w górę nie wyżej niż +25° (przeciągnięcie w dół)');
  const g = B.dragLook({ yaw: 0, pitch: 0 }, 0, -9999, 75, 430); ok(g.pitch === -35, 'w dół nie niżej niż −35°');
  ok(B.clampYaw(-500) === -100 && B.clampPitch(-500) === -35, 'granice kątów');
}
{   // czas na żywo
  near(B.liveTime(0, 50), 49.9, 1e-12, 'widok o 0,1 s za końcem zapisu'); ok(B.liveTime(0, 0.05) === 0, 'nie wcześniej niż początek zapisu');
}
{   // lornetka kończy się sama
  ok(B.binoAutoExit({ contact: true }) === 'contact', 'kontakt kończy lornetkę'); ok(B.binoAutoExit({ done: true }) === 'done', 'koniec zadania kończy lornetkę');
  ok(B.binoAutoExit({ predT: 19 }) === 'pred' && B.binoAutoExit({ predT: 20 }) === 'pred', 'prognoza kontaktu w 20 s kończy lornetkę');
  ok(B.binoAutoExit({ predT: 21 }) === null && B.binoAutoExit({ predT: null }) === null && B.binoAutoExit({}) === null, 'dalszy albo brak kontaktu: lornetka zostaje');
}
{   // klawisze
  const closed = { open: false, bino: false }, on = { open: true, bino: false }, bino = { open: true, bino: true };
  ok(B.keyAction(',', false, closed) === null, 'zamknięty widok: klawisze rozglądania nic nie robią');
  ok(B.keyAction('u', false, on) === 'swap' && B.keyAction('U', true, on) === 'bino', 'U przełącza widok, Shift+U włącza lornetkę');
  ok(B.keyAction(',', false, on) === 'lookL' && B.keyAction('.', false, on) === 'lookR' && B.keyAction('PageUp', false, on) === 'lookU' && B.keyAction('PageDown', false, on) === 'lookD' && B.keyAction('Home', false, on) === 'center', 'rozglądanie: , . PageUp PageDown Home');
  ok(B.keyAction('ArrowLeft', false, on) === null && B.keyAction('ArrowUp', false, on) === null, 'w widoku zwykłym strzałki zostają przy sterze i obrotach');
  ok(B.keyAction('ArrowLeft', false, bino) === 'lookL' && B.keyAction('ArrowDown', false, bino) === 'lookD', 'w lornetce strzałki rozglądają się');
  ok(B.keyAction('Escape', false, bino) === 'exitBino' && B.keyAction('U', true, bino) === 'exitBino', 'Esc i Shift+U kończą lornetkę');
  ok(B.keyAction('+', false, bino) === 'zoomIn' && B.keyAction('-', false, bino) === 'zoomOut', '+ i − zmieniają zoom w lornetce');
  ok(B.keyAction('+', false, on) === null, 'poza lornetką plus nie ma znaczenia dla widoku (zoom mapy jest przy mapie)');
}
console.log('bridge.test.mjs: ' + n + ' sprawdzeń OK');
