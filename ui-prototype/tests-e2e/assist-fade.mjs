// Wygaszanie pomocy bocznej przy prędkości: gdy statek jest za szybki, żeby ster dziobowy albo holowniki działały skutecznie (fizyka: thrusterEffAt, tugEffAt),
// ich rzędy przycisków blakną (prawie przezroczyste) i przestają reagować, a w panelu suwaki i „zeruj” są wyłączone. Granica to 40 % pełnej siły, powrót od 45 %.
// Ster dziobowy (liczy się prędkość wzdłużna u): wyłącza się przy ok. 4,8 kn, wraca poniżej ok. 4,3 kn. Holowniki (prędkość całkowita V): ok. 5,8 kn, powrót poniżej ok. 5,6 kn.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node assist-fade.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const A = (page, fn, arg) => page.evaluate(fn, arg);
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; }, sel);
const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const load = (page, ship, port = 'cw', scen = 0, ld = 'laden') => page.evaluate(([ship, port, scen, ld]) => {
  const k = window.__kap; k.app.shipKey = ship; k.app.loading = ld; document.querySelector('#selShip').value = ship; k.setPort(port); k.app.scen = scen; k.loadScenario();
}, [ship, port, scen, ld]);
// ustawia prędkość statku (m/s) przy zatrzymanej symulacji i czeka, aż HUD (co 70 ms) i animacja przejścia (0,4 s) się ustalą
const speed = async (page, u, v = 0) => { await A(page, ([u, v]) => { const a = window.__kap.app; a.paused = true; a.s.u = u; a.s.v = v; a.s.r = 0; }, [u, v]); await page.waitForTimeout(650); };
const row = (page, id) => A(page, (id) => { const r = document.querySelector(id); return { off: r.hasAttribute('data-off'), op: +getComputedStyle(r).opacity, dis: [...r.querySelectorAll('button')].map((b) => b.disabled) }; }, id);
const state = async (page) => ({ thr: await row(page, '#tgThr'), bow: await row(page, '#tgBow'), stern: await row(page, '#tgStern') });
const vals = (page) => A(page, () => { const a = window.__kap.app; return { thr: a.thr, bow: a.tugBow, stern: a.tugStern }; });
const click = async (page, sel) => { const r = await rect(page, sel); await page.mouse.click(...center(r)); };
const alive = (r) => !r.off && r.op > 0.99 && r.dis.every((d) => !d);
const faded = (r) => r.off && r.op < 0.25 && r.dis.every((d) => d);
const kn = (m) => (m / 0.514444).toFixed(1);

