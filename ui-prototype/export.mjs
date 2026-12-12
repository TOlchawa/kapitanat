// Eksport powtórki do generowania filmu przez zewnętrzny model wideo (AI). Gra niczego nie wysyła ani nie zna żadnego modelu: składa PACZKĘ ZIP, którą gracz
// sam wgrywa tam, gdzie chce (ComfyUI na własnym serwerze, usługa w chmurze). W paczce: klip z makiety 3D (WebM), klip głębi (bliżej = jaśniej, do sterowania
// ControlNet / VACE / IC-LoRA), pierwsza klatka PNG, opis sceny po angielsku (prompt), plik sceny z danymi (statek, port, wiatr, tor kamery i statku w każdej klatce) i instrukcja.
// Ten moduł to czyste funkcje (ZIP, WebM, plan klatek, opis sceny) i potok `buildPackage`, który steruje renderowaniem w replay3d.mjs (exportBegin/exportPlan/exportFrame/exportEnd)
// i kodowaniem WebCodecs. Opis decyzji: docs/eksport-do-filmu.md.

const __ = typeof globalThis.__kapT === 'function' ? globalThis.__kapT : (k, ...a) => (a.length ? k.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : k);   // i18n-prelude: w grze podstawia się globalne __ (build.mjs usuwa tę linię), w testach w Node działa jako tożsamość
const KAP_NUM = globalThis.__kapNum || { dec: ',', grp: '\u00a0' };   // i18n-prelude: w grze podstawia się globalne KAP_NUM (build.mjs usuwa tę linię), w testach w Node: zapis polski
const TE = new TextEncoder();
export const cat = (arrs) => { let n = 0; for (const a of arrs) n += a.length; const out = new Uint8Array(n); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };

// ---------- ZIP (bez kompresji: wideo i PNG i tak są skompresowane) ----------
let CRC_T = null;
export function crc32(u8) {
  if (!CRC_T) { CRC_T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let k = n; for (let j = 0; j < 8; j++) k = k & 1 ? 0xEDB88320 ^ (k >>> 1) : k >>> 1; CRC_T[n] = k >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// files: [{ name: 'folder/plik.ext', data: Uint8Array }] albo [{ name, blob, size, crc }] (gotowy Blob z policzoną sumą: tak odkładam pliki długiej paczki, żeby nie trzymać ich w pamięci
// skryptów). Nazwy w UTF-8 (flaga 0x0800). Bez ZIP64: razem do 4 GB i do 65 535 plików. `zipParts` zwraca kawałki (Uint8Array albo Blob) do złożenia w Blob, `zipStore` jeden Uint8Array.
export function zipParts(files, when = new Date()) {
  const dt = ((when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)) & 0xFFFF;
  const dd = ((Math.max(0, when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xFFFF;
  if (files.length > 65535) throw new Error(__('za dużo plików w ZIP'));
  const parts = [], central = []; let off = 0, cdSize = 0;
  for (const f of files) {
    const name = TE.encode(f.name), body = f.blob || f.data, size = f.blob ? f.size : f.data.length, crc = f.blob ? f.crc : crc32(f.data);
    if (size > 0xFFFFFFFF || off > 0xFFFFFFFF) throw new Error(__('paczka przekracza 4 GB'));
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, body);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true);
    c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name); cdSize += 46 + name.length;
    off += 30 + name.length + size;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(4, 0, true); e.setUint16(6, 0, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true); e.setUint32(16, off, true); e.setUint16(20, 0, true);
  if (off + cdSize + 22 > 0xFFFFFFFF) throw new Error(__('paczka przekracza 4 GB'));
  return { parts: [...parts, ...central, new Uint8Array(e.buffer)], size: off + cdSize + 22 };
}
export const zipStore = (files, when) => cat(zipParts(files, when).parts);

// ---------- WebM (Matroska): minimalny muxer jednej ścieżki wideo VP8/VP9 z gotowych fragmentów kodera ----------
// chunks: [{ ts (µs), key (bool), data (Uint8Array) }] w kolejności wyświetlania. Gromadzi je w klastrach od klatki kluczowej, na końcu dopisuje Cues (przewijanie).
// Skala czasu 1 ms (jak w każdym muxerze WebM); dokładną częstość klatek podaje DefaultDuration ścieżki.
const vint = (n) => { let len = 1; while (len < 8 && n >= 2 ** (7 * len) - 1) len++; const out = new Uint8Array(len); let v = n; for (let i = len - 1; i >= 0; i--) { out[i] = v % 256; v = Math.floor(v / 256); } out[0] |= 0x80 >> (len - 1); return out; };
const uintB = (n) => { const b = []; let v = n; do { b.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); return Uint8Array.from(b); };
const f64B = (x) => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, x); return new Uint8Array(d.buffer); };
const el = (id, payload) => cat([Uint8Array.from(id), vint(payload.length), payload]);
const elU = (id, n) => el(id, uintB(n));
const elS = (id, s) => el(id, TE.encode(s));
export function webmMux({ w, h, codec = 'V_VP9', fps, chunks, app = 'Kapitanat' }) {
  if (!chunks.length) throw new Error(__('brak klatek'));
  const frameMs = 1000 / fps, lastTs = chunks[chunks.length - 1].ts / 1000;
  const header = el([0x1A, 0x45, 0xDF, 0xA3], cat([elU([0x42, 0x86], 1), elU([0x42, 0xF7], 1), elU([0x42, 0xF2], 4), elU([0x42, 0xF3], 8), elS([0x42, 0x82], 'webm'), elU([0x42, 0x87], 4), elU([0x42, 0x85], 2)]));
  const info = el([0x15, 0x49, 0xA9, 0x66], cat([elU([0x2A, 0xD7, 0xB1], 1000000), el([0x44, 0x89], f64B(lastTs + frameMs)), elS([0x4D, 0x80], app), elS([0x57, 0x41], app)]));
  const track = el([0x16, 0x54, 0xAE, 0x6B], el([0xAE], cat([elU([0xD7], 1), elU([0x73, 0xC5], 1), elU([0x83], 1), elU([0x9C], 0), elU([0x23, 0xE3, 0x83], Math.round(1e9 / fps)), elS([0x86], codec),
    el([0xE0], cat([elU([0xB0], w), elU([0xBA], h)]))])));
  // klastry: nowy zaczyna się od klatki kluczowej (albo gdy poprzedni zbliża się do 30 s, bo czas bloku jest 16-bitowy)
  const groups = []; let cur = null;
  for (const c of chunks) { const ms = Math.round(c.ts / 1000); if (!cur || (c.key && cur.list.length) || ms - cur.tc > 30000) { cur = { tc: ms, list: [] }; groups.push(cur); } cur.list.push({ ms, c }); }
  const segHead = cat([info, track]);
  let pos = segHead.length; const clusters = [], cues = [];
  for (const g of groups) {
    const blocks = g.list.map(({ ms, c }) => { const rel = ms - g.tc; return el([0xA3], cat([Uint8Array.of(0x81, (rel >> 8) & 255, rel & 255, c.key ? 0x80 : 0), c.data])); });
    const cl = el([0x1F, 0x43, 0xB6, 0x75], cat([elU([0xE7], g.tc), ...blocks]));
    cues.push(el([0xBB], cat([elU([0xB3], g.tc), el([0xB7], cat([elU([0xF7], 1), elU([0xF1], pos)]))])));
    clusters.push(cl); pos += cl.length;
  }
  const seg = el([0x18, 0x53, 0x80, 0x67], cat([segHead, ...clusters, el([0x1C, 0x53, 0xBB, 0x6B], cat(cues))]));
  return cat([header, seg]);
}

// ---------- formaty (ustawienia dla popularnych modeli wideo) ----------
// Liczba klatek 4n+1 (Wan: 81 = 5 s przy 16 kl./s; LTX: 8n+1), wymiary podzielne przez 16 (Wan) albo 32 (LTX). To wartości domyślne popularnych szablonów; model i tak
// pozwala je zmienić, a klip i głębia mają mieć wymiary i tempo takie jak generowanie (zob. docs/eksport-do-filmu.md).
export const PRESETS = [
  { id: 'wan480', name: __('Wan 480p: 832×480, 16 kl./s, 81 klatek'), w: 832, h: 480, fps: 16, frames: 81 },
  { id: 'wan720', name: __('Wan 720p: 1280×720, 16 kl./s, 81 klatek'), w: 1280, h: 720, fps: 16, frames: 81 },
  { id: 'ltx', name: __('LTX: 768×512, 24 kl./s, 97 klatek'), w: 768, h: 512, fps: 24, frames: 97 },
  { id: 'pion', name: __('Pionowy 480×832, 16 kl./s, 81 klatek'), w: 480, h: 832, fps: 16, frames: 81 },
  { id: 'wlasny', name: __('Własny format'), w: 832, h: 480, fps: 16, frames: 81 },
];
const clampI = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || a)));
// Wymiary do wielokrotności 16, 128…1920, kl./s 8…30, klatki 5…241 w postaci 4n+1.
export function normFormat(f) {
  const r16 = (v) => Math.max(128, Math.min(1920, Math.round((+v || 128) / 16) * 16));
  const fr = clampI(f.frames, 5, 241), n = Math.max(1, Math.round((fr - 1) / 4));
  return { w: r16(f.w), h: r16(f.h), fps: clampI(f.fps, 8, 30), frames: n * 4 + 1 };
}
// Kadr: jaką część szerokości klipu ma zajmować długość statku (null: odległość kamery z podglądu powtórki).
export const FRAMINGS = [['asis', __('Jak teraz'), null], ['wide', __('Szeroki'), 0.25], ['mid', __('Średni'), 0.45], ['tight', __('Ciasny'), 0.7]];
export const fitOf = (id) => { const f = FRAMINGS.find((q) => q[0] === id); return f ? f[2] : 0.45; };
export const presetById = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];

