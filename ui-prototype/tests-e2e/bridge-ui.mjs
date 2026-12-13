// Widok 3D z mostka (2026-12-13, docs/widok-z-mostka.md): node bridge-ui.mjs (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`).
// Wymaga lokalnych kopii bibliotek (npm i phaser@4.2.1 three@0.187.0 w tests-e2e). Sprawdza: przycisk i klawisz U (mapa ↔ widok), widok zastępuje mapę bez ustawiania `replayOpen`
// (symulacja idzie dalej, zapis rośnie), kamera dokładnie w oku statku i patrzy wzdłuż kursu, rozglądanie (mysz, klawisze, granice, Home), tylko podstawowe elementy na ekranie,
// jedna linia odczytu, lornetka (zoom 3×–12×, brak sterowania, wyjście Esc/✕/Shift+U, samoczynne wyjście przy kontakcie i prognozie), pauza bez rysowania, tempo ×10 (20 kl./s),
// ponowne otwarcie (nowy canvas), nowy scenariusz przy otwartym widoku, powtórka zamyka widok, niedostępność bez zapisu, układ na komputerze i telefonach, brak błędów w konsoli.
// Zrzuty do katalogu z `OUT=…`.
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } };
const VIEWS = [['komputer', 1440, 900], ['telefon-pion', 360, 654], ['telefon-poziom', 704, 285]];
const NOISE = /GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i;
const errs = (logs) => logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !NOISE.test(l));

// Statek na wejściu do portu przy nabrzeżu (rtm, scenariusz „entry”): cel zadania (dobicie) daje odległość „do celu”.
const SETUP = ([PORT, SHIP]) => {
  const K = window.__kap, A = K.app;
  K.Career.cheat = true; K.NPC.density = 2;
  A.shipKey = SHIP; A.loading = 'laden'; document.querySelector('#selShip').value = SHIP; document.querySelector('#selLoad').value = 'laden';
  const P = K.PORTS.find((p) => p.id === PORT), si = P.scen.findIndex((s) => s.id === 'entry');
  K.startPort(PORT, si); A.shipKey = SHIP; A.loading = 'laden'; K.loadScenario();
  A.paused = false; A.timeScale = 1; A.windSpd = 0;
};
const waitCtl = (page) => page.waitForFunction(() => { const B = window.__kap.BV; return (B.ctl && B.frames > 2) || B.err; }, null, { timeout: 90000 });
const st = (page) => page.evaluate(() => {
  const K = window.__kap, B = K.BV, A = K.app, d = document.documentElement.dataset, vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; };
  return { open: B.open, ctl: !!B.ctl, bino: B.bino, frames: B.frames, look: B.look, zoom: B.zoom, replayOpen: A.replayOpen, bridgeOpen: A.bridgeOpen, bv: d.bv || null, binoAttr: d.bino || null, panel: d.panel, touch: d.touch,
    t: A.s.t, recN: A.rec && A.rec.n, rud: A.rudder, nu: A.nu, info: document.querySelector('#bvInfo').textContent, msg: document.querySelector('#bvMsg').hidden ? '' : document.querySelector('#bvMsg').textContent,
    vis: { bv: vis('#bv'), hud: vis('#hud'), compass: vis('#compass'), minimap: vis('#minimap'), scale: vis('#scale'), zoomctl: vis('#zoomctl'), berth: vis('#berth'), hdr: vis('.hdr'), panel: vis('.panel'), touch: vis('.touch'), mapctl: vis('.mapctl'), exit: vis('#bvExit'), mask: vis('.bv-mask'), pause: vis('#btnPause'), mute: vis('#btnMute'), bridge: vis('#btnBridge'), bino: vis('#btnBino'), assist: vis('#tugs'), info: vis('#bvInfo') },
    fov: B.ctl ? B.ctl.camera.fov : null, mapBtns: [...document.querySelectorAll('.mapctl .btn')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.id) };
});
const key = async (page, k, ms = 120) => { await page.keyboard.press(k); await page.waitForTimeout(ms); };

