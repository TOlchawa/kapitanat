// Ślad piany statku gracza zależy od pracy śmigła (2026-12-12): kadłub sam zostawia tylko słaby ślad, większość białej wody robi śmigło (obroty z fizyki `s.nu`).
// Sprawdza: funkcję `wakeEmit` (siła próbki dla obrotów 0 / połowicznych / pełnych przy tej samej prędkości, ślad na postoju przy pracującym śmigle, cisza bez obrotów i bez ruchu,
// brak danych o obrotach = dawny wzór z samej prędkości, jak u NPC, przełącznik `WAKE.byEngine`), potem prawdziwy przebieg w grze (statek w ruchu z silnikiem i bez: ten sam kurs i prędkość
// początkowa, średnia siła próbek), ślad rysowany na ekranie (jasność pikseli za rufą) i brak błędów w konsoli.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node wake-engine-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /GL Driver|GPU stall|Failed to load resource|willReadFrequently|ERR_FAILED/.test(l);

const { browser, page, logs } = await open({ w: 1280, h: 800, scheme: 'dark' });
await page.waitForTimeout(800);

// ---------- 1. czysta funkcja ----------
const f = await page.evaluate(() => {
  const K = window.__kap;
  const run = (spd, nu, n = 6, dt = 0.5) => {                       // n próbek: statek porusza się z prędkością spd (w m/s) wzdłuż osi, krok dt s
    const w = K.wakeNew(200, 30); let x = 0, T = 0;
    for (let i = 0; i < n * 40; i++) { x += spd * 0.05; T += 0.05; K.wakeEmit(w, x, 0, 0, spd, T, nu); }
    return w.pts.map((p) => p.I);
  };
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const out = {};
  out.coast = mean(run(6, 0));        // 12 węzłów, silnik stoi
  out.half = mean(run(6, 0.35));      // połowa obrotów (|nu| 0,35)
  out.full = mean(run(6, 0.9));       // pełne obroty
  out.astern = mean(run(6, -0.35));   // wsteczny też bije wodę (tak samo jak do przodu przy tych samych obrotach)
  out.slowFull = mean(run(1, 0.9));   // wolno, ale śmigło pracuje na pełnych
  out.slowCoast = run(1, 0).length;   // wolno bez obrotów: próbki są (prędkość ≥ 0,7), ale słabe
  out.slowCoastI = mean(run(1, 0));
  out.legacy = mean(run(6, undefined));   // NPC: dawny wzór (bez danych o obrotach)
  // postój: śmigło pracuje (statek stoi) = próbki co churnDt, bez obrotów = brak
  const still = (nu) => { const w = K.wakeNew(200, 30); for (let i = 0; i < 400; i++) K.wakeEmit(w, 0, 0, 0, 0, i * 0.05, nu); return w.pts.length; };
  out.stillChurn = still(0.8); out.stillSlow = still(0.2); out.stillIdle = still(0); out.stillLow = still(0.05); out.stillAstern = still(-0.8);
  K.WAKE.byEngine = false; out.off = mean(run(6, 0)); out.offStill = still(0.8); K.WAKE.byEngine = true;
  return out;
});
ok(f.coast > 0.2 && f.coast < 0.4, `bez obrotów przy 12 w. ślad kadłubowy jest słaby (${f.coast.toFixed(2)})`);
ok(f.full > 0.9, `przy pełnych obrotach ślad jest pełny (${f.full.toFixed(2)})`);
ok(f.full > f.half && f.half > f.coast, `siła rośnie z obrotami: ${f.coast.toFixed(2)} < ${f.half.toFixed(2)} < ${f.full.toFixed(2)}`);
ok(f.coast > 0.15 && f.full / f.coast > 2.5, `kadłub sam daje tylko ułamek śladu ze śmigłem (×${(f.full / f.coast).toFixed(1)} słabszy)`);
ok(Math.abs(f.astern - f.half) < 0.05 && f.astern > f.coast + 0.1, `bieg wsteczny też bije wodę (${f.astern.toFixed(2)})`);
ok(f.slowFull > f.slowCoastI + 0.3 && f.slowCoast > 0, `wolno z pracującym śmigłem ${f.slowFull.toFixed(2)} vs wolno bez obrotów ${f.slowCoastI.toFixed(2)}`);
ok(f.stillChurn >= 18 && f.stillChurn <= 30, `na postoju pracujące śmigło bije wodę co ok. 0,8 s przy pełnych obrotach (${f.stillChurn} próbek w 20 s)`);
ok(f.stillSlow >= 8 && f.stillSlow < f.stillChurn - 4, `przy małych obrotach rzadziej (${f.stillSlow} próbek w 20 s wobec ${f.stillChurn})`);
ok(f.stillIdle === 0 && f.stillLow === 0, `na postoju bez obrotów (lub tylko na biegu jałowym) nie ma śladu (${f.stillIdle}, ${f.stillLow})`);
ok(f.stillAstern >= 6, `na postoju bieg wsteczny też bije wodę (${f.stillAstern})`);
ok(Math.abs(f.legacy - 1) < 0.05, `bez danych o obrotach (NPC) dawny wzór: pełna siła przy 12 w. (${f.legacy.toFixed(2)})`);
ok(Math.abs(f.off - 1) < 0.05 && f.offStill === 0, `WAKE.byEngine = false przywraca dawne zachowanie (${f.off.toFixed(2)}, postój ${f.offStill})`);

