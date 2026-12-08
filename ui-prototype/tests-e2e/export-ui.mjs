// Eksport powtórki do filmu (2026-12-08): node export-ui.mjs (z katalogiem roboczym ui-prototype, po `node wrap.mjs ../mostek.html wrapped.html`).
// Wymaga: `npm i phaser@4.2.1 three@0.187.0` w tests-e2e, ffmpeg/ffprobe i python3 w systemie (odczyt ZIP-a i WebM niezależnymi narzędziami). Zrzuty do katalogu z `OUT=…`.
// Sprawdza: przycisk i okno (otwarcie, Esc, klawisz E, blokada kamery pod oknem), podgląd trzech klatek, plan (przesunięcie, spowolnienie), pobranie ZIP-a, jego zawartość
// (CRC, WebM VP9 ze zgodną liczbą klatek i wymiarami, głębia w szarościach, pierwsza klatka PNG, scene.json, prompt, README), kamerę (za statkiem, nieruchoma, obrót),
// klatki PNG, awaryjny tryb bez WebCodecs, przerwanie, przywrócenie podglądu po eksporcie i układ na telefonie (360×654, 704×285, jasny i ciemny motyw).
import { open } from './shot.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } };
const NOISE = /GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i;
const errs = (logs) => logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !NOISE.test(l));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kap-exp-ui-'));

const SETUP = ([PORT, SHIP, LD]) => {
  const K = window.__kap, A = K.app;
  K.Career.cheat = true; K.NPC.density = 0;
  A.shipKey = SHIP; A.loading = LD; document.querySelector('#selShip').value = SHIP; document.querySelector('#selLoad').value = LD;
  const P = K.PORTS.find((p) => p.id === PORT), si = P.scen.findIndex((s) => s.id === 'entry');
  K.startPort(PORT, si); A.shipKey = SHIP; A.loading = LD; K.loadScenario();
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + 45;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
  A.s.psi = Math.atan2(-b.w[0], b.w[1]); A.s.u = 0; A.s.v = -0.2; A.s.r = 0; A.s.nu = 0.2; K.setTel(5);
  K.setTug('bow', -0.25); K.setTug('stern', -0.25);
  A.paused = false; A.timeScale = 1; A.windSpd = 0;
};
const DOCK = () => {
  const K = window.__kap, A = K.app;
  for (let i = 0; i < 9000 && !A.contact && !A.missionDone; i++) { if (A.s.t > 12 && A.s.t < 12.2) { K.setTug('bow', 0); K.setTug('stern', 0); } A.windSpd = 0; if (A.s.t < 400) { A.s.v = -0.17; A.s.u = Math.min(A.s.u, 0); A.s.r = 0; } K.advance(0.1); }
  return { contact: A.contact && (A.contact.kind + ' ok=' + A.contact.ok), n: A.rec.n, done: A.rec.done, ready: K.rpReady() };
};
const has = (c) => spawnSync(c, ['-version'], { stdio: 'ignore' }).status === 0;
ok(has('ffprobe') && has('ffmpeg'), 'w systemie są ffmpeg i ffprobe');
const probe = (f) => { const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', f]).toString()); return j.streams[0]; };
const gray = (f, w, h) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 }); return { b, fr: b.length / (w * h) }; };
const rgb = (f) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
const unzipTo = (zip, dir) => { fs.mkdirSync(dir, { recursive: true }); execFileSync('unzip', ['-q', zip, '-d', dir]); return path.join(dir, fs.readdirSync(dir)[0]); };
const pyzip = (zip) => JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad":z.testzip(),"names":z.namelist()}))', zip]).toString());

const openReplayAt = async (page, t) => {
  await page.waitForSelector('#bnReplay', { state: 'visible', timeout: 5000 });
  await page.click('#bnReplay');
  await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 40000 });
  await page.waitForTimeout(400);
  await page.evaluate((t) => { const L = window.__kap.RPL; L.playing = false; L.t = t; L.dirty = true; }, t);
  await page.waitForTimeout(250);
};
const SMALL = { w: 256, h: 144, fps: 16, frames: 17 };       // mały klip, żeby test trwał krótko (SwiftShader)
const setCustom = async (page, f) => {
  await page.selectOption('#rpExPreset', 'wlasny');
  for (const [id, v] of [['#rpExW', f.w], ['#rpExH', f.h], ['#rpExFps', f.fps], ['#rpExFr', f.frames]]) { await page.fill(id, String(v)); await page.press(id, 'Tab'); }
};

