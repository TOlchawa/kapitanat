// Dźwięk w grze (audio.mjs, 2026-12-11) w prawdziwym Chromium z Web Audio: gest odblokowujący kontekst, dekodowanie 12 próbek, silnik od obrotów (nastawy i poziom wyjścia z analizatora),
// cisza poza tempem ×1 (przyspieszenie, pauza, mapa świata), holowniki (siła, strona, wygaszenie przy prędkości), inne statki, mewy, okno »Dźwięk« (suwaki, Esc, zapis, klawisz D),
// układ przycisku w nagłówku na komputerze i telefonach, szybkie wyciszenie przyciskiem przy mapie (2026-12-12). Uruchomienie: `node wrap.mjs ../mostek.html wrapped.html && node sound-ui.mjs` (Phaser: npm i phaser@4.2.1 w tym folderze).
import { open } from './shot.mjs';
let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra !== '' ? '  ' + extra : '')); if (!c) bad++; };
const ARGS = ['--autoplay-policy=no-user-gesture-required'];
const wait = (page, ms) => page.waitForTimeout(ms);

const { browser, page, logs } = await open({ launchArgs: ARGS });
const ev = (f, a) => page.evaluate(f, a);

// --- 1. start: moduł jest, przed gestem cisza i brak kontekstu, mikser z domyślnymi wartościami
const r0 = await ev(() => { const K = window.__kap; return { has: !!K.Snd && !!K.SNDMOD, st: K.Snd.state(), cfg: JSON.parse(JSON.stringify(K.Snd.cfg)), btn: !!document.querySelector('#btnSound') && !document.querySelector('#btnSound').hidden }; });
ok(r0.has, 'moduł dźwięku wbudowany w grę'); ok(r0.btn, 'przycisk dźwięku w nagłówku');
ok(!r0.st.ready && r0.st.ctx === null && r0.st.buffers === 0, 'przed gestem: brak kontekstu audio (przeglądarka nie pozwala grać)');
ok(r0.cfg.on === true && r0.cfg.vol.master === 0.6 && r0.cfg.vol.engine === 1, 'domyślnie dźwięk włączony, mikser domyślny', JSON.stringify(r0.cfg));

// --- 2. gest odblokowuje: kontekst działa, 12 próbek zdekodowanych
await page.mouse.click(700, 520);
await page.waitForFunction(() => window.__kap.Snd.ready, null, { timeout: 15000 });
const r1 = await ev(() => window.__kap.Snd.state());
ok(r1.ctx === 'running' && r1.buffers === 12, 'po kliknięciu kontekst działa, 12 próbek zdekodowanych', JSON.stringify({ ctx: r1.ctx, b: r1.buffers }));

const setEng = (nu) => ev((nu) => { const K = window.__kap; K.app.nu = nu; K.app.s.nu = nu; K.app.s.u = 0; K.app.s.v = 0; K.app.s.r = 0; }, nu);
const lvl = async (ms = 1800) => { await wait(page, ms); return ev(() => ({ db: window.__kap.Snd.level(), st: window.__kap.Snd.state() })); };

// --- 3. silnik: maszyna stoi = cichy szum, pełna moc = głośno i wyżej; poziom wyjścia rośnie
await setEng(0); const a0 = await lvl(2200);
await setEng(0.35); const a1 = await lvl(); await setEng(1); const a2 = await lvl();
ok(a0.st.gate === 1 && Math.abs(a0.st.engine.gain - 0.1) < 0.02, 'maszyna stoi: tylko szum agregatów (gain 0,10)', JSON.stringify(a0.st.engine));
ok(a1.st.engine.gain > a0.st.engine.gain && a2.st.engine.gain > a1.st.engine.gain && a2.st.engine.rate > a1.st.engine.rate && a1.st.engine.rate > a0.st.engine.rate, 'nastawy silnika rosną z obrotami (głośność i ton)');
ok(a2.db > a0.db + 6, 'poziom wyjścia z analizatora rośnie ≥ 6 dB od stop do pełnej mocy', a0.db.toFixed(1) + ' → ' + a1.db.toFixed(1) + ' → ' + a2.db.toFixed(1) + ' dBFS');
ok(a2.db < -10 && a2.db > -40, 'pełna moc nie jest ani przesterowana, ani cicha (RMS ' + a2.db.toFixed(1) + ' dBFS)');