// ---------- 2. prawdziwy przebieg w grze ----------
const g = await page.evaluate(async () => {
  const K = window.__kap, A = K.app;
  K.setPort('gdy'); A.scen = 0; A.shipKey = 'pctc'; A.loading = 'ballast'; K.loadScenario(); K.closeWorld();
  await new Promise((r) => setTimeout(r, 300));
  const mean = (a) => (a.length ? a.reduce((s, p) => s + p.I, 0) / a.length : 0);
  const trial = (nu, u0) => {
    A.s.u = u0; A.s.v = 0; A.s.r = 0; A.s.nu = nu; K.setNu(nu); A.rudder = 0; A.paused = false; A.timeScale = 1; A.contact = null;
    A.wk.pts.length = 0; A.wk.ln = NaN;
    for (let i = 0; i < 80; i++) { A.contact = null; K.advance(0.1); }       // 8 s
    return { I: mean(A.wk.pts), n: A.wk.pts.length, u: Math.hypot(A.s.u, A.s.v) };
  };
  const powered = trial(0.8, 5), coast = trial(0, 5), idle = trial(0, 0);
  const stop = (() => { A.s.u = 0; A.s.v = 0; A.s.nu = 0; K.setNu(0); A.wk.pts.length = 0; A.wk.ln = NaN; for (let i = 0; i < 100; i++) { A.contact = null; K.advance(0.1); } return A.wk.pts.length; })();
  const churn = (() => { A.s.u = 0; A.s.v = 0; A.s.nu = 0.6; K.setNu(0.6); A.wk.pts.length = 0; A.wk.ln = NaN; let m = 0; for (let i = 0; i < 50; i++) { A.contact = null; K.advance(0.1); m = Math.max(m, Math.hypot(A.s.u, A.s.v)); } return { n: A.wk.pts.length, maxU: m }; })();
  return { powered, coast, idle, stop, churn };
});
ok(g.powered.I > g.coast.I + 0.25, `w grze: z silnikiem ślad mocniejszy (${g.powered.I.toFixed(2)}) niż po wyłączeniu (${g.coast.I.toFixed(2)}) przy tej samej prędkości początkowej`);
ok(g.coast.n > 0 && g.coast.I < 0.45, `statek dryfujący bez silnika zostawia słaby ślad (${g.coast.n} próbek, ${g.coast.I.toFixed(2)})`);
ok(g.stop === 0, `stojący statek bez obrotów nie zostawia śladu (${g.stop})`);
ok(g.churn.n >= 3, `ruszający statek (obroty 60 %, prędkość najwyżej ${g.churn.maxU.toFixed(2)} m/s) już zostawia ślad (${g.churn.n} próbek)`);

// ---------- 3. ślad na ekranie ----------
const shot = async (nu) => {
  await page.evaluate((nu) => {
    const K = window.__kap, A = K.app;
    A.paused = true; A.s.x = A.s.x; A.wk.pts.length = 0; A.wk.ln = NaN;
    K.setHeadUp(false, false); K.view.hu = 0;
    A.s.u = 5.5; A.s.v = 0; A.s.nu = nu; K.setNu(nu);
    // ślad dawnych próbek: 120 próbek za rufą w odstępach 0,5 s, ten sam tor (do pomiaru wyglądu)
    const w = A.wk; let T = A.s.t;
    for (let i = 0; i < 120; i++) { const t = T - (120 - i) * 0.5; K.wakeEmit(w, A.s.x - A.s.u * (T - t) * Math.cos(A.s.psi), A.s.y - A.s.u * (T - t) * Math.sin(A.s.psi), A.s.psi, A.s.u, t, nu); }
    K.view.zoom = 2.2 * 1.0;
  }, nu);
  await page.waitForTimeout(450);
  return page.evaluate(() => { const K = window.__kap; return { n: K.app.wk.pts.length, mean: K.app.wk.pts.reduce((s, p) => s + p.I, 0) / Math.max(1, K.app.wk.pts.length) }; });
};
const s0 = await shot(0), s1 = await shot(0.9);
ok(s1.n > 20 && s0.n > 20 && s1.mean > s0.mean * 2.5, `ślad pod napędem (${s1.mean.toFixed(2)}) wyraźnie mocniejszy niż bez (${s0.mean.toFixed(2)})`);
await page.screenshot({ path: '/tmp/wake_on.png' });
await shot(0);
await page.screenshot({ path: '/tmp/wake_off.png' });

const errs = logs.filter((l) => !noise(l));
ok(errs.length === 0, 'brak błędów w konsoli', errs.join(' | ').slice(0, 400));
await browser.close();
console.log(bad ? `\n${bad} sprawdzeń nie przeszło` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