// ---------- plan klipu: jakie chwile czasu symulacji pokazują kolejne klatki ----------
// span: [początek, koniec] zapisu [s], t0: żądany początek fragmentu, speed: sekund manewru na sekundę filmu. Klatka i pokazuje t0 + i·speed/fps (ostatnia: t0 + (N−1)·speed/fps),
// więc fragment musi się mieścić w zapisie: za późny początek przesuwamy wcześniej, a za krótki zapis na to tempo spowalniamy.
export function planClip(span, t0, speed, fmt) {
  const N = fmt.frames, fps = fmt.fps, total = span[1] - span[0], steps = Math.max(1, N - 1);
  let v = Math.max(0.05, +speed || 1), start = Math.max(span[0], Math.min(+t0 || 0, span[1])), slowed = false, shifted = false;
  if (steps * v / fps > total) { v = total * fps / steps; start = span[0]; slowed = true; }
  const len = steps * v / fps;
  if (start + len > span[1] + 1e-9) { start = span[1] - len; shifted = true; }
  if (start < span[0]) start = span[0];
  return { start, end: start + len, len, speed: v, fps, frames: N, dur: N / fps, slowed, shifted, w: fmt.w, h: fmt.h };
}
export function frameTimes(plan) { const a = new Float64Array(plan.frames); for (let i = 0; i < plan.frames; i++) a[i] = plan.start + i * plan.speed / plan.fps; return a; }

// ---------- plan całości: cały manewr w odcinkach ----------
// Model wideo robi za jednym razem kilka sekund (Wan: 81 klatek), więc cały zapis dzielimy na odcinki po N klatek, które zachodzą na siebie o stałą liczbę `overlap` klatek (odcinek k
// zaczyna się w klatce filmu k·(N−O)). Film jako całość ma F klatek w tempie ×speed (klatka i pokazuje czas span[0] + i·v/fps). Ostatni odcinek jest tylko tak długi, jak trzeba
// (najbliższe 4n+1), więc F może wyjść o 1–3 klatki więcej niż z samego rachunku, a tempo korygujemy o ten ułamek, żeby ostatnia klatka wypadła dokładnie na końcu zapisu.
// Krótki manewr (mieści się w jednym odcinku) to jeden odcinek 4n+1 z nieco mniejszym tempem. Odcinek i pokrywa klatki filmu [start, start+frames).
export const WHOLE_SPEEDS = [10, 30];
export const OVERLAPS = [1, 5, 9];
export const MAX_SEGMENTS = 120;
export function planSeries(span, speed, fmt, overlap = 5) {
  const N = fmt.frames, fps = fmt.fps, total = Math.max(0.1, span[1] - span[0]), v0 = Math.max(0.05, +speed || 10), O = Math.max(1, Math.min(Math.round(+overlap) || 1, N - 1));
  const F0 = total * fps / v0 + 1, to4n1 = (x) => Math.min(N, Math.max(5, Math.ceil((x - 1) / 4 - 1e-9) * 4 + 1)); let raw = [];
  if (F0 <= N) raw.push({ start: 0, frames: to4n1(F0) });
  else {
    const K = Math.ceil((F0 - O) / (N - O) - 1e-9), last = (K - 1) * (N - O);
    for (let k = 0; k < K - 1; k++) raw.push({ start: k * (N - O), frames: N });
    raw.push({ start: last, frames: to4n1(Math.ceil(F0 - 1e-9) - last) });
  }
  const F = raw[raw.length - 1].start + raw[raw.length - 1].frames, v = total * fps / Math.max(1, F - 1), segs = raw.map((r, k) => {
    const end = r.start + r.frames - 1, prevEnd = k ? raw[k - 1].start + raw[k - 1].frames - 1 : -1;
    return { n: k + 1, start: r.start, frames: r.frames, end, overlapPrev: k ? prevEnd - r.start + 1 : 0, t0: span[0] + r.start * v / fps, t1: span[0] + end * v / fps };
  });
  return { kind: 'series', start: span[0], end: span[1], len: total, speed: v, reqSpeed: v0, adjusted: Math.abs(v - v0) / v0 > 0.02, fps, frames: F, dur: F / fps, w: fmt.w, h: fmt.h, N, O, K: segs.length, segs };
}
// Graf filtrów ffmpeg: skleja wygenerowane odcinki, zakładkę (overlapPrev klatek) przenika (xfade). Wejścia podaje skrypt (-i po kolei: odcinek 1, 2, …). Każde wejście najpierw
// dostaje ten sam rozmiar, tempo i format pikseli (modele bywają niedokładne), potem xfade: przesunięcie = klatka początku odcinka / kl./s, czas przenikania = zakładka / kl./s.
export function stitchGraph(plan) {
  const { fps, w, h, segs } = plan, fx = (x) => String(+x.toFixed(6)), L = [];
  segs.forEach((s, i) => L.push('[' + i + ':v]fps=' + fps + ',scale=' + w + ':' + h + ':flags=lanczos,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[a' + i + '];'));
  let cur = 'a0';
  for (let i = 1; i < segs.length; i++) {
    const out = i === segs.length - 1 ? 'v' : 'x' + i;
    L.push('[' + cur + '][a' + i + ']xfade=transition=fade:duration=' + fx(segs[i].overlapPrev / fps) + ':offset=' + fx(segs[i].start / fps) + '[' + out + '];'); cur = out;
  }
  if (segs.length === 1) L.push('[a0]null[v];');
  return L.join('\n').replace(/;$/, '') + '\n';
}
export const segDirName = (n, digits = 2) => 'odcinek-' + String(n).padStart(digits, '0');
export const segDigits = (plan) => Math.max(2, String(plan.K).length);
// Skrypty sklejania (sh i bat) i graf. Tryb `--test` skleja klipy rgb.webm z paczki (powinien dać film jak calosc/rgb.webm: sprawdza, czy podział i sklejanie zgadzają się bez udziału modelu).
export function stitchFiles(plan) {
  const dg = segDigits(plan), segs = plan.segs, name = (s) => segDirName(s.n, dg);
  const shIn = (s, t) => t ? '-i ' + name(s) + '/rgb.webm' : '-i "$DIR/' + name(s) + '.$EXT"';
  const batIn = (s, t) => t ? '-i ' + name(s) + '\\rgb.webm' : '-i "%DIR%\\' + name(s) + '.%EXT%"';
  const codec = '-c:v libx264 -pix_fmt yuv420p -crf 14 -preset slow -movflags +faststart';
  const sh = ['#!/bin/sh', __('# Sklejanie wygenerowanych odcinków w jeden film (ffmpeg). Użycie: ./sklej.sh [katalog [rozszerzenie [plik_wyjściowy]]]'),
    __('#   domyślnie: katalog „wygenerowane”, pliki wygenerowane/{0}.mp4 … wygenerowane/{1}.mp4, wynik film.mp4', name(segs[0]), name(segs[segs.length - 1])),
    __('#   ./sklej.sh --test   skleja klipy rgb.webm z tej paczki do test-rgb.mp4 (sprawdzenie podziału bez modelu)'),
    'set -e', 'cd "$(dirname "$0")"',
    'if [ "$1" = "--test" ]; then', '  OUT=test-rgb.mp4', '  set -- ffmpeg -y -hide_banner ' + segs.map((s) => shIn(s, true)).join(' '),
    'else', '  DIR="${1:-wygenerowane}"; EXT="${2:-mp4}"; OUT="${3:-film.mp4}"', '  set -- ffmpeg -y -hide_banner ' + segs.map((s) => shIn(s, false)).join(' '), 'fi',
    '"$@" -filter_complex_script sklej-graf.txt -map "[v]" ' + codec + ' "$OUT"', __('echo "Gotowe: $OUT"'), ''].join('\n');
  const bat = ['@echo off', __('rem Sklejanie wygenerowanych odcinkow w jeden film (ffmpeg). Uzycie: sklej.bat [katalog [rozszerzenie [plik_wyjsciowy]]]'),
    'rem   domyslnie: katalog "wygenerowane", pliki wygenerowane\\' + name(segs[0]) + '.mp4 ..., wynik film.mp4;  sklej.bat --test  skleja rgb.webm z tej paczki do test-rgb.mp4',
    'setlocal', 'cd /d "%~dp0"', 'set DIR=%~1', 'set EXT=%~2', 'set OUT=%~3', 'if "%DIR%"=="--test" goto test',
    'if "%DIR%"=="" set DIR=wygenerowane', 'if "%EXT%"=="" set EXT=mp4', 'if "%OUT%"=="" set OUT=film.mp4',
    'ffmpeg -y -hide_banner ' + segs.map((s) => batIn(s, false)).join(' ') + ' -filter_complex_script sklej-graf.txt -map "[v]" ' + codec + ' "%OUT%"', 'goto end', ':test',
    'ffmpeg -y -hide_banner ' + segs.map((s) => batIn(s, true)).join(' ') + ' -filter_complex_script sklej-graf.txt -map "[v]" ' + codec + ' test-rgb.mp4', ':end', __('echo Gotowe'), ''].join('\r\n');
  return { 'sklej.sh': sh, 'sklej.bat': bat, 'sklej-graf.txt': stitchGraph(plan) };
}