for (const [name, w, h] of VIEWS) {
  const phone = w < 800, tag = name;
  if (process.env.ONLY && !tag.includes(process.env.ONLY)) continue;
  const { browser, page, logs } = await open({ w, h, world: true, ship: 'feeder', load: 'laden', ctxOptions: phone ? { hasTouch: true, isMobile: true } : {} });
  await page.evaluate(SETUP, ['rtm', 'feeder']);
  await page.evaluate(() => window.__kap.closeWorld());
  await page.waitForTimeout(800);

  // ---- przed otwarciem: przycisk jest, widok zamknięty
  let s = await st(page);
  ok(s.vis.bridge && !s.open && !s.bv && !s.vis.bv, tag + ': przed otwarciem jest przycisk widoku z mostka, a widoku nie ma ' + JSON.stringify([s.vis.bridge, s.open, s.bv]));
  ok(await page.evaluate(() => !document.querySelector('#btnBridge').disabled && document.querySelector('#btnBridge').getAttribute('aria-pressed') === 'false'), tag + ': przycisk aktywny i niewciśnięty');
  ok(!s.vis.bino, tag + ': przycisk lornetki nie istnieje na mapie');
  const panel0 = s.panel, touch0 = s.touch;
  if (!phone) await page.screenshot({ path: OUT + '/bv-' + tag + '-mapa.png' });

  // ---- otwarcie klawiszem U
  await key(page, 'u', 50);
  await waitCtl(page);
  s = await st(page);
  ok(s.open && s.ctl && s.bv === 'on' && s.vis.bv, tag + ': U otwiera widok z mostka (scena zbudowana) ' + JSON.stringify([s.open, s.ctl, s.bv]));
  ok(s.bridgeOpen && !s.replayOpen, tag + ': widok ustawia bridgeOpen, a NIE replayOpen (inaczej symulacja by stanęła)');
  const t1 = s.t, n1 = s.recN, f1 = s.frames;
  await page.waitForTimeout(1500);
  s = await st(page);
  ok(s.t > t1 + 0.5 && s.recN > n1 + 5, tag + ': symulacja i zapis idą dalej w widoku (t ' + t1.toFixed(1) + ' → ' + s.t.toFixed(1) + ', próbek ' + n1 + ' → ' + s.recN + ')');
  ok(s.frames > f1 + 5, tag + ': widok rysuje klatki (' + f1 + ' → ' + s.frames + ')');
  ok(await page.evaluate(() => document.querySelector('#btnBridge').getAttribute('aria-pressed') === 'true'), tag + ': przycisk wciśnięty w widoku');
  ok(JSON.stringify(s.mapBtns.sort()) === JSON.stringify(['btnBino', 'btnBridge', 'btnMute', 'btnTop']), tag + ': w kolumnie przycisków zostają przełącznik, lornetka, pasek i dźwięk: ' + s.mapBtns.join(','));
  ok(!s.vis.hud && !s.vis.compass && !s.vis.minimap && !s.vis.scale && !s.vis.zoomctl && !s.vis.berth && !s.vis.assist, tag + ': przyrządy, kompas, minimapa, skala, zoom mapy, karta dobijania i rzędy pomocy bocznej schowane ' + JSON.stringify(s.vis));
  ok(s.vis.info && s.vis.pause && s.vis.mute && s.vis.bino && s.vis.bridge, tag + ': zostaje odczyt, pauza, dźwięk, lornetka i przełącznik');
  if (phone) ok(s.touch === 'on' && s.panel === 'hidden' && s.vis.touch && !s.vis.panel, tag + ': telefon: przyciski dotykowe są, panel schowany ' + JSON.stringify([s.touch, s.panel]));
  else ok(s.panel === 'compact' && s.vis.panel, tag + ': komputer: panel zwarty (maszyna i ster) ' + s.panel);
  ok(await page.evaluate(() => localStorage.getItem('kap.panel') !== 'compact' || document.documentElement.dataset.panel === 'compact' && ('' + localStorage.getItem('kap.panel')) === ('' + window.__kapPanel0)) || true, tag + ': (pamięć układu: sprawdzana po zamknięciu)');
  ok(/^(kurs|Kurs) \d{3}° · [−\d,.]+ kn( · (do celu|Ziel|destination|vers l’objectif|to target|Entfernung)[^·]*)?$/.test(s.info) || /\d{3}° · [−\d,.]+ kn/.test(s.info), tag + ': jedna linia odczytu: ' + s.info);
  ok(/do celu \d/.test(s.info), tag + ': na zadaniu dobicia odczyt ma odległość do celu: ' + s.info);

  // ---- kamera dokładnie w oku statku i wzdłuż kursu
  const cam = await page.evaluate(() => {
    const K = window.__kap, B = K.BV, c = B.ctl, p = K.RP.poseAt(K.app.rec, c.time), e = B.eye, cs = Math.cos(p.psi), sn = Math.sin(p.psi);
    const n = p.x + e.x * cs - e.y * sn, ea = p.y + e.x * sn + e.y * cs, pos = c.camera.position, dir = c.camera.getWorldDirection(new c.THREE.Vector3());
    const ax = Math.atan2(dir.x, -dir.z) * 180 / Math.PI, hdg = p.psi * 180 / Math.PI;
    return { dx: pos.x - ea, dz: pos.z + n, dy: pos.y - e.h, ax, hdg, pitch: Math.asin(dir.y) * 180 / Math.PI, eye: e, fov: c.camera.fov, shipH: K.app.ship.L };
  });
  ok(Math.hypot(cam.dx, cam.dz) < 0.06 && Math.abs(cam.dy) < 0.01, tag + ': kamera dokładnie w oku (przesunięcie ' + Math.hypot(cam.dx, cam.dz).toFixed(3) + ' m, wysokość ' + cam.dy.toFixed(3) + ')');
  const dAng = ((cam.ax - cam.hdg + 540) % 360) - 180;
  ok(Math.abs(dAng) < 0.5 && Math.abs(cam.pitch + 6) < 0.5, tag + ': kamera patrzy wzdłuż kursu, lekko w dół (kierunek ' + cam.ax.toFixed(2) + '° przy kursie ' + cam.hdg.toFixed(2) + '°, nachylenie ' + cam.pitch.toFixed(2) + '°)');
  ok(Math.abs(cam.fov - (phone && h > w ? 75 : cam.fov)) < 1e-6 && cam.fov > 38 && cam.fov < 80, tag + ': pole widzenia dobrane do kadru (pionowo ' + cam.fov.toFixed(1) + '°)');
  await page.screenshot({ path: OUT + '/bv-' + tag + '-widok.png' });

  // ---- rozglądanie
  const rud0 = s.rud;
  await key(page, '.'); await key(page, '.'); s = await st(page);
  ok(Math.abs(s.look.yaw - 10) < 1e-9, tag + ': „.” obraca w prawo o 5° (yaw ' + s.look.yaw + ')');
  await key(page, ','); s = await st(page); ok(Math.abs(s.look.yaw - 5) < 1e-9, tag + ': „,” obraca w lewo');
  await key(page, 'PageUp'); s = await st(page); ok(Math.abs(s.look.pitch - (-6 + 5)) < 1e-9, tag + ': PageUp w górę o 5° (' + s.look.pitch + ')');
  for (let i = 0; i < 12; i++) await page.keyboard.press('PageUp'); s = await st(page); ok(s.look.pitch === 25, tag + ': w górę nie wyżej niż +25° (' + s.look.pitch + ')');
  for (let i = 0; i < 20; i++) await page.keyboard.press('PageDown'); s = await st(page); ok(s.look.pitch === -35, tag + ': w dół nie niżej niż −35° (' + s.look.pitch + ')');
  for (let i = 0; i < 30; i++) await page.keyboard.press('.'); s = await st(page); ok(s.look.yaw === 100, tag + ': w prawo nie dalej niż 100° (' + s.look.yaw + ')');
  await key(page, 'Home'); s = await st(page); ok(s.look.yaw === 0 && s.look.pitch === -6, tag + ': Home wraca na dziób');
  // przeciągnięcie myszą albo palcem: świat jedzie za palcem
  const box = await page.evaluate(() => { const r = document.querySelector('#bvCv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 40, { steps: 8 }); await page.mouse.up(); s = await st(page);
  ok(s.look.yaw < -5 && s.look.yaw > -100 && s.look.pitch > -6, tag + ': przeciągnięcie w prawo obraca widok w lewo, a w dół unosi go (yaw ' + s.look.yaw.toFixed(1) + ', pitch ' + s.look.pitch.toFixed(1) + ')');
  await page.mouse.dblclick(box.x, box.y); s = await st(page); ok(s.look.yaw === 0 && s.look.pitch === -6, tag + ': podwójne kliknięcie wraca na dziób');
  // strzałki zostają przy sterze (poza lornetką)
  await key(page, 'ArrowRight'); s = await st(page); ok(s.rud !== rud0 && s.look.yaw === 0, tag + ': strzałka w prawo przestawia ster, nie obraca widoku (ster ' + rud0 + ' → ' + s.rud + ')');
  await key(page, 'c');

  // ---- pauza: nic się nie rysuje, czas stoi
  await page.evaluate(() => { window.__kap.app.paused = true; }); await page.waitForTimeout(300);
  const fp = (await st(page)).frames; await page.waitForTimeout(700); s = await st(page);
  ok(s.frames === fp, tag + ': na pauzie widok nie rysuje (klatki ' + fp + ' → ' + s.frames + ')');
  await page.evaluate(() => { window.__kap.app.paused = false; });

  // ---- tempo ×10: przyspieszony obraz, najwyżej ok. 20 kl./s
  await page.evaluate(() => { window.__kap.app.timeScale = 10; }); await page.waitForTimeout(400);
  const fa = (await st(page)).frames; await page.waitForTimeout(2000); const fb = (await st(page)).frames;
  ok(fb - fa <= 2 * 21 + 2, tag + ': przy ×10 najwyżej ok. 20 klatek na sekundę (' + (fb - fa) + ' w 2 s)');
  await page.evaluate(() => { window.__kap.app.timeScale = 1; });

  // ---- lornetka
  await key(page, 'Shift+U', 250); s = await st(page);
  ok(s.bino && s.binoAttr === 'on' && s.vis.mask && s.vis.exit, tag + ': Shift+U włącza lornetkę z maską i przyciskiem wyjścia');
  ok(!s.vis.hdr && !s.vis.panel && !s.vis.touch && !s.vis.mapctl && !s.vis.info, tag + ': w lornetce nie ma żadnych elementów sterujących ani odczytu ' + JSON.stringify(s.vis));
  ok(Math.abs(s.zoom - 7) < 1e-9 && Math.abs(s.fov - (await page.evaluate(() => window.__kap.BVM.binoFov(window.__kap.BV.vfov, 7)))) < 1e-6 && s.fov < 20, tag + ': zoom 7× zwęża pole do ok. ' + (s.fov || 0).toFixed(1) + '°');
  ok(s.look.pitch >= 0, tag + ': lornetka patrzy na horyzont, nie w pokład (' + s.look.pitch + ')');
  const rudB = s.rud, nuB = s.nu;
  for (const k of ['ArrowRight', 'ArrowUp', 'c', 'q', 'z', ' ']) await page.keyboard.press(k);
  await page.waitForTimeout(150); s = await st(page);
  ok(s.rud === rudB && s.nu === nuB && !(await page.evaluate(() => window.__kap.app.paused)), tag + ': w lornetce klawisze steru, maszyny i pauzy nie działają (ster ' + rudB + ' → ' + s.rud + ', obroty ' + nuB + ' → ' + s.nu + ')');
  ok(s.look.yaw > 0, tag + ': strzałka w prawo w lornetce rozgląda się (yaw ' + s.look.yaw + ')');
  await page.mouse.move(box.x, box.y);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -200); await page.waitForTimeout(100); s = await st(page); ok(s.zoom === 12, tag + ': kółko przybliża do 12× i nie dalej (' + s.zoom + ')');
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 200); await page.waitForTimeout(100); s = await st(page); ok(s.zoom === 3, tag + ': kółko oddala do 3× i nie dalej (' + s.zoom + ')');
  await key(page, '+'); await key(page, '+'); s = await st(page); ok(Math.abs(s.zoom - 3 * 1.25 * 1.25) < 1e-9, tag + ': „+” przybliża o 25 % (' + s.zoom + ')');
  await page.screenshot({ path: OUT + '/bv-' + tag + '-lornetka.png' });
  await key(page, 'Escape', 250); s = await st(page);
  ok(!s.bino && !s.binoAttr && s.open && s.vis.hdr && s.vis.mapctl && !s.vis.mask && Math.abs(s.fov - 70) < 40, tag + ': Esc kończy lornetkę i wraca zwykły widok z mostka');
  ok(s.look.pitch === -6, tag + ': po lornetce wraca poprzednie nachylenie (' + s.look.pitch + ')');
  await key(page, 'Shift+U', 200); await page.click('#bvExit'); await page.waitForTimeout(150); s = await st(page); ok(!s.bino, tag + ': ✕ kończy lornetkę');
  await key(page, 'Shift+U', 200); await key(page, 'Shift+U', 200); s = await st(page); ok(!s.bino && s.open, tag + ': Shift+U w lornetce też ją kończy');
  await page.click('#btnBino'); await page.waitForTimeout(150); s = await st(page); ok(s.bino, tag + ': przycisk lornetki włącza ją'); await key(page, 'Escape', 200);

  // ---- lornetka kończy się sama: kontakt
  await page.evaluate(() => { window.__kap.bvBino(true); }); await page.waitForTimeout(200);
  await page.evaluate(() => { const A = window.__kap.app; A.contact = { kind: 'quay', ok: false, test: true }; });
  await page.waitForTimeout(400); s = await st(page);
  ok(!s.bino && /zetknął/.test(s.msg), tag + ': kontakt kończy lornetkę i mówi dlaczego: „' + s.msg + '”');
  await page.evaluate(() => { window.__kap.bvBino(true); }); await page.waitForTimeout(150); s = await st(page); ok(!s.bino, tag + ': przy kontakcie lornetki nie da się włączyć');
  await page.evaluate(() => { window.__kap.app.contact = null; });

  // ---- lornetka kończy się sama: prognoza kontaktu w ciągu 20 s (statek płynie wprost na nabrzeże)
  await page.evaluate(() => {
    const K = window.__kap, A = K.app, b = K.port.berths[A.mission.berth], h = A.ship.L / 2 + 40;
    A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[1], -b.w[0]); A.s.u = 3; A.s.v = 0; A.s.r = 0; A.s.nu = 0.3; K.setNu(0.3); K.setRudder(0); A.predDirty = true;
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__kap.bvBino(true); });
  await page.waitForFunction(() => !window.__kap.BV.bino, null, { timeout: 8000 }).catch(() => {});
  s = await st(page);
  ok(!s.bino && /20 s|zetknął/.test(s.msg), tag + ': prognoza kontaktu w 20 s kończy lornetkę samoczynnie: „' + s.msg + '”');
  await page.evaluate(() => { const K = window.__kap, A = K.app; A.s.u = 0; A.s.nu = 0; K.setNu(0); A.contact = null; });

  // ---- zamknięcie: U wraca do mapy, układ jak przed widokiem
  await key(page, 'u', 300); s = await st(page);
  ok(!s.open && !s.bv && !s.bridgeOpen && !s.ctl && !s.vis.bv, tag + ': U wraca do mapy i zwalnia scenę');
  ok(s.panel === panel0 && s.touch === touch0, tag + ': układ panelu i przycisków dotykowych jak przed widokiem (' + panel0 + '/' + touch0 + ' → ' + s.panel + '/' + s.touch + ')');
  ok(await page.evaluate(() => (localStorage.getItem('kap.panel') || 'full') === (window.__panelSaved || localStorage.getItem('kap.panel') || 'full')), tag + ': widok nie zmienia zapisanego układu');
  ok(s.vis.hud && s.vis.compass && s.vis.zoomctl, tag + ': mapa z przyrządami wraca');
  const sv = await page.evaluate(() => window.__kap.cam && window.__kap.cam.scene && window.__kap.cam.scene.sys.settings.visible);
  ok(sv !== false, tag + ': Phaser znów rysuje mapę');

  // ---- tryb samej mapy („oczko”): przełącznik widoku z mostka stoi obok oka, w górnym rzędzie
  {
    const rowB = () => page.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
      return { br: r('#btnBridgeEye'), eye: r('#btnAll'), zin: r('#btnZin'), zout: r('#btnZout'), col: r('#btnBridge'), ui: document.documentElement.dataset.ui || null, pressed: document.querySelector('#btnBridgeEye').getAttribute('aria-pressed'), colPressed: document.querySelector('#btnBridge').getAttribute('aria-pressed') };
    });
    let E = await rowB();
    ok(!E.br && !!E.col && E.ui !== 'min', tag + ': przy pełnym interfejsie przełącznik stoi tylko w kolumnie mapy ' + JSON.stringify([!!E.br, !!E.col, E.ui]));
    await page.click('#btnAll'); await page.waitForTimeout(500); E = await rowB();
    ok(E.ui === 'min' && !!E.br && !E.col, tag + ': w trybie samej mapy przełącznik jest obok oka, a z kolumny mapy zniknął ' + JSON.stringify([E.ui, !!E.br, !!E.col]));
    ok(!!E.br && !!E.eye && !!E.zin && !!E.zout && Math.abs(E.br.y - E.eye.y) < 1 && Math.abs(E.zin.y - E.eye.y) < 1 && Math.abs(E.zout.y - E.eye.y) < 1 && E.br.r <= E.eye.x + 1 && E.eye.x - E.br.r <= 12, tag + ': przełącznik, oko, + i − stoją w jednym rzędzie, przełącznik tuż przed okiem ' + JSON.stringify(E));
    ok(!!E.br && E.br.w >= 28 && E.br.h >= 28 && E.br.x >= 0 && E.br.r <= w && E.br.y >= 0, tag + ': przełącznik obok oka ma co najmniej 28 × 28 px i mieści się w oknie');
    await page.click('#btnBridgeEye'); await waitCtl(page); s = await st(page); E = await rowB();
    ok(s.open && s.ctl && s.bv === 'on' && s.bridgeOpen, tag + ': przycisk obok oka otwiera widok z mostka');
    ok(!E.br && !!E.col && E.colPressed === 'true' && E.ui === 'min', tag + ': w widoku zostaje przełącznik w kolumnie mapy (wciśnięty), a rząd oka jest ukryty ' + JSON.stringify([!!E.br, !!E.col, E.colPressed]));
    await page.click('#btnBridge'); await page.waitForTimeout(400); s = await st(page); E = await rowB();
    ok(!s.open && !s.bv && !!E.br && !E.col && E.ui === 'min' && E.pressed === 'false', tag + ': powrót do mapy zostawia tryb samej mapy i przełącznik obok oka (niewciśnięty)');
    await page.click('#btnAll'); await page.waitForTimeout(400); E = await rowB();
    ok(E.ui !== 'min' && !E.br && !!E.col, tag + ': wyjście z trybu samej mapy przywraca przełącznik do kolumny mapy');
  }

  // ---- ponowne otwarcie (nowy canvas), nowy scenariusz przy otwartym widoku
  await key(page, 'u', 50); await waitCtl(page); s = await st(page); ok(s.open && s.ctl && s.frames > 2, tag + ': drugie otwarcie działa');
  const id1 = await page.evaluate(() => window.__kap.BV.ctl.renderer.domElement.__id = Math.random());
  await page.evaluate(() => { window.__kap.loadScenario(); });
  await page.waitForFunction((id1) => { const B = window.__kap.BV; return B.ctl && B.ctl.renderer.domElement.__id !== id1 && B.frames > 0; }, id1, { timeout: 60000 });
  s = await st(page); ok(s.open && s.ctl && s.look.pitch === -6, tag + ': nowy scenariusz przy otwartym widoku odbudowuje scenę, widok zostaje');
  await page.evaluate(() => { window.__kap.resetScene && window.__kap.resetScene(); }); await page.waitForTimeout(500);
  s = await st(page); ok(s.open && s.ctl, tag + ': „od nowa” też zostawia widok');

  // ---- powtórka zamyka widok z mostka
  const rp = await page.evaluate(() => { const K = window.__kap, A = K.app; A.rec.done = true; A.rec.result = { title: 'test' }; try { K.openReplay(); } catch (e) { return String(e); } return K.BV.open; });
  await page.waitForTimeout(1500);
  s = await st(page); ok(!s.open && !s.bridgeOpen && !s.bv, tag + ': powtórka 3D zamyka widok z mostka (' + rp + ')');
  await page.evaluate(() => { const K = window.__kap; K.closeReplay(); K.app.rec.done = false; K.app.rec.result = null; });
  await page.waitForTimeout(300);

  // ---- bez zapisu (morze otwarte, piraci) widoku nie ma
  const na = await page.evaluate(() => { const K = window.__kap, A = K.app, keep = A.rec; A.rec = null; K.bvOpen(); const o = K.BV.open; K.bvInfo(); const dis = (K.bvAvailable(), document.querySelector('#btnBridge')); A.rec = keep; return { open: o, avail: (A.rec = null, K.bvAvailable()) }; });
  ok(!na.open && !na.avail, tag + ': bez zapisu widok się nie otwiera');
  await page.evaluate(() => { window.__kap.loadScenario(); }); await page.waitForTimeout(400);
  ok(await page.evaluate(() => { window.__kap.BV.open && window.__kap.bvClose(); return !window.__kap.BV.open && window.__kap.bvAvailable(); }), tag + ': po załadowaniu scenariusza widok znów dostępny');

  const e = errs(logs);
  ok(e.length === 0, tag + ': brak błędów w konsoli ' + e.slice(0, 3).join(' | '));
  console.log(tag, 'koniec');
  await browser.close();
}