/* ================= komputer 1440×900: PCTC (ster dziobowy + dwa holowniki), tryb dotykowy ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'pctc', load: 'laden' });
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(400);
  await click(page, '#btnTouch'); await page.waitForTimeout(700);

  await speed(page, 0.5);
  let st = await state(page);
  ok(alive(st.thr) && alive(st.bow) && alive(st.stern), 'wolno (' + kn(0.5) + ' kn): wszystkie trzy rzędy pełne i aktywne', JSON.stringify(st));
  ok((await A(page, () => !document.querySelector('#bowSlider').disabled && !document.querySelector('#thrSlider').disabled)), 'wolno: suwaki panelu aktywne');

  await speed(page, 2.3);
  st = await state(page);
  ok(alive(st.thr) && alive(st.bow) && alive(st.stern), 'ster dziobowy ma 43 % przy ' + kn(2.3) + ' kn: jeszcze nad granicą 40 %, wszystko aktywne', JSON.stringify(st));

  await speed(page, 2.7);
  st = await state(page);
  ok(faded(st.thr), 'u = ' + kn(2.7) + ' kn: ster dziobowy (35 %) prawie przezroczysty i nieaktywny: opacity ' + st.thr.op.toFixed(2), JSON.stringify(st.thr));
  ok(alive(st.bow) && alive(st.stern), 'u = ' + kn(2.7) + ' kn: holowniki (56 %) dalej pełne i aktywne');
  ok(st.thr.op > 0.05, 'wygaszony rząd jest nadal widoczny (opacity > 0,05), nie znika całkiem: ' + st.thr.op.toFixed(2));
  await click(page, '#aThrR'); await click(page, '#aThrM');
  ok((await vals(page)).thr === 0, 'dotknięcie wygaszonego steru dziobowego nic nie zmienia');
  await click(page, '#aBowR'); await click(page, '#aBowR');
  ok((await vals(page)).bow === 0.5, 'a holownik dziobowy dalej reaguje (2 × 25 % = ' + (await vals(page)).bow + ')');
  const ps = await A(page, () => ({ sl: document.querySelector('#thrSlider').disabled, slb: document.querySelector('#bowSlider').disabled, f: document.querySelector('#fThr').hasAttribute('data-off'), fb: document.querySelector('#fBow').hasAttribute('data-off'), z: [...document.querySelectorAll('[data-zero="thr"]')].every((b) => b.disabled), zb: [...document.querySelectorAll('[data-zero="bow"]')].some((b) => b.disabled), fop: +getComputedStyle(document.querySelector('#fThr')).opacity }));
  ok(ps.sl && ps.f && ps.z && !ps.slb && !ps.fb && !ps.zb && ps.fop < 0.5, 'panel: blok steru dziobowego przygaszony, suwak i „zeruj” wyłączone; blok holownika bez zmian', JSON.stringify(ps));
  const lab = await A(page, () => document.querySelector('#aThrR').getAttribute('aria-label') + ' | ' + document.querySelector('#aThrM').title);
  ok(/Nieaktywne/.test(lab) && /kn/.test(lab), 'opis wygaszonego przycisku mówi dlaczego: ' + lab);

  await speed(page, 3.2);
  st = await state(page);
  ok(faded(st.thr) && faded(st.bow) && faded(st.stern), 'u = ' + kn(3.2) + ' kn: wszystkie trzy rzędy wygaszone', JSON.stringify(st));
  const before = await vals(page);
  await click(page, '#aBowR'); await click(page, '#aSternL'); await click(page, '#aBowM');
  const after = await vals(page);
  ok(JSON.stringify(before) === JSON.stringify(after), 'dotknięcia wygaszonych rzędów nie zmieniają nastaw (zostają: ' + JSON.stringify(after) + ')');
  ok(before.bow === 0.5, 'nastawa holownika zostaje mimo wygaszenia (' + before.bow + ')');
  const txt = await A(page, () => document.querySelector('#aBowV').textContent);
  ok(txt === 'P50', 'wygaszony przycisk nadal pokazuje nastawę: ' + txt);
  await page.screenshot({ path: 'a_fade_desktop_off.png' });

  // klawiatura nie jest blokowana (ucieczka: zerowanie bez przycisków)
  await A(page, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true })));
  ok((await vals(page)).bow === 0.25, 'klawisz Z działa także przy wygaszonym rzędzie (' + (await vals(page)).bow + ')');
  await A(page, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true })));

  // histereza: powrót dopiero poniżej progu + 5 punktów
  await speed(page, 2.3);
  st = await state(page);
  ok(faded(st.thr) && alive(st.bow) && alive(st.stern), 'zwalnianie do ' + kn(2.3) + ' kn: holowniki wracają (81 %), ster dziobowy (43 %) jeszcze nie (histereza 45 %)', JSON.stringify(st));
  await speed(page, 2.1);
  st = await state(page);
  ok(alive(st.thr), 'przy ' + kn(2.1) + ' kn ster dziobowy (48 %) wraca', JSON.stringify(st.thr));
  ok((await A(page, () => !document.querySelector('#thrSlider').disabled && !document.querySelector('#fThr').hasAttribute('data-off'))), 'panel: suwak steru dziobowego znowu aktywny');
  await click(page, '#aThrR');
  ok((await vals(page)).thr === 0.25, 'po powrocie ster dziobowy znowu reaguje');
  const lab2 = await A(page, () => document.querySelector('#aThrR').getAttribute('aria-label'));
  ok(!/Nieaktywne/.test(lab2), 'opis nie wspomina już o wygaszeniu: ' + lab2);

  // holowniki liczą prędkość całkowitą (także boczną), ster dziobowy tylko wzdłużną
  await speed(page, 0, 3.2);
  st = await state(page);
  ok(faded(st.bow) && faded(st.stern) && alive(st.thr), 'dryf boczny ' + kn(3.2) + ' kn (u = 0): holowniki wygaszone (V), ster dziobowy nie (liczy się u)', JSON.stringify(st));
  await speed(page, 0, 0);
  st = await state(page);
  ok(alive(st.thr) && alive(st.bow) && alive(st.stern), 'po zatrzymaniu wszystko wraca');

  // przytrzymanie w toku przerywa się, gdy rząd gaśnie
  await A(page, () => { const k = window.__kap; k.setThr(0); });
  { const r = await rect(page, '#aThrR'); const [x, y] = center(r); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(700);
    const v1 = (await vals(page)).thr;
    await A(page, () => { const a = window.__kap.app; a.s.u = 3.5; });
    await page.waitForTimeout(900);
    const v2 = (await vals(page)).thr, held = await A(page, () => !!document.querySelector('.tbtn.ab.held'));
    await page.waitForTimeout(500); const v3 = (await vals(page)).thr;
    await page.mouse.up();
    ok(v1 > 0 && v2 >= v1 && v3 === v2 && !held, 'przytrzymanie w toku: nastawa rosła (' + v1 + '), po wygaszeniu stoi (' + v2 + ' → ' + v3 + ') i przycisk nie zostaje wciśnięty'); }

  // wszystkie statki: po załadowaniu scenariusza (statek płynie z prędkością podejścia) wygaszone są dokładnie te rzędy, których urządzenie przy tej prędkości traci skuteczność;
  // po zatrzymaniu statku nic nie zostaje wygaszone (żadnych resztek stanu po poprzednim statku)
  const ships = await A(page, () => window.__kap.SHIP_LIST.map(([k]) => k));
  const bad2 = [], bad3 = [];
  let wygaszone = 0;
  for (const k of ships) {
    await load(page, k, 'cw'); await page.waitForTimeout(350);
    const r = await A(page, () => {
      const a = window.__kap.app, s = a.s, sh = a.ship, n = sh.spec.tug.n, V = Math.hypot(s.u, s.v), te = Math.max(0, Math.min(1, (3.6 - V) / 1.6)), he = 1 / (1 + (s.u / 2) ** 2);
      const off = (q) => document.querySelector(q).hasAttribute('data-off'), dis = (q) => [...document.querySelector(q).querySelectorAll('button')].every((b) => b.disabled);
      return { u: +s.u.toFixed(2), thr: sh.thrusterF > 0, bow: n > 1, stern: n >= 1, wantThr: sh.thrusterF > 0 && he < 0.4, wantBow: n > 1 && te < 0.4, wantStern: n >= 1 && te < 0.4,
        offThr: off('#tgThr') && dis('#tgThr'), offBow: off('#tgBow') && dis('#tgBow'), offStern: off('#tgStern') && dis('#tgStern'), anyOff: !!document.querySelector('.trow[data-off],.force[data-off]') };
    });
    wygaszone += +r.offThr + +r.offBow + +r.offStern;
    if (r.wantThr !== r.offThr || r.wantBow !== r.offBow || r.wantStern !== r.offStern) bad2.push(k + ' ' + JSON.stringify(r));
    await speed(page, 0);
    const z = await A(page, () => ({ rows: !!document.querySelector('.trow[data-off],.force[data-off]'), dis: [...document.querySelectorAll('.tbtn.ab')].some((b) => b.disabled), sl: ['#thrSlider', '#bowSlider', '#sternSlider'].filter((q) => document.querySelector(q).disabled && !document.querySelector(q).closest('.force').classList.contains('off')) }));
    if (z.rows || z.dis || z.sl.length) bad3.push(k + ' ' + JSON.stringify(z));
    await A(page, () => { window.__kap.app.paused = false; });
  }
  ok(bad2.length === 0, `wszystkie statki (${ships.length}): po załadowaniu scenariusza wygaszone są dokładnie rzędy, którym brakuje skuteczności przy prędkości podejścia (razem ${wygaszone} rzędów)`, bad2.slice(0, 3).join(' | '));
  ok(wygaszone > 0, 'przynajmniej część statków startuje za szybko dla swojej pomocy bocznej (test ma co sprawdzać)');
  ok(bad3.length === 0, `wszystkie statki (${ships.length}): po zatrzymaniu nic nie zostaje wygaszone ani wyłączone`, bad3.slice(0, 3).join(' | '));
  ok(logs.filter((l) => !noise(l)).length === 0, 'komputer: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon w pionie 360×654 (dotyk) ================= */
{
  const { browser, page, logs } = await open({ w: 360, h: 654, dsf: 2, scheme: 'dark', ship: 'pctc', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(1500);
  await speed(page, 3.2);
  const st = await state(page);
  ok(faded(st.thr) && faded(st.bow) && faded(st.stern), 'telefon: przy ' + kn(3.2) + ' kn wszystkie rzędy wygaszone', JSON.stringify(st));
  const R = await rect(page, '#aBowR');
  await page.touchscreen.tap(...center(R)); await page.waitForTimeout(250);
  ok((await vals(page)).bow === 0, 'telefon: dotknięcie wygaszonego przycisku nic nie zmienia');
  // przyciski maszyny i steru nadal działają
  const v0 = await A(page, () => window.__kap.app.nu);
  await page.touchscreen.tap(...center(await rect(page, '#tAhead'))); await page.waitForTimeout(250);
  ok((await A(page, () => window.__kap.app.nu)) !== v0, 'telefon: przycisk maszyny „naprzód” dalej działa');
  await page.screenshot({ path: 'a_fade_phone_off.png' });
  await speed(page, 0.3);
  await page.touchscreen.tap(...center(await rect(page, '#aBowR'))); await page.waitForTimeout(250);
  ok((await vals(page)).bow === 0.25, 'telefon: po zwolnieniu dotknięcie znowu działa');
  await page.screenshot({ path: 'a_fade_phone_on.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