// ---------- fakty z klipu (do opisu sceny) ----------
// R: replay.mjs. Co robi statek w tym fragmencie: prędkość, zwrot, czy holowniki pracują (widoczne i z nastawą), czy są liny cumownicze.
export function clipFacts(R, rec, times) {
  const p = {}, n = times.length; let sum = 0, vmax = 0, tb = 0, ts = 0, pull = 0, astern = 0, lines = 0;
  let psi0 = null, psi1 = 0, turn = 0;
  for (let i = 0; i < n; i++) {
    R.poseAt(rec, times[i], p); const v = Math.hypot(p.u, p.v) / 0.514444; sum += v; if (v > vmax) vmax = v;
    if (p.tg[0].vis > 0.3 && Math.abs(p.tb) > 0.01) tb++;
    if (p.tg[1].vis > 0.3 && Math.abs(p.ts) > 0.01) ts++;
    if ((p.tg[0].vis > 0.3 && p.tg[0].ln > 0.5) || (p.tg[1].vis > 0.3 && p.tg[1].ln > 0.5)) pull++;
    if (p.u < -0.1) astern++;
    if (R.linesAt(rec, times[i]).length) lines++;
    if (psi0 === null) psi0 = p.psi; else { let d = p.psi - psi1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; turn += d; }
    psi1 = p.psi;
  }
  const half = n * 0.25;
  return { avgKn: n ? sum / n : 0, maxKn: vmax, tugBow: tb > half, tugStern: ts > half, tugsPull: pull > half, astern: astern > half, ropes: lines > half, turnDeg: turn * 180 / Math.PI };
}

// ---------- opis sceny po angielsku (prompt) ----------
const SHIP_EN = {
  feeder: 'a feeder container ship', ulcv: 'an ultra-large container ship', panamax: 'a Panamax container ship', vlcc: 'a VLCC crude oil tanker', ulcc: 'an ultra-large crude carrier supertanker',
  pctc: 'a car carrier (PCTC) with a tall boxy hull', lngm: 'an LNG carrier with four large white spherical Moss tanks standing above the deck and the accommodation at the stern', lngq: 'a very large membrane-type LNG carrier (Q-Flex) with a long flat cargo deck, four small tank domes and the accommodation at the stern', carrier: 'a grey aircraft carrier', carrierw: 'a very wide grey aircraft carrier with a broad flight deck', heavylift: 'a huge flat-decked heavy-lift ship with its accommodation at the bow', coaster: 'a small coastal cargo ship', kuter: 'a steel fishing trawler', kuterek: 'a small wooden fishing boat',
  motorowka: 'a small motor boat', holownik: 'a harbour tug', barka: 'an inland cargo barge',
};
const CONT = new Set(['feeder', 'ulcv', 'panamax']), TANK = new Set(['vlcc', 'ulcc']);
function loadEN(key, loading) {
  const laden = loading === 'laden';
  if (CONT.has(key)) return laden ? 'fully loaded with tall stacks of colourful containers' : 'lightly loaded with a few container stacks, riding high';
  if (TANK.has(key)) return laden ? 'deeply laden with very low freeboard' : 'in ballast, riding high with the red underwater hull showing';
  if (key === 'pctc') return laden ? 'fully loaded' : 'lightly loaded, riding high';
  if (key === 'lngq') return laden ? 'fully loaded, riding deep with a long flat deck' : 'in ballast, riding high with the red underwater hull showing';
  if (key === 'lngm') return laden ? 'fully loaded, riding deep with the four white spheres towering above the deck' : 'in ballast, riding high with the red underwater hull showing';
  if (key === 'heavylift') return laden ? 'carrying a jack-up drilling rig on deck with four raised lattice legs' : 'with an empty flat deck, riding high';
  return '';
}
const PLACE_EN = {
  cw: 'a calm training harbour basin with concrete quays', rtm: 'the Port of Rotterdam, the Netherlands, with huge container terminals and cranes along the river', ham: 'the Port of Hamburg on the River Elbe, Germany, with container cranes and brick warehouses',
  gdn: 'the deep-water terminals of Gdańsk (Port Północny) on the Baltic Sea, Poland', gdy: 'the Port of Gdynia, Poland, with a long breakwater, container terminal and the Baltic Sea', alg: 'Algeciras Bay, Spain, with the Rock of Gibraltar in the hazy distance',
  pir: 'the Port of Piraeus, Greece, with breakwaters and hills of Athens behind', psd: 'Port Said at the northern entrance of the Suez Canal, Egypt, with a flat desert shoreline', suz: 'Port Tewfik at the southern end of the Suez Canal, Egypt, with arid desert hills',
  sin: 'the Pasir Panjang container terminal in Singapore, with many ships at anchor in a tropical haze', sha: 'the Yangshan deep-water port near Shanghai, China, with giant gantry cranes', lax: 'the Port of Los Angeles, California, with container cranes and a long breakwater',
  nyc: 'Port Newark in New York Harbor, USA, with container cranes and a distant Manhattan skyline', bal: 'Balboa at the Pacific entrance of the Panama Canal, Panama, with green tropical hills', cri: 'Cristóbal at the Caribbean entrance of the Panama Canal, Panama, with tropical vegetation',
  sts: 'the Port of Santos, Brazil, an estuary with green hills and container terminals', jea: 'Jebel Ali port in Dubai, UAE, a flat sandy coast with enormous container terminals', cpt: 'Cape Town harbour, South Africa, with Table Mountain in the background', syd: 'Port Botany in Sydney, Australia',
};
const TOD_EN = { day: 'in bright daylight', dusk: 'at sunset in warm golden light', dawn: 'at dawn in soft pink light', night: 'at night, lit by bright port floodlights, with glowing red and green navigation lights and reflections on the dark water' };
const WX_EN = { clear: 'under a clear sky', overcast: 'under an overcast sky with soft diffuse light', fog: 'in thick sea mist with low visibility', rain: 'in light rain under a grey sky, decks wet and glistening' };
export const TODS = [['day', __('Dzień')], ['dusk', __('Zmierzch')], ['dawn', __('Świt')], ['night', __('Noc')]];
export const WEATHERS = [['clear', __('Pogodnie')], ['overcast', __('Pochmurno')], ['fog', __('Mgła')], ['rain', __('Deszcz')]];
const NUM_EN = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