// --- 4. cisza poza tempem ×1: przyspieszenie czasu, pauza, mapa świata; powrót po ×1
const gate = async () => (await lvl(1600));
await ev(() => window.__kap.app.timeScale = 5); const g5 = await gate();
ok(g5.st.gate === 0 && g5.db < -55, 'tempo ×5: dźwięk cichnie', g5.db.toFixed(1) + ' dBFS');
await ev(() => window.__kap.app.timeScale = 1); const g1 = await gate();
ok(g1.st.gate === 1 && g1.db > -40, 'powrót do ×1: dźwięk wraca', g1.db.toFixed(1) + ' dBFS');
await ev(() => window.__kap.app.paused = true); const gp = await gate();
ok(gp.st.gate === 0 && gp.db < -55, 'pauza: dźwięk cichnie', gp.db.toFixed(1) + ' dBFS');
await wait(page, 4500);
const gs = await ev(() => window.__kap.Snd.state().ctx);
ok(gs === 'suspended', 'po kilku sekundach ciszy kontekst audio jest wstrzymany (oszczędza baterię)', gs);
await ev(() => window.__kap.app.paused = false); await wait(page, 2500);
const gr = await ev(() => ({ ctx: window.__kap.Snd.state().ctx, gate: window.__kap.Snd.state().gate, db: window.__kap.Snd.level() }));
ok(gr.ctx === 'running' && gr.gate === 1 && gr.db > -40, 'po zdjęciu pauzy kontekst wraca i dźwięk gra', JSON.stringify(gr));
await ev(() => window.__kap.openWorld()); const gw = await gate();
ok(gw.st.gate === 0 && gw.db < -55, 'mapa świata: dźwięk cichnie', gw.db.toFixed(1) + ' dBFS');
await ev(() => window.__kap.closeWorld()); await setEng(1); const gb = await gate();
ok(gb.st.gate === 1 && gb.db > -40, 'po zamknięciu mapy świata dźwięk wraca');

// --- 5. holowniki: siła nastawia głośność, strona jest przeciwna do siły, przy prędkości cichną (wygaszone jak przyciski)
const tugState = () => ev(() => { const K = window.__kap, sn = K.soundSnap(), st = K.Snd.state(); return { snap: sn.tugs, mix: st.tugs, F: K.app.s.tugF.slice(), vis: [K.TG && 0] }; });
await ev(() => { const K = window.__kap; K.setTug('bow', 0); K.setTug('stern', 0); }); await setEng(0);
const t0 = await (async () => { await wait(page, 1800); return tugState(); })();
ok(t0.snap[0] && t0.snap[1], 'statek ma oba rzędy holowników w stanie dźwięku (PCTC)');
ok(t0.mix[0].gain < 0.2 && t0.mix[0].wash === 0, 'holownik przy nastawie 0 tylko cicho mruczy, bez wody za rufą', JSON.stringify(t0.mix[0]));
await ev(() => { const K = window.__kap; K.setTug('bow', 1); K.setTug('stern', -1); });
await wait(page, 7000); await setEng(0);
const t1 = await tugState();
ok(t1.mix[0].gain > 3 * t0.mix[0].gain && t1.mix[0].wash > 0.05 && t1.mix[0].rate > t0.mix[0].rate, 'holownik dziobowy z pełną siłą: głośniej, wyżej, spienia wodę', JSON.stringify(t1.mix[0]));
ok(t1.mix[1].gain > 0.3, 'holownik rufowy też gra', JSON.stringify(t1.mix[1]));
ok(t1.snap[0].p === 1 && t1.snap[1].p === -1 && t1.mix[0].pan < -0.3 && t1.mix[1].pan > 0.3, 'dźwięk z burty przeciwnej do siły (dziób nastawa +1: pan ' + t1.mix[0].pan.toFixed(2) + ', rufa nastawa −1: pan ' + t1.mix[1].pan.toFixed(2) + ')');
ok(t1.snap[0].F > 0 && t1.snap[1].F < 0, 'siła rzeczywista ma ten sam znak co nastawa (F ' + t1.snap[0].F.toFixed(2) + ', ' + t1.snap[1].F.toFixed(2) + ')');
ok(t1.snap[1].dist < t1.snap[0].dist, 'rufowy jest bliżej mostka niż dziobowy (założenie: nadbudówka z tyłu)');
await ev(() => { const K = window.__kap; K.app.tvHold = false; K.app.s.u = 10; });
for (let i = 0; i < 6; i++) { await wait(page, 500); await ev(() => { window.__kap.app.s.u = 10; }); }
const t2 = await tugState();
ok(t2.snap[0].vis < 0.1 && t2.mix[0].gain < 0.05 && t2.mix[0].wash < 0.02, 'przy 10 m/s holowniki są wygaszone i milczą (jak ich ikony)', JSON.stringify({ vis: t2.snap[0].vis, mix: t2.mix[0] }));
await ev(() => { const K = window.__kap; K.setTug('bow', 0); K.setTug('stern', 0); });