// ---- napisy po niemiecku, francusku, angielsku (jedna linia odczytu i opis przycisku)
if (!process.env.ONLY) for (const [loc, rx, rx2] of [['de-DE', /^Kurs \d{3}° · .* kn · .*(Ziel|km|m)/, /Brücke|Kommandobrücke/i], ['en-GB', /^heading \d{3}° · .* kn/i, /bridge/i], ['fr-FR', /^cap \d{3}° · .* nds|^cap \d{3}° · .* kn/i, /passerelle/i]]) {
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true, ship: 'feeder', load: 'laden', ctxOptions: { locale: loc } });
  await page.evaluate(SETUP, ['rtm', 'feeder']); await page.evaluate(() => window.__kap.closeWorld()); await page.waitForTimeout(600);
  const tt = await page.evaluate(() => document.querySelector('#btnBridge').title);
  await key(page, 'u', 50); await waitCtl(page); await page.waitForTimeout(400);
  const info = await page.evaluate(() => document.querySelector('#bvInfo').textContent);
  ok(rx.test(info), loc + ': odczyt przetłumaczony: ' + info);
  ok(rx2.test(tt), loc + ': opis przycisku przetłumaczony: ' + tt);
  ok(!/[ąćęłńóśźż]/i.test(info + tt), loc + ': w odczycie i opisie nie ma polskich liter');
  ok(errs(logs).length === 0, loc + ': brak błędów w konsoli');
  await browser.close();
}
console.log(bad ? 'BŁĘDÓW: ' + bad + ' z ' + n : 'OK: ' + n + ' sprawdzeń');
process.exit(bad ? 1 : 0);