// Skala Beauforta dla prędkości wiatru [m/s]: numer i nazwa.
const BFT = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
const BFT_NAME = ['calm', 'light air', 'light breeze', 'gentle breeze', 'moderate breeze', 'fresh breeze', 'strong breeze', 'near gale', 'gale', 'strong gale', 'storm', 'violent storm', 'hurricane'];
export function beaufort(ms) { let b = 0; while (b < BFT.length && ms >= BFT[b]) b++; return { n: b, name: BFT_NAME[b] }; }
function seaEN(ms) {
  if (ms < 1) return 'The water is calm and mirror-like.';
  if (ms < 3.4) return 'The water shows only light ripples.';
  if (ms < 8) return 'Small waves ripple across the water.';
  if (ms < 11) return 'The water is choppy with small whitecaps.';
  if (ms < 14) return 'The water is rough with breaking whitecaps and spray.';
  return 'The sea is rough with heavy spray and streaks of foam.';
}

// f: { shipKey, loading, L, port: { id, name }, sceneType ('entry' | 'exit' | 'transit' | 'wejscie' | …), missionType ('berth' | 'gate' | …), wind: [skąd°, m/s], tod, weather,
//      camera: { mode, pitchDeg }, clip: wynik clipFacts, tugs: { nF, nA } }
export function buildPrompt(f) {
  const c = f.clip || {}, key = f.shipKey, L = Math.round(f.L), loadTxt = loadEN(key, f.loading);
  const ship = (SHIP_EN[key] || 'a ship') + ' (about ' + L + ' m long)' + (loadTxt ? ', ' + loadTxt + ',' : '');
  const place = PLACE_EN[f.port.id] || ('the port of ' + f.port.name);
  const st = f.sceneType || '';
  const still = c.avgKn < 0.1;
  let act;
  if (still) act = f.missionType === 'berth' ? 'lying still alongside a quay' : 'lying nearly still in the water';
  else if (f.missionType === 'berth') act = 'slowly coming alongside a quay and berthing';
  else if (st === 'exit' || st === 'wyjscie') act = 'leaving its berth and heading out of the harbour';
  else if (st === 'transit' || f.missionType === 'gate') act = 'passing slowly through a narrow channel';
  else if (st === 'basen') act = 'turning around in the harbour basin';
  else if (st === 'entry' || st === 'wejscie') act = 'entering the harbour';
  else act = 'manoeuvring slowly in the harbour';
  if (c.astern && !still) act += ', moving astern';
  const cam = f.camera || {}, pitch = cam.pitchDeg == null ? 38 : cam.pitchDeg;
  const view = pitch >= 70 ? 'top-down aerial view' : pitch >= 25 ? 'elevated aerial drone shot' : 'low camera angle near the water';
  const move = cam.mode === 'orbit' ? 'slowly orbiting around the ship' : cam.mode === 'static' ? 'from a fixed tripod position, panning to follow the ship' : 'smoothly following the ship';
  const parts = [];
  parts.push('Photorealistic cinematic documentary footage, ' + view + ' ' + move + '.');
  parts.push(cap(ship) + ' is ' + act + ' at ' + place + ', ' + (TOD_EN[f.tod] || TOD_EN.day) + ', ' + (WX_EN[f.weather] || WX_EN.clear) + '.');
  const nT = (c.tugBow ? (f.tugs ? f.tugs.nF : 1) : 0) + (c.tugStern ? (f.tugs ? f.tugs.nA : 1) : 0);
  if (nT > 0) parts.push(cap(NUM_EN[Math.min(nT, 6)]) + ' small harbour tug' + (nT > 1 ? 's' : '') + (c.tugsPull ? ' tow' + (nT > 1 ? '' : 's') + ' the ship on lines.' : ' push' + (nT > 1 ? '' : 'es') + ' against the hull.'));
  if (c.ropes) parts.push('Mooring lines run from the ship to bollards on the quay.');
  if (!still) parts.push(f.speed >= 5 ? 'The ship glides steadily along its path with a gentle bow wave and a foamy wake.'          // film przyspieszony: prędkość z gry w węzłach nie pasuje do obrazu
    : 'The ship moves slowly (about ' + (c.avgKn < 1 ? 'half a knot' : Math.round(c.avgKn * 10) / 10 + ' knots') + ') with a gentle bow wave and a foamy wake.');
  parts.push(seaEN(f.wind ? f.wind[1] : 0));
  parts.push('Realistic water with natural reflections, sharp detail, stable camera, 4K.');
  const negative = 'cartoon, toy model, miniature, tilt-shift, low-poly, flat shading, solid-colour polygons, grid lines on the water, text, subtitles, watermark, logo, user interface, '
    + 'distorted or melting ship, extra ships, duplicated funnels, warped geometry, flickering, jitter, blurry, oversaturated';
  return { positive: parts.join(' '), negative };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- nazwy i teksty paczki ----------
export const mmss = (s) => { const t = Math.max(0, Math.round(s)); return String(Math.floor(t / 60)).padStart(2, '0') + 'm' + String(t % 60).padStart(2, '0') + 's'; };
const slug = (s) => String(s).toLowerCase().replace(/ł/g, 'l').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const packName = (f, plan) => 'kapitanat-film-' + slug(f.port.name).slice(0, 24) + '-' + f.shipKey + '-' + mmss(plan.start) + '-' + mmss(plan.end);
export const packNameSeries = (f, plan) => 'kapitanat-film-' + slug(f.port.name).slice(0, 24) + '-' + f.shipKey + '-calosc-x' + Math.round(plan.reqSpeed);

// Plik sceny (scene.json): wszystko, co gra wie o klipie. Układ świata: północ, wschód [m] w układzie portu, wysokość nad wodą [m]; kurs i kąty w stopniach.
export function sceneJson(o) {
  const { f, plan, fmt, prompt, files, cams, ship, depth, look, dark, codec, version } = o;
  return {
    format: 'kapitanat-film-package', version: 1, created: o.created, game: 'Kapitanat', build: version || null,
    clip: { width: fmt.w, height: fmt.h, fps: fmt.fps, frames: plan.frames, duration_s: +plan.dur.toFixed(3), video_codec: codec || null, look, dark_theme: !!dark,
      sim_start_s: +plan.start.toFixed(2), sim_end_s: +plan.end.toFixed(2), replay_start_s: o.relStart == null ? null : +o.relStart.toFixed(2), sim_speed: +plan.speed.toFixed(3),
      time_mapping: __('klatka i (od 0) pokazuje czas symulacji sim_start_s + i * sim_speed / fps') },
    files,
    scene: { port: { id: f.port.id, name: f.port.name }, ship: { key: f.shipKey, name: f.shipName, loading: f.loading, length_m: f.L, beam_m: f.B }, scenario: f.sceneType, mission: f.missionType,
      tugs: f.clip ? { bow: !!f.clip.tugBow, stern: !!f.clip.tugStern, pulling: !!f.clip.tugsPull } : null, mooring_lines: f.clip ? !!f.clip.ropes : null,
      wind: { from_deg: f.wind[0], speed_ms: f.wind[1], beaufort: beaufort(f.wind[1]).n }, time_of_day: f.tod, weather: f.weather, result: f.title || null },
    prompt: { positive: prompt.positive, negative: prompt.negative },
    depth: depth ? { file: files.depth || null, encoding: __('szarość: bliżej kamery = jaśniej; liniowo od near_m (biel) do far_m (czerń); tło i horyzont = czerń'), near_m: +depth.near.toFixed(2), far_m: +depth.far.toFixed(2) } : null,
    camera: { mode: o.camMode, framing_ship_width_fraction: o.fit == null ? null : o.fit, fov_vertical_deg: cams.fov, orbit_deg: o.camMode === 'orbit' ? o.orbitDeg : 0, units: 'north_m, east_m, up_m', frames: cams.poses.map((q, i) => ({ i, t: +cams.times[i].toFixed(2), pos: q.pos, target: q.target })) },
    ship_track: ship,
  };
}

export function readmeText(o) {
  const { name, plan, fmt, hasVideo, hasDepth, hasPng, codec } = o;
  const L = [];
  L.push(__('PACZKA DO FILMU: {0}', name), '');
  L.push(__('To jest krótki klip z powtórki manewru w grze Kapitanat, przygotowany jako materiał dla modelu wideo (AI), który zrobi z makiety 3D realistyczny film.'));
  L.push(__('Gra niczego nie wysyła ani nie zna żadnego modelu. Ty wybierasz, gdzie to uruchomić (własny serwer z ComfyUI albo usługa w chmurze).'), '');
  L.push(__('Klip: {0}×{1}, {2} kl./s, {3} klatek ({4} s). Pokazuje fragment manewru od {5} do {6} czasu powtórki,', fmt.w, fmt.h, fmt.fps, plan.frames, plan.dur.toFixed(2).replace('.', KAP_NUM.dec), mmss(plan.start), mmss(plan.end)));
  L.push(__('w tempie ×{0} (1 s filmu = {1} s manewru). Klatka i (od 0) pokazuje czas symulacji start + i × tempo / kl./s; dokładne czasy są w scene.json.', Math.round(plan.speed * 10) / 10, Math.round(plan.speed * 10) / 10), '');
  L.push(__('ZAWARTOŚĆ'));
  if (hasVideo) L.push(__('  rgb.webm          klip z makiety (kolory jak w grze, bez linii siatki i znaczników celu). Materiał „wideo na wideo”.'));
  if (hasDepth) L.push(__('  depth.webm        ten sam ruch jako mapa głębi: bliżej = jaśniej, tło = czerń. Do sterowania (ControlNet, VACE, IC-LoRA „depth”): model trzyma kształt i trasę statku.'));
  L.push(__('  first_frame.png   pierwsza klatka (dla trybu „obraz na wideo”).'));
  if (hasPng) L.push(__('  frames_rgb/, frames_depth/   te same klatki jako PNG (0001.png…), gdy wolisz sekwencję obrazów niż wideo.'));
  L.push(__('  prompt.txt        opis sceny po angielsku i opis negatywny (do wklejenia).'));
  L.push(__('  scene.json        dane: statek, port, wiatr, pora dnia, tor kamery i statku w każdej klatce, zakres głębi w metrach.'), '');
  L.push(__('JAK UŻYĆ (skrót; pełna instrukcja: docs/eksport-do-filmu.md w repozytorium gry)'));
  L.push(__('  1. ComfyUI (własny serwer): szablon „Wan VACE: Control Video” (albo „LTX-2: Depth to Video”, „Wan 2.2 Fun Control”). Wczytaj depth.webm jako wideo sterujące,'));
  L.push(__('     wklej prompt.txt (część pozytywna i negatywna), ustaw wymiary i liczbę klatek jak w tym klipie. Opcjonalnie rgb.webm albo wygenerowany obraz jako obraz odniesienia.'));
  L.push(__('  2. Usługi w chmurze (Runway, Luma, Kling…): zwykle potrzebują MP4. Konwersja: ffmpeg -i rgb.webm -c:v libx264 -pix_fmt yuv420p -crf 14 rgb.mp4'));
  L.push(__('     (to samo dla depth.webm). Do trybu „obraz na wideo” użyj first_frame.png i prompt.txt.'));
  L.push(__('  3. Dłuższy film: w oknie eksportu wybierz „Całość manewru” (gra sama pocina zapis na odcinki, da skrypt sklejania i instrukcję ciągłości) albo eksportuj kolejne fragmenty'));
  L.push(__('     (okno samo przesuwa początek o długość poprzedniego), wygeneruj każdy osobno i sklej. Dla ciągłości ostatnią klatkę wygenerowanego odcinka użyj jako pierwszej klatki następnego.'), '');
  L.push(__('WAŻNE: wymiary i liczba klatek mają pasować do ustawień generowania (Wan: wymiary podzielne przez 16, liczba klatek 4n+1; LTX: 32 i 8n+1).'));
  if (!hasVideo) L.push(__('Ta przeglądarka nie potrafi kodować wideo (WebCodecs), więc zamiast plików .webm są klatki PNG. Wideo złożysz tak: ffmpeg -framerate {0} -i frames_rgb/%04d.png -c:v libx264 -pix_fmt yuv420p rgb.mp4', fmt.fps));
  return L.join('\n') + '\n';
}

export function readmeSeries(o) {
  const { name, plan, fmt, hasVideo, hasDepth, hasPng, digits } = o, L = [], f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', KAP_NUM.dec), sp = f1(plan.adjusted ? plan.speed : plan.reqSpeed), O = plan.O, segs = plan.segs;
  const dn = (s) => segDirName(s.n, digits), last = segs[segs.length - 1];
  L.push(__('PACZKA DO FILMU, CAŁY MANEWR: {0}', name), '');
  L.push(__('To jest cały manewr z powtórki w grze Kapitanat, pocięty na odcinki. Modele wideo (Wan, LTX) robią za jednym razem tylko kilka sekund (tu: {0} klatek = {1} s),', fmt.frames, f1(fmt.frames / fmt.fps)));
  L.push(__('więc film powstaje w kawałkach, które na końcu sklejasz. Gra niczego nie wysyła ani nie zna żadnego modelu: sam wybierasz, gdzie to uruchomić (własny serwer z ComfyUI albo usługa w chmurze).'), '');
  L.push(__('Film: {0}×{1}, {2} kl./s, {3} klatek = {4} s. Pokazuje manewr od {5} do {6} czasu powtórki ({7} s) w tempie ×{8} (1 s filmu = {9} s manewru).', fmt.w, fmt.h, fmt.fps, plan.frames, f1(plan.dur), mmss(plan.start), mmss(plan.end), Math.round(plan.len), sp, sp));
  L.push(__('Podział: {0}{1}{2}', plan.K, plan.K === 1 ? __(' odcinek') : plan.K < 5 ? __(' odcinki') : __(' odcinków'), plan.K > 1 ? __(' (po {0} klatek{1}); każdy następny zaczyna się {2}{3} przed końcem poprzedniego (zakładka).', plan.N, last.frames !== plan.N ? __(', ostatni {0}', last.frames) : '', O, O === 1 ? __(' klatkę') : __(' klatek')) : '.'), '');
  L.push(__('ZAWARTOŚĆ'));
  L.push(__('  {0}/ … {1}/   po jednym katalogu na odcinek, w nim:', dn(segs[0]), dn(last)));
  if (hasVideo) L.push(__('      rgb.webm          klip z makiety (kolory jak w grze, bez linii siatki i znaczników celu)'));
  if (hasDepth && hasVideo) L.push(__('      depth.webm        ten sam ruch jako mapa głębi: bliżej = jaśniej, tło = czerń. Tym sterujesz modelem (ControlNet, VACE, IC-LoRA „depth”)'));
  L.push(__('      first_frame.png   pierwsza klatka odcinka'));
  L.push(__('      prompt.txt        opis sceny po angielsku (taki sam we wszystkich odcinkach, zmienia się tylko to, co się dzieje: holowniki, liny, postój)'));
  if (hasPng) L.push(__('      frames_rgb/, frames_depth/   te same klatki jako PNG (0001.png…)'));
  if (hasVideo) L.push(__('  calosc/rgb.webm{0}   cały film jednym klipem (podgląd; dla modeli, które przyjmą dłuższy klip)', hasDepth ? __(', calosc/depth.webm') : ''));
  L.push(__('  sklej.sh, sklej.bat, sklej-graf.txt   sklejanie wygenerowanych odcinków (ffmpeg)'));
  L.push(__('  prompt.txt        opis sceny dla całości (gdyby odcinki miały mieć dokładnie ten sam)'));
  L.push(__('  scene.json        dane: tabela odcinków, statek, port, wiatr, tor kamery i statku w każdej klatce, zakres głębi w metrach (jeden dla wszystkich odcinków, więc jasności się zgadzają)'), '');
  L.push(__('TABELA ODCINKÓW (klatki filmu liczone od 1, czas od początku powtórki)'));
  for (const s of segs) L.push(__('  {0}   klatki {1}–{2}   manewr {3}–{4}{5}', dn(s), s.start + 1, s.end + 1, mmss(s.t0), mmss(s.t1), s.overlapPrev ? __('   (zakładka z poprzednim: {0} kl.)', s.overlapPrev) : ''));
  L.push('', __('JAK TO ZROBIĆ (skrót; pełna instrukcja: docs/eksport-do-filmu.md w repozytorium gry)'));
  L.push(__('  1. Wszystkie odcinki generuj tak samo: ten sam model i szablon, TEN SAM seed (np. 12345), te same wymiary i liczba klatek ({0}×{1}, {2} kl.), ten sam prompt. Wtedy statek, woda i światło mają szansę wyglądać jednakowo.', fmt.w, fmt.h, plan.N));
  L.push(__('  2. Odcinek 1: wczytaj {0}/depth.webm jako wideo sterujące (ComfyUI: szablon „Wan VACE: Control Video”, „LTX-2: Depth to Video” albo „Wan 2.2 Fun Control”),', dn(segs[0])));
  L.push(__('     wklej prompt z {0}/prompt.txt i ustaw wymiary oraz liczbę klatek jak w odcinku.', dn(segs[0])));
  if (plan.K > 1) {
    const off = (O - 1) * plan.speed / plan.fps;
    L.push(__('  3. Ciągłość (odcinek 2, 3, …): kolejny odcinek ma zaczynać się tam, gdzie skończył się poprzedni.'));
    L.push(__('     a) Model z obrazem początkowym (obraz na wideo): ostatnią klatkę WYGENEROWANEGO odcinka N wstaw jako pierwszą klatkę odcinka N+1, a sterowanie weź z depth.webm odcinka N+1.{0}', O > 1 ? __(' Sterowanie N+1 zaczyna się o {0} kl. wcześniej niż ta klatka{1}.', O - 1, off > 3 ? __(' (to ok. {0} s manewru; przy tym tempie może być widoczne, wtedy wybierz zakładkę 1 klatka)', f1(off)) : off > 0.05 ? __(' (to ok. {0} s manewru; zwykle niewidoczne)', f1(off)) : '') : __(' Przy zakładce 1 klatka ta ostatnia klatka dokładnie odpowiada pierwszej klatce sterowania.')));
    if (O > 1) L.push(__('        Chcesz zgodności co do klatki? Wyeksportuj ponownie z zakładką 1 klatka: ostatnia klatka odcinka N jest wtedy pierwszą klatką sterowania N+1.'));
    L.push(__('     b) Model, który przyjmuje kilka klatek początkowych (np. VACE „extend”, LTX z kilkoma klatkami): wstaw ostatnie {0} kl. odcinka N jako pierwsze {1} kl. odcinka N+1; te klatki pokazują dokładnie te same chwile co sterowanie.', O, O));
    L.push(__('  4. Sklejanie: zapisz wygenerowane odcinki jako wygenerowane/{0}.mp4, {1}.mp4, … i uruchom ./sklej.sh (Linux, macOS, Git Bash) albo sklej.bat (Windows). Potrzebny jest ffmpeg.', dn(segs[0]), dn(segs[1] || segs[0])));
    L.push(__('     Skrypt przenika zakładkę (xfade), wyrównuje rozmiar i tempo (jeśli model dał inne wymiary, skaluje do {0}×{1}) i zapisuje film.mp4 ({2} klatek).', fmt.w, fmt.h, plan.frames));
    if (hasVideo) L.push(__('     Sprawdzenie bez modelu: ./sklej.sh --test skleja klipy rgb.webm z tej paczki do test-rgb.mp4 i powinien dać {0} klatek, jak calosc/rgb.webm.', plan.frames));
    L.push(__('  5. Usługi w chmurze zwykle chcą MP4: ffmpeg -i {0}/depth.webm -c:v libx264 -pix_fmt yuv420p -crf 14 {1}/depth.mp4 (to samo dla pozostałych odcinków i dla rgb.webm).', dn(segs[0]), dn(segs[0])));
  } else {
    L.push(__('  3. Cały manewr mieści się w jednym odcinku, więc nic nie trzeba sklejać.'));
    L.push(__('  4. Usługi w chmurze zwykle chcą MP4: ffmpeg -i {0}/depth.webm -c:v libx264 -pix_fmt yuv420p -crf 14 {1}/depth.mp4', dn(segs[0]), dn(segs[0])));
  }
  L.push('', __('UWAGI'));
  L.push(__('  - Tempo ×{0}: statek na filmie płynie {1} razy szybciej niż w rzeczywistości, jak na filmach szkoleniowych. Wodę, fale i światło maluje model.', sp, sp));
  L.push(__('  - Pracy jest {0} × generowanie odcinka (czas jednego zależy od Twojego GPU i modelu). Najpierw sprawdź na jednym odcinku, czy wygląd Ci odpowiada.', plan.K));
  L.push(__('  - WAŻNE: wymiary i liczba klatek mają pasować do ustawień generowania (Wan: wymiary podzielne przez 16, liczba klatek 4n+1; LTX: 32 i 8n+1).'));
  if (!hasVideo) L.push(__('  - Ta przeglądarka nie potrafi kodować wideo (WebCodecs), więc zamiast plików .webm są klatki PNG w katalogach odcinków (np. ffmpeg -framerate {0} -i {1}/frames_depth/%04d.png -c:v libx264 -pix_fmt yuv420p depth.mp4). Tryb sklej.sh --test jest wtedy niedostępny.', fmt.fps, dn(segs[0])));
  return L.join('\n') + '\n';
}

export function promptText(prompt, fmt, plan) {
  return 'PROMPT (English)\n' + prompt.positive + '\n\nNEGATIVE PROMPT\n' + prompt.negative + '\n\nSETTINGS\n' + fmt.w + 'x' + fmt.h + ', ' + fmt.fps + ' fps, ' + plan.frames + ' frames (' + plan.dur.toFixed(2) + ' s)\n';
}

// ---------- kodowanie wideo (WebCodecs) ----------
export async function webmCodec(w, h, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of ['vp09.00.40.08', 'vp8']) {
    try { const r = await VideoEncoder.isConfigSupported({ codec, width: w, height: h, bitrate, framerate: fps }); if (r && r.supported) return codec; } catch (e) { /* następny kodek */ }
  }
  return null;
}
// Odbiornik klatek: add(canvas, i) koduje klatkę i (timestamp i/fps), finish() zwraca gotowy plik WebM.
export function videoSink(codec, w, h, fps, bitrate) {
  const chunks = []; let err = null; const kf = Math.max(8, Math.round(fps * 1.5));
  const enc = new VideoEncoder({ output: (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push({ ts: c.timestamp, key: c.type === 'key', data: d }); }, error: (e) => { err = e; } });
  enc.configure({ codec, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality' });
  return {
    async add(canvas, i) {
      if (err) throw err;
      const fr = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(fr, { keyFrame: i % kf === 0 }); fr.close();
      if (enc.encodeQueueSize > 6) await new Promise((r) => enc.addEventListener('dequeue', r, { once: true }));
    },
    async finish() { await enc.flush(); enc.close(); if (err) throw err; return webmMux({ w, h, codec: codec.startsWith('vp09') ? 'V_VP9' : 'V_VP8', fps, chunks }); },
    abort() { try { enc.close(); } catch (e) { /* już zamknięty */ } },
  };
}
const yieldUi = () => new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => { ch.port1.close(); r(); }; ch.port2.postMessage(0); });   // nie dławi się w karcie w tle jak setTimeout
const pngOf = (cv) => new Promise((res, rej) => cv.toBlob((b) => { if (b) b.arrayBuffer().then((a) => res(new Uint8Array(a))); else rej(new Error(__('PNG: brak danych'))); }, 'image/png'));
const pad4 = (i) => String(i).padStart(4, '0');

