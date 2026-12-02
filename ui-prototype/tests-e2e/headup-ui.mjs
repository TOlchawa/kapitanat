// Widok „z mostka” (head-up): kliknięcie kompasu (albo V) ustawia statek w środku wolnego obszaru mapy, dziobem zawsze do góry ekranu, a świat się obraca.
// Sprawdza kamerę Phasera (getWorldPoint) niezależnie od własnego rzutowania gry, kompas, napisy, przesuwanie, zoom, wyjście z widoku, pamięć wyboru i telefon.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node headup-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const load = (page, ship, scen = 1) => page.evaluate(([ship, scen]) => {
  const K = window.__kap, A = K.app; A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; K.setPort('cw'); A.scen = scen; K.loadScenario(); A.paused = false; A.windSpd = 6; A.windFrom = 250;
}, [ship, scen]);
const waitHu = (page, v) => page.waitForFunction((v) => window.__kap.view.hu === v, v, { timeout: 8000 });
// Co widzi kamera: świat w środku wolnego obszaru, kierunek „w górę ekranu” w świecie, rozbieżność własnego rzutowania z kamerą
const probe = (page) => page.evaluate(() => {
  const K = window.__kap, A = K.app, v = K.view, cam = K.cam, d = K.dpr, w = cam.width, h = cam.height;
  const c = cam.getWorldPoint(w / 2 + v.ox, h / 2 + v.oy), c2 = cam.getWorldPoint(w / 2 + v.ox, h / 2 + v.oy - 100 * d);
  const ship = [A.s.y, -A.s.x], up = [c2.x - c.x, c2.y - c.y], ul = Math.hypot(up[0], up[1]) || 1;
  const hd = [Math.sin(A.s.psi), -Math.cos(A.s.psi)];                      // kierunek dziobu w świecie (x wschód, y południe)
  const P = [ship[0] + 55, ship[1] - 80], [sx, sy] = K.worldToCss(P[0], P[1]), back = cam.getWorldPoint(sx * d, sy * d);
  return { dCenter: Math.hypot(c.x - ship[0], c.y - ship[1]) * v.zoom / d, dot: (up[0] * hd[0] + up[1] * hd[1]) / ul, hu: v.hu, rot: v.rot, psi: A.s.psi, projErr: Math.hypot(back.x - P[0], back.y - P[1]) * v.zoom / d, headUp: A.headUp, follow: A.follow };
});