// ============ komputer: pełny przebieg ============
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, world: true, ship: 'feeder', load: 'laden', ctxOptions: { acceptDownloads: true } });
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);
  const d = await page.evaluate(DOCK);
  ok(/ok=true/.test(d.contact || '') && d.done && d.ready, 'udane dobicie daje powtórkę ' + JSON.stringify(d));
  await openReplayAt(page, 150);

  // ---- przycisk i okno
  const btn = await page.evaluate(() => { const b = document.getElementById('rpExp'), r = b.getBoundingClientRect(); return { vis: b.offsetParent !== null, w: r.width, h: r.height, label: b.getAttribute('aria-label'), dlgHidden: document.getElementById('rpEx').hidden }; });
  ok(btn.vis && btn.w >= 28 && btn.h >= 28 && /Eksport/.test(btn.label) && btn.dlgHidden, 'przycisk eksportu w pasku powtórki, okno zamknięte ' + JSON.stringify(btn));
  const sz0 = await page.evaluate(() => { const r = window.__kap.RPL.ctl.renderer, v = r.getSize(new r.constructor.prototype.constructor.length === 0 ? Object : Object); return 0; }).catch(() => 0);
  const size = () => page.evaluate(() => { const c = window.__kap.RPL.ctl, cv = c.renderer.domElement; return { cw: cv.width, ch: cv.height, aspect: c.camera.aspect, pr: c.renderer.getPixelRatio() }; });
  const s0 = await size();
  await page.click('#rpExp');
  await page.waitForTimeout(900);
  const o = await page.evaluate(() => { const X = window.__kap.RPX, L = window.__kap.RPL, e = document.getElementById('rpEx'), r = e.getBoundingClientRect(), im = [0, 1, 2].map((i) => document.getElementById('rpExT' + i)); return { open: X.open, vis: !e.hidden, focus: document.activeElement === e, paused: !L.playing, thumbs: im.map((x) => [x.naturalWidth, x.naturalHeight, x.src.length]), box: [r.left, r.top, r.right, r.bottom], sum: document.getElementById('rpExSum').innerText, start: X.start, t: L.t, fit: X.fit }; });
  ok(o.open && o.vis && o.focus && o.paused, 'okno otwarte, ma fokus, powtórka wstrzymana ' + JSON.stringify([o.open, o.vis, o.focus, o.paused]));
  ok(o.thumbs.every(([w, h, l]) => w === 240 && h === 138 && l > 1500), 'trzy podglądy klatek 240×138 (format klipu 832×480) z obrazem ' + JSON.stringify(o.thumbs));
  ok(o.box[0] >= 0 && o.box[1] >= 0 && o.box[2] <= 1440 && o.box[3] <= 900, 'okno mieści się w ekranie ' + o.box.map(Math.round));
  ok(/832×480/.test(o.sum) && /16 kl\.\/s/.test(o.sum) && /81 klatek/.test(o.sum) && /×5/.test(o.sum) && /02:30/.test(o.sum), 'podsumowanie: format, tempo i początek ' + o.sum.replace(/\n/g, ' '));
  ok(o.fit === 'mid', 'domyślny kadr: średni');
  const s1 = await size();
  ok(s1.cw === s0.cw && s1.ch === s0.ch && Math.abs(s1.aspect - s0.aspect) < 1e-6 && s1.pr === s0.pr, 'po podglądzie klatek renderer wraca do rozmiaru ekranu ' + JSON.stringify([s0, s1]));
  await page.screenshot({ path: OUT + '/exp-komputer-okno.png' });
  // kamera pod oknem jest zablokowana (okno jest modalne), a klawisze należą do okna
  const cam0 = await page.evaluate(() => ({ ...window.__kap.RPL.ctl.cam }));
  await page.mouse.move(150, 600); await page.mouse.down(); await page.mouse.move(260, 560, { steps: 4 }); await page.mouse.up();
  await page.keyboard.press('ArrowLeft');
  const cam1 = await page.evaluate(() => ({ ...window.__kap.RPL.ctl.cam }));
  ok(cam1.yaw === cam0.yaw && cam1.pitch === cam0.pitch, 'otwarte okno: przeciąganie i strzałki nie obracają kamery');
  await page.keyboard.press('Escape');
  const c1 = await page.evaluate(() => ({ ex: document.getElementById('rpEx').hidden, rp: window.__kap.RPL.open, rpHidden: document.getElementById('rp').hidden }));
  ok(c1.ex && c1.rp && !c1.rpHidden, 'Esc zamyka okno eksportu, ale nie powtórkę ' + JSON.stringify(c1));
  await page.keyboard.press('e');
  ok(await page.evaluate(() => window.__kap.RPX.open), 'klawisz E otwiera okno eksportu');

  // ---- plan: początek przesunięty, tempo zmniejszone
  await page.evaluate(() => { const L = window.__kap.RPL, X = window.__kap.RPX; X.start = window.__kap.RP.recEnd(L.rec) - 2; X.speed = 10; });
  await page.click('#rpExSpeed button[data-k="10"]');
  const sh = await page.evaluate(() => document.getElementById('rpExSum').innerText);
  ok(/przesun/i.test(sh), 'początek za blisko końca: komunikat o przesunięciu ' + sh.replace(/\n/g, ' '));
  await page.evaluate(() => { const X = window.__kap.RPX; X.preset = 'wlasny'; X.custom = { w: 256, h: 144, fps: 8, frames: 241 }; X.speed = 30; X.start = 0; window.__kap.RPX.codec = null; });
  await page.selectOption('#rpExPreset', 'wan480');                   // powrót do formatu Wan (zdarzenie odświeża podsumowanie)
  await page.evaluate(() => { const X = window.__kap.RPX; X.preset = 'wan480'; X.speed = 30; });
  await page.click('#rpExSpeed button[data-k="30"]');
  const slow = await page.evaluate(() => { const p = window.__kap.rpExPlan(); return { s: p.speed, sl: p.slowed, sh: p.shifted, text: document.getElementById('rpExSum').innerText }; });
  ok(!slow.sl || /zmniejszy/.test(slow.text), 'komunikat o spowolnieniu zgodny z planem ' + JSON.stringify(slow));
  // własny format: wymiary dopasowane do wielokrotności 16, klatki do 4n+1
  await page.evaluate(() => { window.__kap.RPX.start = 150; });
  await page.selectOption('#rpExPreset', 'wlasny');
  await page.fill('#rpExW', '850'); await page.press('#rpExW', 'Tab');
  await page.fill('#rpExFr', '100'); await page.press('#rpExFr', 'Tab');
  const cu = await page.evaluate(() => ({ w: document.getElementById('rpExW').value, fr: document.getElementById('rpExFr').value, vis: !document.getElementById('rpExCust').hidden }));
  ok(cu.vis && cu.w === '848' && cu.fr === '101', 'własny format: 850 → 848 i 100 → 101 klatek ' + JSON.stringify(cu));

  // ---- eksport: mały klip, pobranie ZIP-a
  await setCustom(page, SMALL);
  await page.evaluate(() => { window.__kap.RPX.speed = 10; window.__kap.RPX.start = 150; });
  await page.click('#rpExSpeed button[data-k="10"]');
  const pre = await page.evaluate(() => ({ t: window.__kap.RPL.t }));
  const run = page.waitForFunction(() => window.__kap.RPX.busy, null, { timeout: 5000 });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), page.click('#rpExGo')]);
  await run.catch(() => {});
  const zip = path.join(tmp, 'a.zip'); await dl.saveAs(zip);
  ok(/^kapitanat-film-rotterdam-feeder-\d\dm\d\ds-\d\dm\d\ds\.zip$/.test(dl.suggestedFilename()), 'nazwa pliku ZIP: ' + dl.suggestedFilename());
  await page.waitForFunction(() => !window.__kap.RPX.busy, null, { timeout: 5000 });
  const post = await page.evaluate(() => { const X = window.__kap.RPX, L = window.__kap.RPL, c = L.ctl, cv = c.renderer.domElement; return { busy: X.busy, cls: document.getElementById('rp').classList.contains('rp-busy'), stat: document.getElementById('rpExStat').innerText, go: !document.getElementById('rpExGo').hidden, stop: document.getElementById('rpExStop').hidden, prog: document.getElementById('rpExProg').hidden, cw: cv.width, ch: cv.height, pr: c.renderer.getPixelRatio(), t: L.t, start: X.start, marks: c.dbgMarks(), dis: [...document.querySelectorAll('#rpEx input, #rpEx select, #rpEx button')].filter((e) => e.disabled).length }; });
  ok(!post.busy && !post.cls && post.go && post.stop && post.prog && post.dis === 0, 'po eksporcie okno wraca do stanu wyjściowego ' + JSON.stringify(post));
  ok(/Gotowe/.test(post.stat) && /\.zip/.test(post.stat), 'komunikat o gotowej paczce: ' + post.stat);
  ok(post.cw === s0.cw && post.ch === s0.ch && post.pr === s0.pr, 'po eksporcie renderer wrócił do rozmiaru ekranu ' + JSON.stringify([post.cw, post.ch, post.pr]));
  ok(post.marks.every(Boolean), 'znaczniki celu widoczne po eksporcie ' + JSON.stringify(post.marks));
  ok(Math.abs(post.t - (150 + 16 * 10 / 16)) < 0.5 && post.start === post.t, 'powtórka przesunięta na koniec wyeksportowanego fragmentu (' + post.t.toFixed(1) + ' s)');
  await page.screenshot({ path: OUT + '/exp-komputer-po.png' });

  // ---- zawartość ZIP-a
  const pz = pyzip(zip);
  ok(pz.bad === null, 'ZIP: CRC wszystkich plików się zgadza');
  const names = pz.names.map((x) => x.split('/').slice(1).join('/')).sort();
  ok(JSON.stringify(names) === JSON.stringify(['README.txt', 'depth.webm', 'first_frame.png', 'prompt.txt', 'rgb.webm', 'scene.json']), 'ZIP: oczekiwane pliki ' + names.join(', '));
  const dir = unzipTo(zip, path.join(tmp, 'a'));
  for (const f of ['rgb.webm', 'depth.webm']) {
    const s = probe(path.join(dir, f));
    ok(/^vp(8|9)$/.test(s.codec_name) && s.width === 256 && s.height === 144 && +s.nb_read_frames === 17 && (s.avg_frame_rate === '16/1'), f + ': ' + s.codec_name + ' ' + s.width + '×' + s.height + ', ' + s.nb_read_frames + ' klatek, ' + s.avg_frame_rate);
  }
  const png = probe(path.join(dir, 'first_frame.png'));
  ok(png.width === 256 && png.height === 144, 'first_frame.png ma wymiary klipu');
  const g = gray(path.join(dir, 'depth.webm'), 256, 144), W = 256, H = 144;
  ok(g.fr === 17, 'głębia: 17 klatek po zdekodowaniu (' + g.fr + ')');
  const rgbB = rgb(path.join(dir, 'depth.webm')); let colorful = 0; for (let i = 0; i < 256 * 144; i++) if (Math.max(Math.abs(rgbB[i * 3] - rgbB[i * 3 + 1]), Math.abs(rgbB[i * 3 + 1] - rgbB[i * 3 + 2])) > 12) colorful++;
  ok(colorful < 256 * 144 * 0.01, 'głębia jest w szarościach (' + colorful + ' pikseli z barwą)');
  const fr0 = g.b.subarray(0, W * H), avg = (a, y0, y1) => { let s = 0, c = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { s += a[y * W + x]; c++; } return s / c; };
  ok(avg(fr0, H - 12, H) > avg(fr0, 0, 12) + 60, 'głębia: dół kadru (blisko) jaśniejszy niż góra (daleko): ' + avg(fr0, H - 12, H).toFixed(0) + ' vs ' + avg(fr0, 0, 12).toFixed(0));
  const levels = new Set(fr0); ok(levels.size > 40, 'głębia ma płynne przejścia (' + levels.size + ' poziomów szarości)');
  const cr = rgb(path.join(dir, 'rgb.webm')), seen = new Set(); for (let i = 0; i < 256 * 144; i += 7) seen.add((cr[i * 3] >> 4) + ',' + (cr[i * 3 + 1] >> 4) + ',' + (cr[i * 3 + 2] >> 4));
  ok(seen.size > 6, 'klip kolorowy ma różne barwy (' + seen.size + ')');
  const sc = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  ok(sc.format === 'kapitanat-film-package' && sc.clip.frames === 17 && sc.clip.width === 256 && sc.clip.fps === 16, 'scene.json: klip');
  ok(sc.camera.frames.length === 17 && sc.ship_track.length === 17 && sc.camera.mode === 'follow', 'scene.json: kamera i tor statku w każdej klatce');
  ok(sc.depth.near_m > 0 && sc.depth.far_m > sc.depth.near_m, 'scene.json: zakres głębi ' + sc.depth.near_m + '–' + sc.depth.far_m + ' m');
  ok(Math.abs(sc.clip.sim_start_s - 150) < 1e-6 && Math.abs(sc.clip.sim_speed - 10) < 1e-9 && Math.abs(sc.ship_track[16].t - (150 + 10)) < 0.01, 'scene.json: odwzorowanie czasu klatek (' + sc.ship_track[16].t + ')');
  ok(sc.scene.port.id === 'rtm' && sc.scene.ship.key === 'feeder' && sc.scene.wind.speed_ms === (await page.evaluate(() => window.__kap.RPL.rec.meta.wind[1])) && sc.scene.mission === 'berth', 'scene.json: statek, port, wiatr, misja ' + JSON.stringify([sc.scene.port, sc.scene.ship.key, sc.scene.wind, sc.scene.mission]));
  ok(/Rotterdam/.test(sc.prompt.positive) && /feeder container ship/.test(sc.prompt.positive) && /grid lines/.test(sc.prompt.negative), 'scene.json: prompt');
  const pt = fs.readFileSync(path.join(dir, 'prompt.txt'), 'utf8'), rd = fs.readFileSync(path.join(dir, 'README.txt'), 'utf8');
  ok(/PROMPT/.test(pt) && /NEGATIVE PROMPT/.test(pt) && /256x144, 16 fps, 17 frames/.test(pt), 'prompt.txt: prompt, negatywny, ustawienia');
  ok(/depth\.webm/.test(rd) && /ComfyUI/.test(rd) && /Zażółć|Kapitanat/.test(rd), 'README.txt po polsku, z instrukcją');
  const cp = sc.camera.frames.map((q) => Math.hypot(q.pos[0] - q.target[0], q.pos[1] - q.target[1], q.pos[2] - q.target[2]));
  ok(Math.max(...cp) - Math.min(...cp) < 0.05 && cp[0] > 100 && cp[0] < 400, 'kamera za statkiem: stała odległość (' + cp[0].toFixed(0) + ' m) dla kadru „średni” statku 150 m');
  fs.copyFileSync(path.join(dir, 'first_frame.png'), OUT + '/exp-first-frame.png');

  // ---- tryby kamery, klatki PNG, tryb bez WebCodecs: bezpośrednio przez buildPackage (bez pobierania)
  const build = (o) => page.evaluate(async (o) => {
    const K = window.__kap, X = K.RPX, fmt = { w: 192, h: 108, fps: 16, frames: 9 }, plan = K.EX.planClip([K.RP.recStart(K.RPL.rec), K.RP.recEnd(K.RPL.rec)], o.start || 100, o.speed || 10, fmt);
    const r = await K.EX.buildPackage({ ctl: K.RPL.ctl, R: K.RP, rec: K.RPL.rec, fmt, plan, camMode: o.cam || 'follow', fit: o.fit === undefined ? 0.45 : o.fit, orbitDeg: 60, depth: o.depth !== false, png: !!o.png, f: K.rpExFacts(), look: o.look || 'maket', dark: false });
    return { name: r.name, files: r.files, scene: r.scene, codec: r.codec, size: r.zip.length };
  }, o);
  const st = await build({ cam: 'static' });
  const pos = st.scene.camera.frames.map((q) => q.pos.join(','));
  ok(new Set(pos).size === 1, 'kamera nieruchoma: to samo położenie we wszystkich klatkach');
  const tg = st.scene.camera.frames.map((q) => q.target.join(','));
  ok(new Set(tg).size > 1, 'kamera nieruchoma obraca się za statkiem (cel się zmienia)');
  const orb = await build({ cam: 'orbit' });
  const yawOf = (q) => Math.atan2(q.pos[1] - q.target[1], q.pos[0] - q.target[0]) * 180 / Math.PI;
  const dy = orb.scene.camera.frames.map(yawOf); let span = dy[dy.length - 1] - dy[0]; while (span > 180) span -= 360; while (span < -180) span += 360;
  ok(Math.abs(Math.abs(span) - 60) < 1.5, 'obrót: kamera obraca się o 60° w ciągu klipu (' + span.toFixed(1) + '°)');
  const wide = await build({ fit: 0.25 }), tight = await build({ fit: 0.7 }), asis = await build({ fit: null });
  const dist0 = (r) => { const q = r.scene.camera.frames[0]; return Math.hypot(q.pos[0] - q.target[0], q.pos[1] - q.target[1], q.pos[2] - q.target[2]); };
  ok(dist0(wide) > dist0(tight) * 2 && dist0(wide) > 300 && dist0(tight) < 150, 'kadr: szeroki daleko (' + dist0(wide).toFixed(0) + ' m), ciasny blisko (' + dist0(tight).toFixed(0) + ' m)');
  ok(Math.abs(dist0(asis) - (3.2 * 150 + 25)) < 1, 'kadr „jak teraz”: odległość z podglądu (' + dist0(asis).toFixed(0) + ' m)');
  const pg = await build({ png: true, depth: true });
  ok(pg.files.filter((f) => /frames_rgb\/\d{4}\.png$/.test(f)).length === 9 && pg.files.filter((f) => /frames_depth\/\d{4}\.png$/.test(f)).length === 9, 'klatki PNG: 9 kolorowych i 9 głębi');
  const nod = await build({ depth: false });
  ok(!nod.files.some((f) => /depth/.test(f)) && nod.scene.depth === null && nod.scene.files.depth === null, 'bez głębi: brak depth.webm i wpisu w scene.json');
  const nc = await page.evaluate(async () => {
    const K = window.__kap, save = window.VideoEncoder; window.VideoEncoder = undefined;
    try {
      const fmt = { w: 128, h: 80, fps: 16, frames: 5 }, plan = K.EX.planClip([K.RP.recStart(K.RPL.rec), K.RP.recEnd(K.RPL.rec)], 100, 10, fmt);
      const r = await K.EX.buildPackage({ ctl: K.RPL.ctl, R: K.RP, rec: K.RPL.rec, fmt, plan, camMode: 'follow', fit: 0.45, depth: true, png: false, f: K.rpExFacts(), look: 'maket', dark: false });
      return { files: r.files, codec: r.codec, readme: new TextDecoder().decode(K.EX.cat([new Uint8Array(0)])) };
    } finally { window.VideoEncoder = save; }
  });
  ok(nc.codec === null && !nc.files.some((f) => /\.webm$/.test(f)) && nc.files.filter((f) => /frames_rgb\/.*\.png$/.test(f)).length === 5, 'bez WebCodecs: zamiast WebM są klatki PNG ' + nc.files.length + ' plików');
  // wygląd „Realistyczny” też się eksportuje (słońce, cienie, mgła)
  const rl = await build({ look: 'real' });
  ok(rl.files.some((f) => /rgb\.webm$/.test(f)) && rl.scene.clip.look === 'real', 'eksport w wyglądzie „Realistyczny”');
  // pora dnia „noc” rysuje ciemną scenę tylko na czas eksportu: jasność dzień > noc, a po eksporcie wraca paleta motywu gry
  const lum = await page.evaluate(async () => {
    const K = window.__kap, c = K.RPL.ctl, fmt = { w: 192, h: 108, fps: 16, frames: 9 }, plan = K.EX.planClip([K.RP.recStart(K.RPL.rec), K.RP.recEnd(K.RPL.rec)], 100, 10, fmt), times = K.EX.frameTimes(plan);
    const L = async (u) => { const im = new Image(); im.src = u; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return s / (d.length / 4); };
    const o = { w: 120, h: 68, times, mode: 'follow', orbitRad: 0, fit: 0.45, picks: [0.5] };
    const day = await L(c.exportPreview({ ...o, dark: false, css: K.rpCssFor(false) })[0]), night = await L(c.exportPreview({ ...o, dark: true, css: K.rpCssFor(true) })[0]), after = await L(c.exportPreview({ ...o })[0]);
    const r = await K.EX.buildPackage({ ctl: c, R: K.RP, rec: K.RPL.rec, fmt, plan, camMode: 'follow', fit: 0.45, depth: false, png: false, f: { ...K.rpExFacts(), tod: 'night' }, look: 'maket', css: K.rpCssFor(true) });
    return { day, night, after, dark: r.scene.clip.dark_theme, night_prompt: /night/.test(r.scene.prompt.positive) };
  });
  ok(lum.night < lum.day * 0.5 && Math.abs(lum.after - lum.day) < 2 && lum.dark && lum.night_prompt, 'noc: ciemniejsza scena (' + lum.day.toFixed(0) + ' → ' + lum.night.toFixed(0) + '), potem paleta wraca (' + lum.after.toFixed(0) + '), prompt o nocy ' + JSON.stringify(lum));
  const s2 = await size(); ok(s2.cw === s0.cw && s2.ch === s0.ch && s2.pr === s0.pr, 'po wszystkich eksportach renderer ma rozmiar ekranu');

  // ---- przerwanie w trakcie
  await page.evaluate(() => { window.__kap.RPX.speed = 10; window.__kap.RPX.start = 100; });
  await setCustom(page, { w: 256, h: 144, fps: 16, frames: 81 });
  let got = false; page.once('download', () => { got = true; });
  await page.click('#rpExGo');
  await page.waitForFunction(() => window.__kap.RPX.busy && document.getElementById('rpExProg').value >= 3, null, { timeout: 60000 });
  const busyUi = await page.evaluate(() => ({ cls: document.getElementById('rp').classList.contains('rp-busy'), stop: !document.getElementById('rpExStop').hidden, go: document.getElementById('rpExGo').hidden, dis: document.getElementById('rpExPreset').disabled, stat: document.getElementById('rpExStat').innerText }));
  ok(busyUi.cls && busyUi.stop && busyUi.go && busyUi.dis && /Klatka \d+ z 81/.test(busyUi.stat), 'w trakcie: pole postępu, przycisk „Przerwij”, pola wyłączone ' + JSON.stringify(busyUi));
  await page.screenshot({ path: OUT + '/exp-komputer-w-trakcie.png' });
  await page.click('#rpExStop');
  await page.waitForFunction(() => !window.__kap.RPX.busy, null, { timeout: 30000 });
  await page.waitForTimeout(400);
  const ab = await page.evaluate(() => { const c = window.__kap.RPL.ctl, cv = c.renderer.domElement; return { stat: document.getElementById('rpExStat').innerText, cw: cv.width, ch: cv.height, cls: document.getElementById('rp').classList.contains('rp-busy'), marks: c.dbgMarks() }; });
  ok(!got && /Przerwano/.test(ab.stat) && !ab.cls && ab.cw === s0.cw && ab.ch === s0.ch && ab.marks.every(Boolean), 'przerwanie: bez pobrania, podgląd przywrócony ' + JSON.stringify(ab));
  // zamknięcie powtórki w trakcie eksportu: przerywa i zamyka po zakończeniu
  await page.click('#rpExGo');
  await page.waitForFunction(() => window.__kap.RPX.busy && document.getElementById('rpExProg').value >= 2, null, { timeout: 60000 });
  await page.evaluate(() => window.__kap.closeReplay());
  await page.waitForFunction(() => !window.__kap.RPL.open && !window.__kap.RPX.busy, null, { timeout: 30000 });
  ok(await page.evaluate(() => document.getElementById('rp').hidden && document.getElementById('rpEx').hidden && !window.__kap.RPX.open), 'zamknięcie powtórki w trakcie eksportu: przerwane i zamknięte po jego końcu');
  // ponowne otwarcie: eksport nadal działa na świeżym canvasie
  await openReplayAt(page, 120);
  await page.click('#rpExp'); await page.waitForTimeout(600);
  ok(await page.evaluate(() => [0, 1, 2].every((i) => document.getElementById('rpExT' + i).naturalWidth === 240)), 'ponowne otwarcie powtórki i okna: podglądy działają');
  const e = errs(logs); ok(e.length === 0, 'brak błędów w konsoli ' + e.slice(0, 3).join(' | '));
  await browser.close();
}