// Oszacowanie rozmiaru paczki [bajty] do pokazania przed startem.
export function estimateSize(fmt, { depth, png }) {
  const bps = fmt.w * fmt.h * fmt.fps * 0.8, vid = bps * (fmt.frames / fmt.fps) / 8, pngs = fmt.w * fmt.h * 0.45 * fmt.frames;
  return Math.round(vid * (depth ? 2 : 1) + (png ? pngs * (depth ? 2 : 1) : 0) + 60 * 1024);
}

// To samo dla całości: odcinki (z zakładkami kodowanymi dwa razy) plus cały film jednym klipem.
export function estimateSeries(plan, fmt, { depth, png }) {
  const per = fmt.w * fmt.h * 0.1, segF = plan.segs.reduce((a, s) => a + s.frames, 0), d = depth ? 2 : 1;
  return Math.round(per * (segF + plan.frames) * d + (png ? fmt.w * fmt.h * 0.45 * segF * d : 0) + (120 + 4 * plan.K) * 1024);
}

// ---------- potok: render klatek → kodowanie → ZIP ----------
// o: { ctl (replay3d), R (replay.mjs), rec, fmt, plan, camMode, orbitDeg, depth, png, f (opis do promptu), look, dark, version,
//      css (kolory motywu pasujące do pory dnia, rpCssFor), mk() → canvas, progress(done, total), cancelled() → bool, now }
// Zwraca { name, zip (Uint8Array), files, scene, codec }. Rzuca Error('cancelled') po przerwaniu.
export async function buildPackage(o) {
  const { ctl, R, rec, fmt, plan, f } = o, { w, h } = fmt, N = plan.frames, camMode = o.camMode || 'follow', orbitDeg = o.orbitDeg == null ? 60 : o.orbitDeg;
  const mk = o.mk || (() => document.createElement('canvas')), progress = o.progress || (() => {}), cancelled = o.cancelled || (() => false);
  const wantDepth = o.depth !== false, bitrate = Math.max(2e6, Math.min(40e6, Math.round(w * h * fmt.fps * 0.8)));
  const codec = await webmCodec(w, h, fmt.fps, bitrate), wantPng = !!o.png || !codec;
  const ss = w * h <= 1100000 ? 2 : 1;                                     // rysowanie w podwójnej rozdzielczości i zmniejszanie: gładkie krawędzie także tam, gdzie brak antyaliasingu
  const times = frameTimes(plan), clip = clipFacts(R, rec, times);
  const rel0 = R.recStart(rec), planRel = { ...plan, start: plan.start - rel0, end: plan.end - rel0 };          // czasy w nazwie i instrukcji liczone od początku powtórki, jak na jej osi czasu
  const name = packName(f, planRel), dir = name + '/', files = [];
  const mkc = () => { const c = mk(); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return { c, g }; };
  const A = mkc(), B = wantDepth ? mkc() : null, gl = ctl.renderer.domElement;
  const vA = codec ? videoSink(codec, w, h, fmt.fps, bitrate) : null, vB = codec && wantDepth ? videoSink(codec, w, h, fmt.fps, bitrate) : null;
  let ep = null, first = null; const track = [];
  const night = f.tod === 'night';                                         // „noc” w oknie eksportu = ciemna paleta sceny (bez względu na motyw gry)
  ctl.exportBegin({ w, h, ss, dark: night, css: o.css });
  try {
    ep = ctl.exportPlan(times, { mode: camMode, orbitRad: orbitDeg * Math.PI / 180, fit: o.fit == null ? null : o.fit });
    const p = {};
    for (let i = 0; i < N; i++) {
      if (cancelled()) throw new Error('cancelled');
      ctl.exportFrame({ t: times[i], pose: ep.poses[i], pass: 'rgb' });
      A.g.drawImage(gl, 0, 0, w * ss, h * ss, 0, 0, w, h);
      if (wantDepth) { ctl.exportFrame({ t: times[i], pose: ep.poses[i], pass: 'depth', near: ep.near, far: ep.far }); B.g.drawImage(gl, 0, 0, w * ss, h * ss, 0, 0, w, h); }
      R.poseAt(rec, times[i], p);
      track.push({ i, t: +times[i].toFixed(2), north_m: +p.x.toFixed(2), east_m: +p.y.toFixed(2), heading_deg: +(((p.psi * 180 / Math.PI) % 360 + 360) % 360).toFixed(1), speed_kn: +(Math.hypot(p.u, p.v) / 0.514444).toFixed(2), rudder_deg: +(p.rud * 180 / Math.PI).toFixed(1), engine: +p.nu.toFixed(2) });
      if (vA) { await vA.add(A.c, i); if (vB) await vB.add(B.c, i); }
      if (i === 0) first = await pngOf(A.c);
      if (wantPng) { files.push({ name: dir + 'frames_rgb/' + pad4(i + 1) + '.png', data: await pngOf(A.c) }); if (wantDepth) files.push({ name: dir + 'frames_depth/' + pad4(i + 1) + '.png', data: await pngOf(B.c) }); }
      progress(i + 1, N);
      await yieldUi();
    }
  } catch (e) { if (vA) vA.abort(); if (vB) vB.abort(); throw e; } finally { ctl.exportEnd(); }
  const out = [];
  const names = { rgb: null, depth: null };
  if (vA) { out.push({ name: dir + 'rgb.webm', data: await vA.finish() }); names.rgb = 'rgb.webm'; }
  if (vB) { out.push({ name: dir + 'depth.webm', data: await vB.finish() }); names.depth = 'depth.webm'; }
  out.push({ name: dir + 'first_frame.png', data: first }, ...files);
  const ff = { ...f, clip, speed: plan.speed }, prompt = buildPrompt({ ...ff, camera: { mode: camMode, pitchDeg: ctl.cam.pitch * 180 / Math.PI } });
  const info = { rgb: names.rgb, depth: names.depth, first_frame: 'first_frame.png', prompt: 'prompt.txt', scene: 'scene.json', frames_rgb: wantPng ? 'frames_rgb/' : null, frames_depth: wantPng && wantDepth ? 'frames_depth/' : null };
  const scene = sceneJson({ f: ff, plan, fmt, prompt, files: info, cams: { poses: ep.poses.map((q) => ({ pos: [+(-q.pos[2]).toFixed(2), +q.pos[0].toFixed(2), +q.pos[1].toFixed(2)], target: [+(-q.target[2]).toFixed(2), +q.target[0].toFixed(2), +q.target[1].toFixed(2)] })), times, fov: ep.fov },
    ship: track, depth: wantDepth ? { near: ep.near, far: ep.far, file: names.depth } : null, look: o.look, dark: night, codec, camMode, orbitDeg, relStart: plan.start - rel0, version: o.version, fit: o.fit == null ? null : o.fit, created: (o.now || new Date()).toISOString() });
  out.push({ name: dir + 'prompt.txt', data: TE.encode(promptText(prompt, fmt, plan)) }, { name: dir + 'scene.json', data: TE.encode(JSON.stringify(scene, null, 1)) },
    { name: dir + 'README.txt', data: TE.encode(readmeText({ name, plan: planRel, fmt, hasVideo: !!codec, hasDepth: wantDepth, hasPng: wantPng, codec })) });
  return { name, zip: zipStore(out, o.now || new Date()), files: out.map((x) => x.name), scene, codec, prompt };
}