// --- 6. inne statki: najbliższy w ruchu gra z kierunku, stojący milczy
await ev(() => { const K = window.__kap; K.NPC.manual = true; K.NPC.list.length = 0; K.app.s.u = 0; K.app.nu = 0; K.app.s.nu = 0; });
const spawn = (f, side, u0) => ev(([f, side, u0]) => { const K = window.__kap, s = K.app.s, c = Math.cos(s.psi), sn = Math.sin(s.psi), x = s.x + f * c - side * sn, y = s.y + f * sn + side * c;
  K.npcSpawnAt({ cls: 'holownik', g: 'tug', L: 28, B: 9, x, y, psi: s.psi, vc: u0, u0, variant: 1, route: [[x, y], [x + 400 * c, y + 400 * sn]] }); }, [f, side, u0]);
await spawn(0, 150, 4); await wait(page, 1600);
const n1 = await ev(() => ({ snap: window.__kap.soundSnap().npcs, mix: window.__kap.Snd.state().npcs }));
ok(n1.snap.length === 1 && Math.abs(n1.snap[0].d - 150) < 12, 'jednostka 150 m od statku jest w stanie dźwięku', JSON.stringify(n1.snap));
ok(n1.mix[0].gain > 0.01 && n1.mix[0].pan > 0.6, 'z prawej burty: słychać z prawej (pan ' + n1.mix[0].pan.toFixed(2) + ')');
await ev(() => { const K = window.__kap; K.NPC.list.length = 0; }); await spawn(0, -150, 4); await wait(page, 1200);
const n2 = await ev(() => window.__kap.Snd.state().npcs[0]);
ok(n2.pan < -0.6, 'z lewej burty: słychać z lewej (pan ' + n2.pan.toFixed(2) + ')');
await ev(() => { const K = window.__kap; K.NPC.list.length = 0; }); await spawn(0, 150, 0); await ev(() => { const q = window.__kap.NPC.list[0]; q.vc = 0; q.u = 0; q.acc = 0; q.dec = 100; }); await wait(page, 1200);
const n3 = await ev(() => ({ snap: window.__kap.soundSnap().npcs.length, g: window.__kap.Snd.state().npcs[0].gain }));
ok(n3.g === 0, 'stojąca (u = 0) jednostka milczy', JSON.stringify(n3));
await ev(() => { const K = window.__kap; K.NPC.list.length = 0; });

// --- 7. mewy: blisko lądu mają średni odstęp, wymuszony krzyk działa bez błędów
const gl = await ev(() => { const K = window.__kap; const s0 = K.Snd.state(); K.Snd.gull(); K.Snd.gull(); K.Snd.gull(); return { shore: K.soundSnap().shore, next: s0.nextGull, n: K.Snd.state().gulls }; });
ok(gl.shore !== null && gl.shore < 3000 && isFinite(gl.next), 'port ma ląd w zasięgu: mewy mają skończony odstęp (' + (gl.next && gl.next.toFixed(1)) + ' s, brzeg ' + Math.round(gl.shore) + ' m)');
ok(gl.n >= 3, 'wymuszone krzyki mew zagrały (3)');

