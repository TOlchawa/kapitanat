// Testy eksportu do filmu (export.mjs): node export.test.mjs
// Sprawdzają ZIP (CRC, odczyt zewnętrznym unzip/python), muxer WebM (ffprobe, jeśli jest w systemie), plan klipu, format, opis sceny i fakty z zapisu.
import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import * as X from './export.mjs';
import * as R from './replay.mjs';

let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ' (' + a + ' vs ' + b + ')');
const has = (cmd) => spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0 || spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kap-export-'));
const enc = new TextEncoder();

{ // CRC-32: wartość wzorcowa
  ok(X.crc32(enc.encode('123456789')) === 0xCBF43926, 'crc32 „123456789”');
  ok(X.crc32(new Uint8Array(0)) === 0, 'crc32 pustego');
}
{ // ZIP: odczyt przez python (zipfile.testzip sprawdza CRC), nazwy z polskimi znakami, puste i duże pliki
  const big = new Uint8Array(300000); for (let i = 0; i < big.length; i++) big[i] = (i * 31 + (i >> 8)) & 255;
  const files = [{ name: 'paczka/README.txt', data: enc.encode('Zażółć gęślą jaźń\n') }, { name: 'paczka/pusty.bin', data: new Uint8Array(0) }, { name: 'paczka/frames/0001.png', data: big }, { name: 'paczka/scene.json', data: enc.encode('{"a":1}') }];
  const z = X.zipStore(files, new Date(2026, 11, 8, 13, 30, 10));
  const p = path.join(tmp, 'test.zip'); fs.writeFileSync(p, z);
  if (has('python3')) {
    const py = 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad":z.testzip(),"names":z.namelist(),"sizes":[i.file_size for i in z.infolist()],"date":list(z.infolist()[0].date_time),"txt":z.read("paczka/README.txt").decode("utf-8")}))';
    const r = JSON.parse(execFileSync('python3', ['-I', '-c', py, p]).toString());
    ok(r.bad === null, 'ZIP: CRC wszystkich plików się zgadza');
    ok(JSON.stringify(r.names) === JSON.stringify(files.map((f) => f.name)), 'ZIP: nazwy i kolejność');
    ok(JSON.stringify(r.sizes) === JSON.stringify(files.map((f) => f.data.length)), 'ZIP: rozmiary');
    ok(r.date.join('-') === '2026-12-8-13-30-10', 'ZIP: data i czas ' + r.date.join('-'));
    ok(r.txt === 'Zażółć gęślą jaźń\n', 'ZIP: polskie znaki w treści');
  } else console.log('(brak python3: pominięto odczyt ZIP)');
  if (has('unzip')) { const o = spawnSync('unzip', ['-t', p]); ok(o.status === 0, 'unzip -t: ' + o.stdout); }
}
{ // WebM: ffprobe widzi ścieżkę VP8 o zadanych wymiarach i liczbie pakietów; klastry zaczynają się od klatek kluczowych
  const chunks = []; for (let i = 0; i < 40; i++) chunks.push({ ts: Math.round(i * 1e6 / 16), key: i % 12 === 0, data: new Uint8Array(2000 + i).fill(i + 1) });
  const wm = X.webmMux({ w: 832, h: 480, codec: 'V_VP8', fps: 16, chunks });
  ok(wm[0] === 0x1A && wm[1] === 0x45 && wm[2] === 0xDF && wm[3] === 0xA3, 'WebM: nagłówek EBML');
  const p = path.join(tmp, 'm.webm'); fs.writeFileSync(p, wm);
  if (has('ffprobe')) {
    const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', p]).toString());
    const s = j.streams[0];
    ok(s.codec_name === 'vp8' && s.width === 832 && s.height === 480, 'ffprobe: vp8 832×480 (' + s.codec_name + ' ' + s.width + '×' + s.height + ')');
    ok(+s.nb_read_packets === 40, 'ffprobe: 40 pakietów (' + s.nb_read_packets + ')');
    ok(s.avg_frame_rate === '16/1' || s.r_frame_rate === '16/1', 'ffprobe: 16 kl./s z DefaultDuration (' + s.avg_frame_rate + ' / ' + s.r_frame_rate + ')');
    near(+j.format.duration, 40 / 16, 0.07, 'ffprobe: czas trwania');
    ok(j.format.format_name.includes('webm'), 'ffprobe: format webm');
  } else console.log('(brak ffprobe: pominięto sprawdzenie WebM)');
  // dziesiątki klastrów i skok czasu > 30 s nie wywala 16-bitowego czasu bloku
  const longer = []; for (let i = 0; i < 4; i++) longer.push({ ts: i * 40e6, key: i === 0, data: new Uint8Array(10) });
  ok(X.webmMux({ w: 64, h: 64, fps: 1, chunks: longer }).length > 100, 'WebM: długie przerwy bez błędu');
}
{ // format: wymiary do 16, klatki do 4n+1, graniczne wartości
  const a = X.normFormat({ w: 850, h: 470, fps: 100, frames: 100 });
  ok(a.w === 848 && a.h === 464 && a.fps === 30 && a.frames === 101, 'normFormat: ' + JSON.stringify(a));
  const b = X.normFormat({ w: 'x', h: 99999, fps: 1, frames: 1 });
  ok(b.w === 128 && b.h === 1920 && b.fps === 8 && b.frames === 5, 'normFormat graniczne: ' + JSON.stringify(b));
  for (const p of X.PRESETS) ok(X.normFormat(p).frames === p.frames && (p.frames - 1) % 4 === 0 && p.w % 16 === 0 && p.h % 16 === 0, 'preset ' + p.id + ' spełnia 4n+1 i /16');
  ok(X.PRESETS.find((p) => p.id === 'ltx').frames === 97 && (97 - 1) % 8 === 0 && 768 % 32 === 0 && 512 % 32 === 0, 'preset LTX: 8n+1 i /32');
}
{ // plan klipu: tempo, przesunięcie początku, spowolnienie przy za krótkim zapisie
  const fmt = { w: 832, h: 480, fps: 16, frames: 81 };
  const p = X.planClip([0, 300], 50, 10, fmt);
  near(p.len, 80 * 10 / 16, 1e-9, 'plan: fragment 50 s'); near(p.start, 50, 1e-9, 'plan: początek'); near(p.end, 100, 1e-9, 'plan: koniec'); near(p.dur, 81 / 16, 1e-9, 'plan: czas klipu');
  ok(!p.shifted && !p.slowed, 'plan: bez korekt');
  const t = X.frameTimes(p); near(t[0], 50, 1e-9, 'czas klatki 0'); near(t[80], 100, 1e-9, 'czas ostatniej klatki'); near(t[1] - t[0], 10 / 16, 1e-9, 'krok czasu');
  const q = X.planClip([0, 300], 290, 10, fmt);
  ok(q.shifted && !q.slowed && Math.abs(q.end - 300) < 1e-9 && Math.abs(q.start - 250) < 1e-9, 'plan: za późny początek przesunięty wcześniej: ' + JSON.stringify(q));
  const s = X.planClip([0, 20], 5, 10, fmt);
  ok(s.slowed && s.start === 0 && Math.abs(s.end - 20) < 1e-9 && s.speed < 10, 'plan: za krótki zapis spowalnia tempo: ' + JSON.stringify(s));
  const n0 = X.planClip([10, 300], -5, 1, fmt);
  ok(n0.start === 10, 'plan: początek nie wcześniej niż zapis');
  // 1 s filmu = tempo s manewru
  near(X.frameTimes(X.planClip([0, 1000], 0, 30, fmt))[16] - 0, 30, 1e-9, 'plan: po 16 klatkach upłynęło 30 s manewru (×30)');
}
{ // Beaufort
  ok(X.beaufort(0).n === 0 && X.beaufort(0).name === 'calm', 'Beaufort 0');
  ok(X.beaufort(5).n === 3, 'Beaufort 5 m/s = 3 (' + X.beaufort(5).n + ')');
  ok(X.beaufort(12).n === 6 && X.beaufort(12).name === 'strong breeze', 'Beaufort 12 m/s = 6');
  ok(X.beaufort(60).n === 12, 'Beaufort huragan');
}
{ // fakty z zapisu i opis sceny
  const rec = R.newRec({});
  // statek płynie na wschód 1,5 m/s, z holownikiem dziobowym 0–4 s i liną; potem stoi
  for (let k = 0; k <= 1200; k++) {
    const t = k / 60, mov = t < 10;
    R.recSample(rec, { t, x: 100, y: mov ? 1.5 * t : 15, psi: Math.PI / 2, u: mov ? 1.5 : 0, v: 0, r: 0, rudder: 0.05, nu: 0.3 }, { tugBow: mov ? 0.3 : 0, tp: [[1, 20, 50, 0, mov ? 1 : 0], null] });
  }
  R.recLines(rec, 8, [[10, 5, 100, 20, 0.3]]);
  const times = X.frameTimes(X.planClip([0, 20], 0, 4, { w: 832, h: 480, fps: 16, frames: 81 }));
  const c = X.clipFacts(R, rec, times);
  ok(c.avgKn > 0.5 && c.avgKn < 2.9, 'fakty: średnia prędkość w kn ' + c.avgKn.toFixed(2));
  ok(c.tugBow && !c.tugStern, 'fakty: holownik dziobowy tak, rufowy nie');
  ok(c.tugsPull, 'fakty: ciągnięcie na linie');
  ok(!c.astern && Math.abs(c.turnDeg) < 1, 'fakty: bez cofania i zwrotu');
  const base = { shipKey: 'feeder', loading: 'laden', L: 150, port: { id: 'rtm', name: 'Rotterdam' }, sceneType: 'entry', missionType: 'berth', wind: [230, 7], tod: 'day', weather: 'overcast', camera: { mode: 'follow', pitchDeg: 38 }, clip: c, tugs: { nF: 1, nA: 1 } };
  const pr = X.buildPrompt(base);
  ok(/feeder container ship \(about 150 m long\)/.test(pr.positive), 'prompt: statek i długość');
  ok(/Rotterdam/.test(pr.positive) && /Netherlands/.test(pr.positive), 'prompt: port');
  ok(/berthing/.test(pr.positive), 'prompt: manewr dobijania');
  ok(/overcast/.test(pr.positive) && /bright daylight/.test(pr.positive), 'prompt: pora dnia i pogoda');
  ok(/harbour tug/.test(pr.positive) && /tows|tow /.test(pr.positive), 'prompt: holownik na linie');
  ok(/Mooring lines/.test(pr.positive) === c.ropes, 'prompt: liny zgodne z faktem');
  ok(/aerial drone shot/.test(pr.positive) && /following the ship/.test(pr.positive), 'prompt: kamera');
  ok(/Small waves/.test(pr.positive) && /choppy/.test(X.buildPrompt({ ...base, wind: [230, 9] }).positive) && /mirror/.test(X.buildPrompt({ ...base, wind: [0, 0] }).positive), 'prompt: stan wody zależy od wiatru');
  ok(!/[ąćęłńóśźż]/i.test(pr.positive + pr.negative), 'prompt: tylko angielski (bez polskich znaków)');
  ok(pr.positive.split(/\s+/).length < 140, 'prompt: do 140 słów (' + pr.positive.split(/\s+/).length + ')');
  ok(/toy model/.test(pr.negative) && /grid lines/.test(pr.negative), 'prompt negatywny: makieta i siatka');
  ok(/night/.test(X.buildPrompt({ ...base, tod: 'night' }).positive) && /navigation lights/.test(X.buildPrompt({ ...base, tod: 'night' }).positive), 'prompt: noc');
  ok(/lying still alongside a quay/.test(X.buildPrompt({ ...base, clip: { ...c, avgKn: 0 } }).positive), 'prompt: statek stoi przy nabrzeżu');
  ok(/top-down/.test(X.buildPrompt({ ...base, camera: { mode: 'orbit', pitchDeg: 80 } }).positive) && /orbiting/.test(X.buildPrompt({ ...base, camera: { mode: 'orbit', pitchDeg: 80 } }).positive), 'prompt: widok z góry i obrót');
  ok(/narrow channel/.test(X.buildPrompt({ ...base, missionType: 'gate', sceneType: 'transit' }).positive), 'prompt: przejście toru');
  ok(/leaving its berth/.test(X.buildPrompt({ ...base, missionType: 'x', sceneType: 'exit' }).positive), 'prompt: wyjście z portu');
  for (const k of ['feeder', 'ulcv', 'vlcc', 'pctc', 'kuter', 'coaster', 'panamax', 'carrier', 'ulcc', 'motorowka', 'kuterek', 'holownik', 'barka']) ok(X.buildPrompt({ ...base, shipKey: k }).positive.length > 100, 'prompt dla statku ' + k);
  for (const id of ['cw', 'rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir', 'psd', 'suz', 'sin', 'sha', 'lax', 'nyc', 'bal', 'cri', 'sts', 'jea', 'cpt', 'syd']) ok(!X.buildPrompt({ ...base, port: { id, name: 'Qzx' } }).positive.includes('port of Qzx'), 'prompt: opis miejsca dla portu ' + id);
  ok(X.packName({ port: { name: 'Gdańsk (Port Północny)' }, shipKey: 'vlcc' }, { start: 75, end: 130 }) === 'kapitanat-film-gdansk-port-polnocny-vlcc-01m15s-02m10s', 'nazwa paczki: ' + X.packName({ port: { name: 'Gdańsk (Port Północny)' }, shipKey: 'vlcc' }, { start: 75, end: 130 }));
  const rd = X.readmeText({ name: 'x', plan: { start: 0, end: 50, speed: 10, frames: 81, dur: 5.0625 }, fmt: { w: 832, h: 480, fps: 16 }, hasVideo: true, hasDepth: true, hasPng: false });
  ok(/depth\.webm/.test(rd) && /prompt\.txt/.test(rd) && /×10/.test(rd), 'README: pliki i tempo');
  ok(X.estimateSize({ w: 832, h: 480, fps: 16, frames: 81 }, { depth: true, png: false }) > 3e6, 'oszacowanie rozmiaru');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('export.test.mjs: ' + n + ' sprawdzeń OK');