// ---------- potok całości: odcinki → ZIP ----------
// Każdą klatkę filmu rysujemy raz (kolor i głębia) i kodujemy do wszystkich odcinków, w których leży (zakładki), oraz do klipu całości. Kamera i zakres głębi są liczone raz dla całego filmu,
// więc odcinki mają jednakowe jasności głębi. Gotowe pliki odkładamy do Blobów od razu po odcinku, a ZIP składa się z kawałków, więc długi manewr nie wymaga jednego wielkiego bufora.
// o: jak w buildPackage, ale `plan` z planSeries; progress(done, total, nrOdcinka). Zwraca { name, blob, size, files, scene, codec, prompt, segments }.
export async function buildSeries(o) {
  const { ctl, R, rec, fmt, plan, f } = o, { w, h } = fmt, F = plan.frames, camMode = o.camMode || 'follow', orbitDeg = o.orbitDeg == null ? 60 : o.orbitDeg;
  const mk = o.mk || (() => document.createElement('canvas')), progress = o.progress || (() => {}), cancelled = o.cancelled || (() => false);
  const wantDepth = o.depth !== false, bitrate = Math.max(2e6, Math.min(40e6, Math.round(w * h * fmt.fps * 0.8)));
  const codec = await webmCodec(w, h, fmt.fps, bitrate), wantPng = !!o.png || !codec, ss = w * h <= 1100000 ? 2 : 1;
  const times = frameTimes(plan), rel0 = R.recStart(rec), planRel = { ...plan, start: plan.start - rel0, end: plan.end - rel0, segs: plan.segs.map((s) => ({ ...s, t0: s.t0 - rel0, t1: s.t1 - rel0 })) };
  const name = packNameSeries(f, plan), dir = name + '/', digits = segDigits(plan), dn = (s) => segDirName(s.n, digits) + '/';
  const mkc = () => { const c = mk(); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return { c, g }; };
  const A = mkc(), B = wantDepth ? mkc() : null, gl = ctl.renderer.domElement, t0perf = performance.now();
  const entry = (nm, data) => ({ name: nm, blob: new Blob([data]), size: data.length, crc: crc32(data) });
  const segFacts = plan.segs.map((s) => clipFacts(R, rec, times.subarray(s.start, s.start + s.frames))), clip = clipFacts(R, rec, times);
  const sinks = [], mkSink = () => { const k = codec ? videoSink(codec, w, h, fmt.fps, bitrate) : null; if (k) sinks.push(k); return k; };
  const wA = mkSink(), wB = wantDepth ? mkSink() : null;
  const S = plan.segs.map((s) => ({ s, a: null, b: null })), body = [], track = [], p = {};
  let ep = null; const night = f.tod === 'night';
  ctl.exportBegin({ w, h, ss, dark: night, css: o.css });
  try {
    ep = ctl.exportPlan(times, { mode: camMode, orbitRad: orbitDeg * Math.PI / 180, fit: o.fit == null ? null : o.fit });
    for (let i = 0; i < F; i++) {
      if (cancelled()) throw new Error('cancelled');
      ctl.exportFrame({ t: times[i], pose: ep.poses[i], pass: 'rgb' });
      A.g.drawImage(gl, 0, 0, w * ss, h * ss, 0, 0, w, h);
      if (wantDepth) { ctl.exportFrame({ t: times[i], pose: ep.poses[i], pass: 'depth', near: ep.near, far: ep.far }); B.g.drawImage(gl, 0, 0, w * ss, h * ss, 0, 0, w, h); }
      R.poseAt(rec, times[i], p);
      track.push({ i, t: +times[i].toFixed(2), north_m: +p.x.toFixed(2), east_m: +p.y.toFixed(2), heading_deg: +(((p.psi * 180 / Math.PI) % 360 + 360) % 360).toFixed(1), speed_kn: +(Math.hypot(p.u, p.v) / 0.514444).toFixed(2), rudder_deg: +(p.rud * 180 / Math.PI).toFixed(1), engine: +p.nu.toFixed(2) });
      const act = S.filter((q) => i >= q.s.start && i <= q.s.end);
      let pa = null, pb = null;
      const getA = async () => pa || (pa = await pngOf(A.c)), getB = async () => pb || (pb = await pngOf(B.c));
      for (const q of act) {
        const j = i - q.s.start, d = dn(q.s);
        if (j === 0) { q.a = mkSink(); q.b = wantDepth ? mkSink() : null; body.push(entry(d + 'first_frame.png', await getA())); }
        if (q.a) { await q.a.add(A.c, j); if (q.b) await q.b.add(B.c, j); }
        if (wantPng) { body.push(entry(d + 'frames_rgb/' + pad4(j + 1) + '.png', await getA())); if (wantDepth) body.push(entry(d + 'frames_depth/' + pad4(j + 1) + '.png', await getB())); }
      }
      if (wA) { await wA.add(A.c, i); if (wB) await wB.add(B.c, i); }
      for (const q of act) if (i === q.s.end) {                                                // odcinek skończony: zamknij pliki i odłóż do Blobów
        if (q.a) body.push(entry(dn(q.s) + 'rgb.webm', await q.a.finish())); if (q.b) body.push(entry(dn(q.s) + 'depth.webm', await q.b.finish()));
      }
      progress(i + 1, F, act.length ? act[act.length - 1].s.n : plan.K);
      await yieldUi();
    }
  } catch (e) { for (const k of sinks) k.abort(); throw e; } finally { ctl.exportEnd(); }
  const head = [];
  if (wA) head.push(entry(dir + 'calosc/rgb.webm', await wA.finish())); if (wB) head.push(entry(dir + 'calosc/depth.webm', await wB.finish()));
  const camera = { mode: camMode, pitchDeg: ctl.cam.pitch * 180 / Math.PI }, ff = { ...f, clip, speed: plan.speed }, prompt = buildPrompt({ ...ff, camera });
  const segEntries = [];
  for (const q of S) {
    const sp = buildPrompt({ ...f, clip: segFacts[q.s.n - 1], speed: plan.speed, camera });
    segEntries.push({ name: dir + dn(q.s) + 'prompt.txt', data: TE.encode(promptText(sp, fmt, { frames: q.s.frames, dur: q.s.frames / fmt.fps })) });
  }
  const files = { rgb: wA ? 'calosc/rgb.webm' : null, depth: wB ? 'calosc/depth.webm' : null, first_frame: 'odcinek-NN/first_frame.png', prompt: 'prompt.txt', scene: 'scene.json', frames_rgb: wantPng ? 'odcinek-NN/frames_rgb/' : null, frames_depth: wantPng && wantDepth ? 'odcinek-NN/frames_depth/' : null };
  const scene = sceneJson({ f: ff, plan, fmt, prompt, files, cams: { poses: ep.poses.map((q) => ({ pos: [+(-q.pos[2]).toFixed(2), +q.pos[0].toFixed(2), +q.pos[1].toFixed(2)], target: [+(-q.target[2]).toFixed(2), +q.target[0].toFixed(2), +q.target[1].toFixed(2)] })), times, fov: ep.fov },
    ship: track, depth: wantDepth ? { near: ep.near, far: ep.far, file: files.depth } : null, look: o.look, dark: night, codec, camMode, orbitDeg, relStart: plan.start - rel0, version: o.version, fit: o.fit == null ? null : o.fit, created: (o.now || new Date()).toISOString() });
  scene.series = { segments: planRel.segs.map((s) => ({ n: s.n, dir: segDirName(s.n, digits), film_frame_first: s.start, film_frame_last: s.end, frames: s.frames, overlap_with_previous_frames: s.overlapPrev,
      sim_start_s: +(s.t0 + rel0).toFixed(2), sim_end_s: +(s.t1 + rel0).toFixed(2), replay_start_s: +s.t0.toFixed(2), replay_end_s: +s.t1.toFixed(2), files: { rgb: codec ? 'rgb.webm' : null, depth: codec && wantDepth ? 'depth.webm' : null, first_frame: 'first_frame.png', prompt: 'prompt.txt' } })),
    segment_frames: plan.N, overlap_frames: plan.O, total_film_frames: F, requested_speed: plan.reqSpeed, effective_speed: +plan.speed.toFixed(4),
    stitch: { script_sh: 'sklej.sh', script_bat: 'sklej.bat', filter_graph: 'sklej-graf.txt', method: __('xfade: przesunięcie = film_frame_first / fps, czas przenikania = overlap_with_previous_frames / fps') } };
  const top = [{ name: dir + 'README.txt', data: TE.encode(readmeSeries({ name, plan: planRel, fmt, hasVideo: !!codec, hasDepth: wantDepth, hasPng: wantPng, digits })) },
    { name: dir + 'prompt.txt', data: TE.encode(promptText(prompt, fmt, { frames: F, dur: plan.dur })) }, { name: dir + 'scene.json', data: TE.encode(JSON.stringify(scene, null, 1)) },
    ...Object.entries(stitchFiles(plan)).map(([k, v]) => ({ name: dir + k, data: TE.encode(v) }))];
  const all = [...top, ...head, ...body.map((e) => ({ ...e, name: dir + e.name })), ...segEntries];
  const z = zipParts(all, o.now || new Date());
  return { name, blob: new Blob(z.parts, { type: 'application/zip' }), size: z.size, files: all.map((x) => x.name), scene, codec, prompt, segments: plan.K, ms: performance.now() - t0perf };
}