// --- 8. okno »Dźwięk«: otwarcie, suwak, zapis, Esc przy zaznaczonym polu, klawisz D, odtworzenie po odświeżeniu
await page.click('#btnSound');
ok(await ev(() => !document.querySelector('#sndDlg').hidden && document.querySelector('#btnSound').getAttribute('aria-expanded') === 'true'), 'przycisk otwiera okno dźwięku');
await ev(() => { const r = document.querySelector('#sndV_tugs'); r.value = 50; r.dispatchEvent(new Event('input', { bubbles: true })); });
const sv = await ev(() => ({ out: document.querySelector('#sndV_tugs').nextElementSibling.textContent, ls: JSON.parse(localStorage.getItem('kap.sound')), cfg: window.__kap.Snd.cfg.vol.tugs }));
ok(sv.out === '50 %' && sv.cfg === 0.5 && sv.ls.vol.tugs === 0.5, 'suwak ustawia głośność holowników i zapisuje ją w localStorage', JSON.stringify(sv));
ok(await ev(() => document.activeElement && document.activeElement.id === 'sndOn'), 'fokus na przełączniku dźwięku');
await page.keyboard.press('Escape');
ok(await ev(() => document.querySelector('#sndDlg').hidden), 'Esc zamyka okno także przy zaznaczonym polu');
await page.keyboard.press('d'); await wait(page, 1500);
const off = await ev(() => ({ on: window.__kap.Snd.cfg.on, muted: document.querySelector('#btnSound').classList.contains('muted'), st: window.__kap.Snd.state(), db: window.__kap.Snd.level() }));
ok(off.on === false && off.muted && off.st.gate === 0 && off.db < -55, 'klawisz D wycisza (ikona przekreślona, poziom poniżej −55 dBFS)', JSON.stringify({ on: off.on, db: off.db }));
await page.keyboard.press('d'); await setEng(1); await wait(page, 1600);
ok(await ev(() => window.__kap.Snd.cfg.on && window.__kap.Snd.state().gate === 1 && window.__kap.Snd.level() > -40), 'drugie D włącza dźwięk z powrotem');
// --- 8b. szybkie wyciszenie: przycisk głośnika w kolumnie przycisków przy mapie (jest też na wąskim telefonie), jedno kliknięcie wycisza, drugie włącza
const m0 = await ev(() => { const b = document.querySelector('#btnMute'), r = b.getBoundingClientRect(); return { vis: !b.hidden && getComputedStyle(b).display !== 'none' && r.width >= 28 && r.height >= 28, pressed: b.getAttribute('aria-pressed'), inMapctl: !!b.closest('.mapctl'), muted: b.classList.contains('muted') }; });
ok(m0.vis && m0.inMapctl && m0.pressed === 'true' && !m0.muted, 'przycisk wyciszenia przy mapie: widoczny, wciśnięty (dźwięk włączony), ikona bez krzyżyka', JSON.stringify(m0));
await page.click('#btnMute'); await wait(page, 1500);
const m1 = await ev(() => { const b = document.querySelector('#btnMute'); return { on: window.__kap.Snd.cfg.on, pressed: b.getAttribute('aria-pressed'), muted: b.classList.contains('muted'), title: b.title, hdr: document.querySelector('#btnSound').classList.contains('muted'), ls: JSON.parse(localStorage.getItem('kap.sound')).on, gate: window.__kap.Snd.state().gate, db: window.__kap.Snd.level() }; });
ok(m1.on === false && m1.pressed === 'false' && m1.muted && m1.hdr && m1.ls === false, 'kliknięcie wycisza: przycisk puszczony z krzyżykiem, ikona w nagłówku też, zapis w localStorage', JSON.stringify(m1));
ok(m1.gate === 0 && m1.db < -55, 'po wyciszeniu poziom wyjścia poniżej −55 dBFS (' + m1.db.toFixed(1) + ')');
ok(/wyciszony/.test(m1.title) && /włączyć/.test(m1.title), 'podpowiedź mówi, że dźwięk jest wyciszony i kliknięcie go włączy', m1.title);
ok(await ev(() => document.querySelector('#sndOn').checked === false), 'pole w oknie dźwięku zgadza się z przyciskiem (wyłączone)');
await page.click('#btnMute'); await setEng(1); await wait(page, 1600);
const m2 = await ev(() => { const b = document.querySelector('#btnMute'); return { on: window.__kap.Snd.cfg.on, pressed: b.getAttribute('aria-pressed'), muted: b.classList.contains('muted'), gate: window.__kap.Snd.state().gate, db: window.__kap.Snd.level() }; });
ok(m2.on === true && m2.pressed === 'true' && !m2.muted && m2.gate === 1 && m2.db > -40, 'drugie kliknięcie włącza dźwięk z powrotem (silnik znów słychać)', JSON.stringify(m2));
await page.keyboard.press('d'); await wait(page, 300);
ok(await ev(() => document.querySelector('#btnMute').getAttribute('aria-pressed') === 'false'), 'klawisz D przestawia też przycisk przy mapie');
await page.keyboard.press('d'); await wait(page, 300);
await page.click('#btnSound'); await page.click('#sndOn'); await wait(page, 200);
ok(await ev(() => document.querySelector('#btnMute').getAttribute('aria-pressed') === 'false' && document.querySelector('#btnMute').classList.contains('muted')), 'pole „Dźwięk włączony” w oknie przestawia też przycisk przy mapie');
await page.click('#sndOn'); await page.keyboard.press('Escape');
await page.click('#btnSound'); await page.click('#sndDlg', { position: { x: 4, y: 4 } });
ok(await ev(() => document.querySelector('#sndDlg').hidden), 'kliknięcie tła zamyka okno');
await page.reload();
await page.waitForFunction(() => window.__kap && window.__kap.Snd && window.__kap.app && window.__kap.app.s, null, { timeout: 20000 });
const rl = await ev(() => ({ vol: window.__kap.Snd.cfg.vol.tugs, on: window.__kap.Snd.cfg.on }));
ok(rl.vol === 0.5 && rl.on === true, 'po odświeżeniu mikser jest zapamiętany (holowniki 50 %)', JSON.stringify(rl));
await ev(() => window.__kap.closeWorld());            // po odświeżeniu gra zaczyna od mapy świata
await page.click('#btnMute');                          // wyciszenie przycisku przy mapie przeżywa odświeżenie i po pierwszym geście nadal jest cisza
await page.reload();
await page.waitForFunction(() => window.__kap && window.__kap.Snd && window.__kap.app && window.__kap.app.s, null, { timeout: 20000 });
await ev(() => window.__kap.closeWorld());
const rm = await ev(() => { const b = document.querySelector('#btnMute'); return { on: window.__kap.Snd.cfg.on, pressed: b.getAttribute('aria-pressed'), muted: b.classList.contains('muted'), hdr: document.querySelector('#btnSound').classList.contains('muted') }; });
ok(rm.on === false && rm.pressed === 'false' && rm.muted && rm.hdr, 'wyciszenie jest zapamiętane po odświeżeniu (przycisk przy mapie i w nagłówku z krzyżykiem)', JSON.stringify(rm));
await page.mouse.click(700, 520); await page.waitForFunction(() => window.__kap.Snd.ready, null, { timeout: 15000 }); await setEng(1); await wait(page, 1800);
ok(await ev(() => window.__kap.Snd.level() < -55 && window.__kap.Snd.state().gate === 0), 'po odświeżeniu i geście wyciszona gra milczy mimo pełnej maszyny');
await page.click('#btnMute'); await wait(page, 1500);
ok(await ev(() => window.__kap.Snd.cfg.on && window.__kap.Snd.level() > -40), 'kliknięcie przycisku odblokowuje dźwięk po wyciszonym starcie (pierwszy gest nie był stracony)');
ok(!logs.some((l) => l.startsWith('PAGEERROR')), 'brak błędów skryptu', logs.filter((l) => l.startsWith('PAGEERROR')).join('\n'));
await browser.close();