// ============ układ na telefonie i w ciemnym motywie ============
for (const [name, w, h, scheme] of [['telefon-pion', 360, 654, 'light'], ['telefon-pion', 360, 654, 'dark'], ['telefon-poziom', 704, 285, 'light']]) {
  const tag = name + '-' + scheme;
  if (process.env.ONLY && !tag.includes(process.env.ONLY)) continue;
  const { browser, page, logs } = await open({ w, h, scheme, world: true, ship: 'feeder', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);
  await page.evaluate(DOCK);
  await openReplayAt(page, 150);
  const bx = await page.evaluate(() => { const b = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, r.width, r.height]; }; return { exp: b('rpExp'), top: b('rpTop') }; });
  ok(bx.exp[0] >= 0 && bx.exp[2] <= w && bx.exp[4] >= 28 && bx.exp[5] >= 28, tag + ': przycisk eksportu w pasku, ≥ 28 px ' + bx.exp.map(Math.round));
  await page.tap('#rpExp'); await page.waitForTimeout(900);
  const L = await page.evaluate(() => {
    const e = document.getElementById('rpEx'), r = e.getBoundingClientRect(), ctrl = [...e.querySelectorAll('button, select, input')].filter((x) => x.offsetParent !== null).map((x) => { const q = (x.type === 'checkbox' ? x.closest('label') : x).getBoundingClientRect(); return [x.id || x.dataset.k || x.dataset.cam || x.dataset.fit, Math.round(q.width), Math.round(q.height)]; });
    const go = document.getElementById('rpExGo'); go.scrollIntoView({ block: 'nearest' }); const g = go.getBoundingClientRect();
    return { box: [r.left, r.top, r.right, r.bottom], scroll: [e.scrollHeight, e.clientHeight], ctrl, go: [g.left, g.top, g.right, g.bottom], ow: document.documentElement.scrollWidth, thumbs: getComputedStyle(document.getElementById('rpExThumbs')).display };
  });
  ok(L.box[0] >= -0.5 && L.box[1] >= -0.5 && L.box[2] <= w + 0.5 && L.box[3] <= h + 0.5, tag + ': okno mieści się w ekranie ' + L.box.map(Math.round));
  ok(L.go[2] <= w + 0.5 && L.go[3] <= h + 0.5 && L.go[1] >= 0, tag + ': przycisk „Utwórz paczkę” osiągalny (po przewinięciu) ' + L.go.map(Math.round));
  const tiny = L.ctrl.filter(([id, cw, ch]) => ch < 26 || cw < 26);
  ok(tiny.length === 0, tag + ': elementy okna mają sensowny rozmiar do dotyku ' + JSON.stringify(tiny));
  ok(L.ow <= w + 1, tag + ': bez poziomego przewijania strony (' + L.ow + ')');
  await page.screenshot({ path: OUT + '/exp-' + tag + '-okno.png' });
  await page.tap('#rpExX'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.getElementById('rpEx').hidden), tag + ': ✕ zamyka okno');
  const e = errs(logs); ok(e.length === 0, tag + ': brak błędów w konsoli ' + e.slice(0, 3).join(' | '));
  await browser.close();
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('export-ui.mjs: ' + n + ' sprawdzeń, błędów: ' + bad);
process.exit(bad ? 1 : 0);