/* ================= pulpit 1440×900 ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden' });
  await load(page, 'kuter', 1);
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(15); for (let i = 0; i < 300; i++) K.advance(0.1); });
  await page.waitForTimeout(700);
  let r = await probe(page);
  ok(r.headUp === false && Math.abs(r.rot) < 1e-9 && r.hu === 0, 'start: północ u góry, widok z mostka wyłączony', JSON.stringify(r));
  ok((await page.getAttribute('#compass', 'aria-pressed')) === 'false' && !(await page.evaluate(() => document.querySelector('#compass').matches('[hidden]'))), 'kompas jest przyciskiem (aria-pressed=false)');
  const t0 = await page.evaluate(() => document.querySelector('#compassN').getAttribute('transform') + '|' + document.querySelector('#compassShip').style.display);
  ok(/rotate\(0\.0\)\|none/.test(t0), 'kompas przy północy u góry: znacznik N bez obrotu, bez znacznika statku', t0);

  await page.click('#compass'); await waitHu(page, 1);
  await page.waitForTimeout(200);
  r = await probe(page);
  ok(r.headUp === true && r.hu === 1 && r.follow === true, 'kliknięcie kompasu włącza widok z mostka (kamera za statkiem)', JSON.stringify(r));
  ok(r.dot > 0.99999, 'dziób jest dokładnie u góry ekranu: „w górę” na ekranie = kurs statku (cos ' + r.dot.toFixed(6) + ')');
  ok(Math.abs(Math.abs(r.rot) - Math.abs(Math.atan2(Math.sin(r.psi), Math.cos(r.psi)))) < 1e-6 && Math.sign(r.rot) !== Math.sign(Math.atan2(Math.sin(r.psi), Math.cos(r.psi))), 'obrót kamery to −kurs (' + (r.rot * 180 / Math.PI).toFixed(1) + '° przy kursie ' + (((r.psi * 180 / Math.PI) % 360 + 360) % 360).toFixed(1) + '°)');
  ok(r.dCenter < 0.5, 'statek stoi w środku wolnego obszaru (odchyłka ' + r.dCenter.toFixed(2) + ' px)');
  ok(r.projErr < 0.5, 'własne rzutowanie napisów zgadza się z kamerą Phasera (odchyłka ' + r.projErr.toFixed(3) + ' px)');
  ok((await page.getAttribute('#compass', 'aria-pressed')) === 'true', 'kompas: aria-pressed=true');
  const t1 = await page.evaluate(() => ({ n: document.querySelector('#compassN').getAttribute('transform'), sh: document.querySelector('#compassShip').style.display, w: document.querySelector('#windArrow').getAttribute('transform'), ship: window.__kap.app.s.psi, wf: window.__kap.app.windFrom }));
  const rotDeg = r.rot * 180 / Math.PI;
  ok(Math.abs(parseFloat(t1.n.slice(7)) - rotDeg) < 0.1 && t1.sh === '', 'kompas: znacznik N obrócony o ' + rotDeg.toFixed(1) + '°, widoczny znacznik statku', JSON.stringify(t1));
  ok(Math.abs(((parseFloat(t1.w.slice(7)) - (t1.wf + 180 + rotDeg)) % 360 + 540) % 360 - 180) < 0.1, 'kompas: strzałka wiatru jest obrócona razem ze światem', t1.w);
  await page.screenshot({ path: 'h_desk_on.png' });

  // statek skręca: dziób zostaje u góry
  const errs = [];
  for (const [nu, rud] of [[0.3, 35], [0.3, -35], [0.2, 20]]) {
    await page.evaluate(([nu, rud]) => { const K = window.__kap; K.setNu(nu); K.setRudder(rud); for (let i = 0; i < 400; i++) K.advance(0.1); }, [nu, rud]);
    await page.waitForTimeout(350);
    const q = await probe(page); errs.push(q.dot, q.dCenter);
    ok(q.dot > 0.99999 && q.dCenter < 0.5, 'po skręcie (ster ' + rud + '°): kurs ' + (((q.psi * 180 / Math.PI) % 360 + 360) % 360).toFixed(0) + '°, dziób u góry, statek w środku (' + q.dCenter.toFixed(2) + ' px)', JSON.stringify(q));
  }

  // napisy zostają poziome, mapa nie da się przesuwać, zoom działa
  const lab = await page.evaluate(() => [...document.querySelectorAll('#labels .lab')].filter((e) => !e.hidden).map((e) => e.style.transform).filter((t) => /rotate|skew|matrix/.test(t)).length);
  ok(lab === 0, 'napisy na mapie nie są obracane');
  const c0 = await page.evaluate(() => [window.__kap.view.cx, window.__kap.view.cy, window.__kap.app.s.y, -window.__kap.app.s.x]);
  await page.mouse.move(500, 500); await page.mouse.down(); await page.mouse.move(380, 420, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  r = await probe(page);
  ok(r.headUp && r.follow && r.dCenter < 0.5, 'przeciąganie mapy nie przesuwa kamery w widoku z mostka', JSON.stringify(r));
  const z0 = await page.evaluate(() => window.__kap.view.zoom);
  await page.mouse.move(500, 500); await page.mouse.wheel(0, -400); await page.waitForTimeout(300);
  const z1 = await page.evaluate(() => window.__kap.view.zoom); r = await probe(page);
  ok(z1 > z0 * 1.2 && r.dCenter < 0.5 && r.dot > 0.99999, 'kółko myszy przybliża, statek zostaje w środku (zoom ' + z0.toFixed(2) + ' → ' + z1.toFixed(2) + ')');

  // klawisz V, pamięć wyboru, odświeżenie strony
  await page.keyboard.press('v'); await waitHu(page, 0);
  r = await probe(page);
  ok(r.headUp === false && Math.abs(r.rot) < 1e-9, 'klawisz V wyłącza widok z mostka, północ znów u góry', JSON.stringify(r));
  ok((await page.evaluate(() => localStorage.getItem('kap.headup2'))) === 'off', 'wybór (wyłączony) zapamiętany w przeglądarce');
  await page.keyboard.press('v'); await waitHu(page, 1);
  ok((await page.evaluate(() => localStorage.getItem('kap.headup2'))) === 'on' && (await probe(page)).headUp, 'klawisz V włącza widok z mostka, wybór zapamiętany');

  // klawiatura na kompasie: Enter przełącza, spacja nie zatrzymuje gry
  await page.focus('#compass'); await page.keyboard.press('Enter'); await waitHu(page, 0);
  ok((await probe(page)).headUp === false, 'Enter na kompasie przełącza widok');
  const pz = await page.evaluate(() => window.__kap.app.paused);
  await page.keyboard.press(' '); await waitHu(page, 1);
  ok((await probe(page)).headUp === true && (await page.evaluate(() => window.__kap.app.paused)) === pz, 'spacja na kompasie przełącza widok i nie pauzuje gry');

  // przycisk kamery za statkiem wyłącza widok z mostka
  await page.click('#btnFollow'); await waitHu(page, 0);
  r = await probe(page);
  ok(r.headUp === false && r.follow === false && Math.abs(r.rot) < 1e-9, 'wyłączenie kamery za statkiem kończy widok z mostka', JSON.stringify(r));
  await page.click('#btnFollow');
  await page.click('#compass'); await waitHu(page, 1);
  await page.keyboard.press('h'); await waitHu(page, 0);
  ok((await probe(page)).headUp === false, 'H (cały port) kończy widok z mostka');

  // odświeżenie: widok z mostka wraca
  await page.click('#compass'); await waitHu(page, 1);
  await page.reload();
  await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  await page.evaluate(() => { window.__kap.Career.cheat = true; window.__kap.closeWorld(); });
  await page.waitForTimeout(1200);
  r = await probe(page);
  ok(r.headUp === true && r.hu === 1 && r.dot > 0.99999, 'po odświeżeniu strony widok z mostka jest zapamiętany', JSON.stringify(r));
  ok(logs.filter((l) => !noise(l)).length === 0, 'pulpit: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon w pionie 390×844, tryb dotykowy ================= */
{
  const { browser, page, logs } = await open({ w: 390, h: 844, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'kuter', 1);
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(20); for (let i = 0; i < 300; i++) K.advance(0.1); });
  await page.waitForTimeout(600);
  const cb = await rect(page, '#compass');
  ok(!!cb && cb.w >= 40 && cb.h >= 40, 'telefon: kompas widoczny i wystarczająco duży do dotknięcia (' + (cb ? Math.round(cb.w) + '×' + Math.round(cb.h) : 'brak') + ' px)');
  await page.tap('#compass'); await waitHu(page, 1);
  const r = await probe(page);
  ok(r.headUp && r.dot > 0.99999 && r.dCenter < 0.5, 'telefon: dotknięcie kompasu włącza widok z mostka, statek w środku wolnego obszaru', JSON.stringify(r));
  await page.screenshot({ path: 'h_phone_on.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