// --- 9. układ: przycisk w nagłówku mieści się i nie powiększa nagłówka (komputer, telefon pionowo i poziomo)
for (const [w, h, name] of [[1440, 900, 'komputer'], [844, 390, 'telefon poziomo 844×390'], [704, 285, 'telefon poziomo 704×285'], [390, 844, 'telefon pionowo 390×844'], [360, 654, 'telefon pionowo 360×654']]) {
  const B = await open({ w, h, launchArgs: ARGS });
  const r = await B.page.evaluate(() => {
    const hdr = document.querySelector('.hdr'), btn = document.querySelector('#btnSound'), help = document.querySelector('#btnHelp'), br = btn.getBoundingClientRect(), hr = hdr.getBoundingClientRect(), pr = help.getBoundingClientRect();
    const h1 = hr.height; btn.style.display = 'none'; const h0 = hdr.getBoundingClientRect().height; btn.style.display = '';
    const inside = br.left >= hr.left - 0.5 && br.right <= hr.right + 0.5 && br.top >= hr.top - 0.5 && br.bottom <= hr.bottom + 0.5;
    const overlap = !(br.right <= pr.left + 0.5 || br.left >= pr.right - 0.5 || br.bottom <= pr.top + 0.5 || br.top >= pr.bottom - 0.5);
    const over = [...hdr.querySelectorAll('button,select')].filter((e) => e !== btn && !e.hidden && getComputedStyle(e).display !== 'none').some((e) => { const q = e.getBoundingClientRect(); return !(br.right <= q.left + 0.5 || br.left >= q.right - 0.5 || br.bottom <= q.top + 0.5 || br.top >= q.bottom - 0.5); });
    return { hidden: getComputedStyle(btn).display === 'none', inside, overlap, over, h1, h0, w: br.width, hdrW: hr.width, vw: innerWidth, sw: document.documentElement.scrollWidth };
  });
  if (w <= 639) {                                        // wąski telefon: nagłówek jest pełny, więc przycisk jest w pomocy (?)
    ok(r.hidden, name + ': przycisk dźwięku schowany w nagłówku (miejsce zajmują przyciski czasu)');
    await B.page.click('#btnHelp'); await B.page.click('#btnSoundHelp');
    ok(await B.page.evaluate(() => !document.querySelector('#sndDlg').hidden && document.querySelector('#help').hidden), name + ': przycisk w pomocy otwiera okno dźwięku i zamyka pomoc');
    await B.page.click('#sndClose');
  } else ok(r.inside && !r.over, name + ': przycisk dźwięku mieści się w nagłówku i nie nachodzi na inne przyciski', JSON.stringify(r));
  ok(Math.abs(r.h1 - r.h0) < 1, name + ': przycisk nie powiększa nagłówka (' + r.h0 + ' → ' + r.h1 + ' px)');
  ok(r.sw <= r.vw + 1, name + ': strona nie ma poziomego przewijania (' + r.sw + ' ≤ ' + r.vw + ')');
  // przycisk wyciszenia w kolumnie przycisków mapy jest na każdym ekranie (też na wąskim telefonie), w widoku, bez nakładania na inne przyciski mapy
  const mu = await B.page.evaluate(() => {
    const b = document.querySelector('#btnMute'), r = b.getBoundingClientRect(), vis = getComputedStyle(b).display !== 'none' && r.width >= 28 && r.height >= 28;
    const hit = [...document.querySelectorAll('.mapctl .btn, .zoomctl .btn')].filter((e) => e !== b && getComputedStyle(e).display !== 'none').some((e) => { const q = e.getBoundingClientRect(); return !(r.right <= q.left + 0.5 || r.left >= q.right - 0.5 || r.bottom <= q.top + 0.5 || r.top >= q.bottom - 0.5); });
    return { vis, inView: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5, hit, w: Math.round(r.width), x: Math.round(r.left), y: Math.round(r.top), vw: innerWidth, vh: innerHeight };
  });
  ok(mu.vis && mu.inView && !mu.hit, name + ': przycisk wyciszenia przy mapie jest widoczny, w ekranie i nie nachodzi na inne przyciski mapy', JSON.stringify(mu));
  // okno dźwięku mieści się w ekranie i da się zamknąć
  if (w > 639) await B.page.click('#btnSound'); else { await B.page.click('#btnHelp'); await B.page.click('#btnSoundHelp'); }
  const d = await B.page.evaluate(() => { const i = document.querySelector('.snd-in').getBoundingClientRect(), c = document.querySelector('#sndClose').getBoundingClientRect(); return { fit: i.left >= -0.5 && i.right <= innerWidth + 0.5 && i.top >= -0.5 && i.bottom <= innerHeight + 0.5, closeVis: c.bottom <= innerHeight + 0.5 || document.querySelector('.snd-in').scrollHeight > document.querySelector('.snd-in').clientHeight, vh: innerHeight, ih: i.height }; });
  ok(d.fit, name + ': okno dźwięku mieści się w ekranie (przewija się, gdy za niskie)', JSON.stringify(d));
  await B.page.click('#sndClose');
  await B.page.keyboard.press('i'); await B.page.waitForTimeout(400);       // sama mapa: kolumna przycisków się upraszcza, a wyciszenie zostaje
  const mm = await B.page.evaluate(() => { const b = document.querySelector('#btnMute'), r = b.getBoundingClientRect(); return { ui: document.documentElement.dataset.ui, vis: getComputedStyle(b).display !== 'none' && r.width >= 28, inView: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5 }; });
  ok(mm.ui === 'min' && mm.vis && mm.inView, name + ': w trybie samej mapy przycisk wyciszenia zostaje widoczny', JSON.stringify(mm));
  await B.browser.close();
}
console.log(bad ? '\n' + bad + ' BŁĘDÓW' : '\nwszystko OK');
process.exit(bad ? 1 : 0);
