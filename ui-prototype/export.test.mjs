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
  for (const k of ['feeder', 'ulcv', 'vlcc', 'pctc', 'kuter', 'coaster', 'panamax', 'carrier', 'carrierw', 'lngm', 'lngq', 'heavylift', 'ulcc', 'motorowka', 'kuterek', 'holownik', 'barka']) ok(X.buildPrompt({ ...base, shipKey: k }).positive.length > 100, 'prompt dla statku ' + k);
  for (const id of ['cw', 'rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir', 'psd', 'suz', 'sin', 'sha', 'lax', 'nyc', 'bal', 'cri', 'sts', 'jea', 'cpt', 'syd']) ok(!X.buildPrompt({ ...base, port: { id, name: 'Qzx' } }).positive.includes('port of Qzx'), 'prompt: opis miejsca dla portu ' + id);
  ok(X.packName({ port: { name: 'Gdańsk (Port Północny)' }, shipKey: 'vlcc' }, { start: 75, end: 130 }) === 'kapitanat-film-gdansk-port-polnocny-vlcc-01m15s-02m10s', 'nazwa paczki: ' + X.packName({ port: { name: 'Gdańsk (Port Północny)' }, shipKey: 'vlcc' }, { start: 75, end: 130 }));
  const rd = X.readmeText({ name: 'x', plan: { start: 0, end: 50, speed: 10, frames: 81, dur: 5.0625 }, fmt: { w: 832, h: 480, fps: 16 }, hasVideo: true, hasDepth: true, hasPng: false });
  ok(/depth\.webm/.test(rd) && /prompt\.txt/.test(rd) && /×10/.test(rd), 'README: pliki i tempo');
  ok(X.estimateSize({ w: 832, h: 480, fps: 16, frames: 81 }, { depth: true, png: false }) > 3e6, 'oszacowanie rozmiaru');
}

{ // ---------- całość w odcinkach: plan, graf sklejania, skrypty, ZIP z Blobów ----------
  const fmt = { w: 832, h: 480, fps: 16, frames: 81 };
  const check = (span, v, O, fm = fmt) => {
    const p = X.planSeries(span, v, fm, O), tot = span[1] - span[0], tag = '[' + tot + ' s ×' + v + ' O=' + O + ']';
    ok(p.segs.length === p.K && p.K >= 1, 'plan odcinków: liczba odcinków ' + tag);
    ok(p.segs[0].start === 0 && p.segs[p.K - 1].end === p.frames - 1, 'plan: odcinki pokrywają cały film od klatki 0 do ostatniej ' + tag);
    ok(p.segs.every((q, k) => q.frames <= fm.frames && (q.frames - 1) % 4 === 0 && q.frames >= 5 && q.end === q.start + q.frames - 1 && q.n === k + 1), 'plan: długości odcinków 4n+1, nie więcej niż w formacie ' + tag);
    ok(p.segs.every((q, k) => k === 0 ? q.overlapPrev === 0 : q.overlapPrev === Math.min(O, fm.frames - 1) && q.start === p.segs[k - 1].end + 1 - q.overlapPrev), 'plan: stała zakładka ' + Math.min(O, fm.frames - 1) + ' kl. między kolejnymi odcinkami ' + tag);
    ok(p.segs.every((q, k) => k === 0 || q.start > p.segs[k - 1].start), 'plan: początki odcinków rosną ' + tag);
    near(p.speed * (p.frames - 1) / p.fps, tot, 1e-9, 'plan: ostatnia klatka filmu wypada na końcu zapisu ' + tag);
    const t = X.frameTimes(p); near(t[0], span[0], 1e-12, 'plan: pierwsza klatka na początku zapisu'); near(t[p.frames - 1], span[1], 1e-9, 'plan: ostatnia klatka na końcu zapisu');
    ok(Math.abs(p.speed - v) / v < 0.06 || p.K === 1, 'plan: tempo skorygowane o ułamek (×' + p.speed.toFixed(2) + ' z ×' + v + ') ' + tag);
    return p;
  };
  const a = check([0, 754], 10, 5); ok(a.K === 16 && a.frames === 1209 && a.segs[15].frames === 69 && a.segs[15].start === 1140, 'plan 12,5 min ×10: 16 odcinków, 1209 klatek, ostatni 69 kl.');
  const b = check([0, 754], 30, 5); ok(b.K === 6 && b.segs[5].frames === 25, 'plan 12,5 min ×30: 6 odcinków, ostatni 25 kl.');
  const c = check([0, 60], 30, 5); ok(c.K === 1 && c.frames === 33 && c.segs[0].overlapPrev === 0, 'plan: krótki manewr to jeden odcinek 33 kl.');
  const d = check([10, 40], 30, 5); ok(d.K === 1 && d.frames === 17, 'plan: 30 s ×30 = 17 klatek, jeden odcinek');
  for (const O of [1, 5, 9]) for (const v of [10, 30]) for (const tot of [45, 161, 300, 777]) check([20, 20 + tot], v, O);
  check([0, 300], 10, 5, { w: 768, h: 512, fps: 24, frames: 97 }); check([0, 300], 10, 200);   // zakładka większa niż odcinek zostaje obcięta do N−1
  const e = X.planSeries([0, 100], 10, fmt, 5); ok(e.frames === 161 && e.K === 3 && e.segs[2].frames === 9 && !e.adjusted, 'plan 100 s ×10: 161 klatek, 3 odcinki (81, 81, 9)');
  ok(X.planSeries([0, 0], 10, fmt).frames >= 5 && X.planSeries([0, 1000], 0, fmt).speed > 0, 'plan: pusty zapis i tempo 0 nie psują planu');
  ok(X.planSeries([0, 40000], 10, fmt).K > X.MAX_SEGMENTS, 'plan: bardzo długi manewr przekracza limit odcinków (' + X.MAX_SEGMENTS + ')');
  ok(JSON.stringify(X.WHOLE_SPEEDS) === '[10,30]' && JSON.stringify(X.OVERLAPS) === '[1,5,9]', 'tempa całości ×10, ×30 i zakładki 1, 5, 9');

  // graf sklejania: wejścia, przenikania, przesunięcia
  const g = X.stitchGraph(a), gl = g.trim().split('\n');
  ok(gl.filter((l) => /^\[\d+:v\]fps=16,scale=832:480/.test(l)).length === 16 && gl.filter((l) => /xfade/.test(l)).length === 15, 'graf: 16 wejść, 15 przenikań');
  ok(gl[16] === '[a0][a1]xfade=transition=fade:duration=0.3125:offset=4.75[x1];' && /\[v\]$/.test(gl[gl.length - 1]) && !/;$/.test(gl[gl.length - 1]), 'graf: pierwsze przenikanie (5 kl. = 0,3125 s od 4,75 s), ostatnie kończy się na [v] bez średnika ' + gl[16]);
  ok(gl.filter((l) => /xfade/.test(l)).every((l, k) => Math.abs(+/offset=([\d.]+)/.exec(l)[1] - a.segs[k + 1].start / 16) < 1e-9), 'graf: przesunięcia = klatka początku odcinka / kl./s');
  ok(X.stitchGraph(c).trim() === '[0:v]fps=16,scale=832:480:flags=lanczos,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[a0];\n[a0]null[v]', 'graf: jeden odcinek to samo wejście');
  const sf = X.stitchFiles(a);
  ok(Object.keys(sf).join() === 'sklej.sh,sklej.bat,sklej-graf.txt' && sf['sklej-graf.txt'] === g, 'skrypty sklejania: trzy pliki');
  ok(sf['sklej.sh'].startsWith('#!/bin/sh\n') && !/\r/.test(sf['sklej.sh']) && /odcinek-16\.\$EXT/.test(sf['sklej.sh']) && /odcinek-01\/rgb\.webm/.test(sf['sklej.sh']) && /--test/.test(sf['sklej.sh']), 'sklej.sh: LF, wszystkie odcinki, tryb --test');
  ok(/\r\n/.test(sf['sklej.bat']) && !/[^\r]\n/.test(sf['sklej.bat']) && /odcinek-16\.%EXT%/.test(sf['sklej.bat']) && /odcinek-01\\rgb\.webm/.test(sf['sklej.bat']) && /[\x00-\x7f]/.test(sf['sklej.bat']) && !/[^\x00-\x7f]/.test(sf['sklej.bat']), 'sklej.bat: CRLF, samo ASCII, wszystkie odcinki, tryb --test');
  ok(X.segDigits(a) === 2 && X.segDigits({ K: 100 }) === 3 && X.segDirName(7, 2) === 'odcinek-07', 'nazwy katalogów odcinków');

  // ZIP z gotowych Blobów daje te same bajty co ZIP z danych
  const files = [{ name: 'a/x.txt', data: enc.encode('Zażółć') }, { name: 'a/b.bin', data: new Uint8Array(5000).map((_, i) => (i * 7) & 255) }, { name: 'a/pusty', data: new Uint8Array(0) }];
  const when = new Date(2026, 11, 8, 14, 0, 0), plain = X.zipStore(files, when);
  const zb = X.zipParts(files.map((f) => ({ name: f.name, blob: new Blob([f.data]), size: f.data.length, crc: X.crc32(f.data) })), when);
  const bytes = new Uint8Array(await new Blob(zb.parts).arrayBuffer());
  ok(zb.size === plain.length && bytes.length === plain.length && bytes.every((v, i) => v === plain[i]), 'zipParts z Blobów: te same bajty co zipStore (' + bytes.length + ' B)');

  // prompt przy przyspieszeniu: bez prędkości w węzłach
  const base = { shipKey: 'feeder', loading: 'laden', L: 150, port: { id: 'rtm', name: 'Rotterdam' }, sceneType: 'entry', missionType: 'berth', wind: [270, 6], tod: 'day', weather: 'clear', clip: { avgKn: 3 } };
  ok(/knots/.test(X.buildPrompt(base).positive) && !/knots/.test(X.buildPrompt({ ...base, speed: 10 }).positive) && /glides steadily/.test(X.buildPrompt({ ...base, speed: 10 }).positive) && /knots/.test(X.buildPrompt({ ...base, speed: 1 }).positive), 'prompt: przy tempie ≥ ×5 bez prędkości w węzłach, przy ×1 jak dawniej');
  ok(X.packNameSeries({ port: { name: 'Gdańsk (Port Północny)' }, shipKey: 'vlcc' }, { reqSpeed: 30 }) === 'kapitanat-film-gdansk-port-polnocny-vlcc-calosc-x30', 'nazwa paczki całości');
  const sz = X.estimateSeries(a, fmt, { depth: true, png: false }), sz1 = X.estimateSeries(a, fmt, { depth: false, png: false }), szp = X.estimateSeries(a, fmt, { depth: true, png: true });
  ok(sz > sz1 * 1.9 && szp > sz * 3 && sz > X.estimateSize(fmt, { depth: true, png: false }) * 10, 'oszacowanie rozmiaru całości: głębia podwaja, PNG kilkukrotnie zwiększa (' + (sz / 1048576).toFixed(0) + ' MB)');

  // README całości
  const pr = { ...a, start: 0, end: 754 }, rm = X.readmeSeries({ name: 'x', plan: pr, fmt, hasVideo: true, hasDepth: true, hasPng: false, digits: 2 });
  ok(/CAŁY MANEWR/.test(rm) && /16 odcinków \(po 81 klatek, ostatni 69\)/.test(rm) && /1209 klatek = 75,6 s/.test(rm) && /×10/.test(rm) && /00m00s do 12m34s/.test(rm), 'README całości: podział, długość, tempo, czas');
  ok(/TEN SAM seed/.test(rm) && /ostatnią klatkę WYGENEROWANEGO odcinka N/.test(rm) && /zakładką 1 klatka/.test(rm) && /sklej\.sh --test/.test(rm) && /wygenerowane\/odcinek-01\.mp4/.test(rm), 'README całości: ciągłość (seed, ostatnia klatka), zakładka 1, sklejanie i test');
  ok(rm.split('\n').filter((l) => /^  odcinek-\d\d {3}klatki/.test(l)).length === 16 && /odcinek-16   klatki 1141–1209/.test(rm), 'README całości: tabela 16 odcinków');
  const r1 = X.readmeSeries({ name: 'x', plan: { ...X.planSeries([0, 4], 10, fmt, 1), start: 0, end: 4 }, fmt, hasVideo: false, hasDepth: true, hasPng: true, digits: 2 });
  ok(/jednym odcinku/.test(r1) && /nic nie trzeba sklejać/.test(r1) && /WebCodecs/.test(r1) && /frames_depth/.test(r1) && !/\n  calosc\/rgb/.test(r1), 'README: jeden odcinek, brak WebCodecs (klatki PNG)');

  // sklejanie ffmpeg: film podzielony według planu i sklejony skryptem --test ma tyle klatek i ten sam obraz co oryginał
  if (has('ffmpeg') && has('ffprobe') && spawnSync('sh', ['-c', 'true']).status === 0) {
    const cases = [{ fm: { w: 128, h: 80, fps: 16, frames: 17 }, span: 35, v: 10, O: 5 }, { fm: { w: 128, h: 80, fps: 24, frames: 25 }, span: 50, v: 30, O: 9 }, { fm: { w: 128, h: 80, fps: 16, frames: 17 }, span: 40, v: 10, O: 1 }];
    for (const cs of cases) {
      const p = X.planSeries([0, cs.span], cs.v, cs.fm, cs.O), dd = fs.mkdtempSync(path.join(tmp, 'st-')), F = p.frames;
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=' + cs.fm.w + 'x' + cs.fm.h + ':rate=' + cs.fm.fps + ',trim=end_frame=' + F, '-c:v', 'libvpx-vp9', '-crf', '15', '-b:v', '0', path.join(dd, 'calosc.webm')]);
      const src = (f) => +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f]).toString().trim();
      ok(src(path.join(dd, 'calosc.webm')) === F, 'sklejanie [' + cs.fm.fps + ' kl./s, O=' + cs.O + ']: wzorcowy film ma ' + F + ' klatek');
      for (const s of p.segs) {
        const sd = path.join(dd, X.segDirName(s.n, X.segDigits(p))); fs.mkdirSync(sd);
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dd, 'calosc.webm'), '-vf', 'select=between(n\\,' + s.start + '\\,' + s.end + '),setpts=N/(' + cs.fm.fps + '*TB)', '-c:v', 'libvpx-vp9', '-crf', '15', '-b:v', '0', path.join(sd, 'rgb.webm')]);
        ok(src(path.join(sd, 'rgb.webm')) === s.frames, 'sklejanie: odcinek ' + s.n + ' ma ' + s.frames + ' klatek');
      }
      for (const [k, v] of Object.entries(X.stitchFiles(p))) fs.writeFileSync(path.join(dd, k), v);
      const r = spawnSync('sh', [path.join(dd, 'sklej.sh'), '--test'], { cwd: dd, encoding: 'utf8' });
      ok(r.status === 0 && fs.existsSync(path.join(dd, 'test-rgb.mp4')), 'sklej.sh --test działa: ' + (r.status === 0 ? 'ok' : r.stderr.slice(-300)));
      ok(src(path.join(dd, 'test-rgb.mp4')) === F, 'sklejony film ma ' + F + ' klatek (zgodnie z planem), jest ' + src(path.join(dd, 'test-rgb.mp4')));
      const fp = cs.fm.fps, ps = spawnSync('ffmpeg', ['-v', 'info', '-i', path.join(dd, 'test-rgb.mp4'), '-i', path.join(dd, 'calosc.webm'), '-lavfi', '[0:v]setpts=N/(' + fp + '*TB),format=gbrp[a];[1:v]setpts=N/(' + fp + '*TB),format=gbrp[b];[a][b]psnr', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const m = /average:([\d.]+) min:([\d.]+)/.exec(ps); ok(m && +m[1] > 30 && +m[2] > 28, 'sklejony film zgodny z oryginałem klatka w klatkę, także w zakładkach (PSNR średnio ' + (m && m[1]) + ', najgorsza klatka ' + (m && m[2]) + ' dB)');
      // inne rozszerzenie i inny rozmiar wejść (model zwraca inną rozdzielczość): skrypt skaluje
      if (cs.O === 5) {
        const gd = path.join(dd, 'gen'); fs.mkdirSync(gd);
        for (const s of p.segs) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dd, X.segDirName(s.n, 2), 'rgb.webm'), '-vf', 'scale=' + cs.fm.w * 2 + ':' + cs.fm.h * 2, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(gd, X.segDirName(s.n, 2) + '.mp4')]);
        const r2 = spawnSync('sh', [path.join(dd, 'sklej.sh'), 'gen', 'mp4', 'film.mp4'], { cwd: dd, encoding: 'utf8' });
        const pr2 = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'json', path.join(dd, 'film.mp4')]).toString()).streams[0];
        ok(r2.status === 0 && pr2.width === cs.fm.w && pr2.height === cs.fm.h && +pr2.nb_read_frames === F, 'sklej.sh gen mp4: wejścia 2× większe są skalowane do ' + cs.fm.w + '×' + cs.fm.h + ', ' + pr2.nb_read_frames + ' klatek');
      }
    }
  } else console.log('(brak ffmpeg/sh: pominięto sklejanie)');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('export.test.mjs: ' + n + ' sprawdzeń OK');
