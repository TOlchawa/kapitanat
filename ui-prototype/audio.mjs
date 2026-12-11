// Dźwięk w grze (2026-12-11): silnik od obrotów, fale i wiatr, mewy, holowniki i silniki innych statków. Gra mówi tylko w tempie ×1 (przy pauzie, przyspieszeniu czasu,
// mapie świata i powtórce 3D wszystko cichnie), bo przyspieszony silnik i fale nie brzmiałyby realistycznie.
// Moduł ma dwie części. 1) Czyste funkcje zamieniające stan gry na nastawy dźwięku (testy: `node audio.test.mjs`). 2) `createSound`: graf Web Audio
// z pętlami z folderu audio/ (osadzone w grze jako base64, dekodowane dopiero po pierwszym kliknięciu albo klawiszu, bo przeglądarki nie pozwalają grać wcześniej).
// Źródła i licencje próbek: audio/LICENCJE.md (wszystkie CC0).

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

// Domyślny mikser (0…1): ogólna głośność i szyny. Gracz ustawia je suwakami (zapis w localStorage `kap.sound`).
export const VOL = { master: 0.6, engine: 1, sea: 0.8, gulls: 0.8, tugs: 0.9, npc: 0.7 };
export const BUS_GAIN = { engine: 0.9, sea: 0.8, gulls: 1, tugs: 0.8, npc: 0.6 };      // stałe wyrównanie poziomów szyn (pętle mają RMS −20…−22 dBFS)
export const SOUND_NAMES = ['silnik', 'silnik-puls', 'fale', 'mewa1', 'mewa2', 'mewa3', 'mewa4', 'mewa5', 'mewa6', 'mewa7', 'mewa-duza1', 'mewa-duza2'];

// Wysokość tonu silnika od wielkości statku: pętla `silnik` pochodzi z promu ok. 150 m. Mniejsze jednostki mają szybsze, wyższe silniki, większe niższe.
export const shipPitch = (L) => clamp(Math.pow(150 / Math.max(L, 4), 0.22), 0.8, 1.9);

// Silnik statku gracza. nu = obroty śruby względem pełnych (−1…1, wartość z fizyki, więc zmienia się płynnie z czasem rozruchu), L = długość statku [m].
// Na mostku dużego statku słychać głównie niski pomruk (dolnoprzepustowy), który otwiera się wraz z mocą; mała jednostka ma silnik tuż za plecami.
// Maszyna stoi: zostaje cichy szum agregatów (gain 0,10). `puls` to druga pętla, uderzenia cylindrów, wchodzi dopiero przy mocy.
export function engineMix(nu, L) {
  const a = clamp(Math.abs(nu)), run = a > 0.02, small = L < 40;
  const rpm = run ? 0.38 + 0.62 * a : 0.3;
  const rate = shipPitch(L) * (0.62 + 0.55 * rpm);
  return {
    gain: 0.10 + 0.9 * Math.pow(a, 0.75),
    rate,
    lp: (small ? 1600 : 420) + (small ? 2200 : 1500) * a,
    pulse: 0.85 * Math.pow(a, 1.3),
    pulseRate: rate * 0.92,
  };
}

// Fale i woda. speed = prędkość statku [m/s], wind = wiatr przy statku [m/s], shore = odległość do najbliższego lądu [m] (null: brak lądu w zasięgu).
// Pętla `fale` to przybój, więc na pełnym morzu gra przyciszona i przefiltrowana (plusk kadłuba), a przy brzegu (do 500 m) odsłania się.
export function seaMix(speed, wind, shore) {
  const wash = smooth((speed - 0.5) / 8), sea = clamp(wind / 16), surf = shore == null ? 0 : Math.pow(clamp(1 - shore / 500), 1.5);
  return {
    gain: clamp(0.06 + 0.5 * wash + 0.28 * sea + 0.55 * surf),
    lp: 700 + 7000 * clamp(0.55 * wash + 0.45 * sea + 0.7 * surf),
    rate: 1,
  };
}

// Wiatr: szum filtrowany pasmowo, głośniejszy i wyższy z siłą wiatru; wiatr poniżej ok. 2 m/s jest bezgłośny.
export function windMix(wind) {
  return { gain: 0.55 * smooth((wind - 2) / 16), freq: 250 + 35 * wind };
}

// Holownik (jeden rząd: dziób albo rufa). vis = widoczność z tugs.mjs (ukryty, wygaszony przy prędkości albo bez miejsca nie gra), p = nastawa gracza (−1…1, + siła w prawo),
// F = siła rzeczywista względem pełnej (z opóźnieniem fizyki), n = liczba holowników w rzędzie, dist = odległość od mostka [m]. Silnik reaguje od razu na nastawę (jak maszyna na
// rozkaz), a spieniona woda za rufą rośnie dopiero z prawdziwym uciągiem. Holownik stoi po burcie przeciwnej do siły, więc dźwięk jest z tej strony.
export function tugMix(vis, p, F, n, dist) {
  const f = clamp(Math.abs(p)), ff = clamp(Math.abs(F)), att = 1 / (1 + dist / 90), nn = Math.sqrt(Math.max(1, n));
  return {
    gain: vis * (0.12 + 0.88 * Math.pow(f, 0.85)) * nn * 0.9 * att,
    rate: 1.35 + 0.75 * f,
    lp: 900 + 2600 * f,
    pulse: vis * 0.5 * f * att * nn,
    wash: vis * Math.pow(Math.max(ff, 0.5 * f), 1.4) * 0.7 * att * nn,
    pan: f > 0.02 ? -Math.sign(p) * 0.65 : 0,
  };
}

// Inna jednostka w ruchu. d = odległość [m], brg = kierunek względem dziobu statku gracza [rad, + w prawo], L, u = prędkość [m/s], g = grupa NPC (ship, tug, fish, boat).
export function npcMix(d, brg, L, u, g) {
  if (d > 2500 || u < 0.4) return { gain: 0, rate: 1, lp: 400, pan: 0 };
  const size = clamp(Math.log10(Math.max(L, 5) / 10) / 1.8), ref = 40 + 0.9 * L;
  return {
    gain: (0.15 + 0.85 * size) * 0.6 / (1 + Math.pow(d / ref, 1.4)) * clamp(u / 3),
    rate: (g === 'ship' ? shipPitch(L) : 1.5 + 0.5 * (1 - size)) * (0.7 + 0.4 * clamp(u / 6)),
    lp: 250 + 2200 / (1 + d / 120),
    pan: Math.sin(brg) * 0.8,
  };
}

// Mewy: średni odstęp między krzykami [s]. Przy lądzie (do 3 km) co kilkanaście sekund, na pełnym morzu wcale; silny wiatr je przerzedza.
export function gullInterval(shore, wind) {
  if (shore == null || shore > 3000) return Infinity;
  const f = Math.pow(clamp(1 - shore / 3000), 1.2), w = 1 - clamp((wind - 8) / 14, 0, 0.85), lambda = 0.075 * f * w;
  return lambda > 1e-4 ? 1 / lambda : Infinity;
}

// Czy dźwięk ma grać: tylko w tempie ×1, bez pauzy, mapy świata i powtórki, gdy gracz go nie wyłączył.
export const soundGate = (snap, on) => !!(on && snap && snap.run);

// Odległość do lądu [m] z promieni w 8 kierunkach (krok `step`, zasięg `max`); isLand(n, e) to test lądu. null: ląd poza zasięgiem.
export function shoreDistance(x, y, isLand, max = 3000, step = 60) {
  let best = null;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    for (let d = step; d <= max && (best == null || d < best); d += step) if (isLand(x + c * d, y + s * d)) { best = d; break; }
  }
  return best;
}

const b64bytes = (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

// Graf Web Audio. deps: { sounds: { nazwa: base64 mp3 }, snap: () => stan z gry albo null, load: () => zapisane nastawy, save: (cfg) => void, rnd }.
// snap() zwraca { run, nu, L, speed, wind, shore, tugs: [{ vis, p, F, n, dist }], npcs: [{ d, brg, L, u, g }] }.
export function createSound(deps) {
  const { sounds = {}, snap, load = () => null, save = () => {}, rnd = Math.random } = deps;
  const saved = load() || {};
  const cfg = { on: saved.on !== false, vol: Object.assign({}, VOL, saved.vol || {}) };
  let ctx = null, ready = false, N = null, acc = 0, gullT = 6, lastGull = '', offT = 0, suspended = false;
  const bufs = {}, st = { gate: 0, engine: null, sea: null, wind: null, tugs: [], npcs: [], gulls: 0, nextGull: null };

  const ramp = (param, v, tc = 0.25) => { try { param.setTargetAtTime(v, ctx.currentTime, tc); } catch (e) { param.value = v; } };

  function noiseBuffer() {                              // szum brązowy (jak wiatr i spieniona woda), 4 s z równą mocą wtopionym szwem
    const sr = ctx.sampleRate, n = 4 * sr, m = Math.floor(0.4 * sr), raw = new Float32Array(n + m);
    let last = 0; for (let i = 0; i < raw.length; i++) { last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02; raw[i] = last * 3.5; }
    const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
    for (let i = 0; i < n; i++) out[i] = raw[i];
    for (let i = 0; i < m; i++) { const w = i / m; out[i] = raw[n + i] * Math.cos(w * Math.PI / 2) + raw[i] * Math.sin(w * Math.PI / 2); }
    return buf;
  }
  function voice(buf, bus, { pan = false, type = 'lowpass', q = 0.5 } = {}) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = 800; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g);
    let p = null; if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); g.connect(p); p.connect(bus); } else g.connect(bus);
    src.start(0, rnd() * buf.duration);
    return { src, f, g, p };
  }

  function build() {
    const master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    const an = ctx.createAnalyser(); an.fftSize = 2048;
    master.connect(comp); comp.connect(ctx.destination); comp.connect(an);
    const bus = {};
    for (const k of Object.keys(BUS_GAIN)) { bus[k] = ctx.createGain(); bus[k].gain.value = BUS_GAIN[k] * cfg.vol[k]; bus[k].connect(master); }
    const noise = noiseBuffer();
    N = {
      master, an, bus,
      eng: voice(bufs.silnik, bus.engine), pul: voice(bufs['silnik-puls'], bus.engine),
      sea: voice(bufs.fale, bus.sea), wind: voice(noise, bus.sea, { type: 'bandpass', q: 0.4 }),
      tug: [0, 1].map(() => ({ drone: voice(bufs.silnik, bus.tugs, { pan: true }), pulse: voice(bufs['silnik-puls'], bus.tugs, { pan: true }), wash: voice(noise, bus.tugs, { pan: true, type: 'bandpass', q: 0.7 }) })),
      npc: [0, 1, 2].map(() => voice(bufs.silnik, bus.npc, { pan: true })),
    };
    ready = true;
  }

  async function init() {
    const decode = (b64) => new Promise((res, rej) => { const ab = b64bytes(b64).buffer; try { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } });
    await Promise.all(Object.keys(sounds).map(async (name) => { try { bufs[name] = await decode(sounds[name]); } catch (e) { /* brak jednej próbki: gra bez niej */ } }));
    if (bufs.silnik && bufs.fale && bufs['silnik-puls']) build();
  }

  // Pierwsze kliknięcie albo klawisz (wymóg przeglądarek): tworzy kontekst i dekoduje próbki. Wołane wiele razy jest nieszkodliwe.
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended' && !suspended) ctx.resume(); return; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = null; return; }
    if (ctx.state === 'suspended') ctx.resume();
    init();
  }

  function playGull(sn) {
    const big = rnd() < 0.12, pool = big ? ['mewa-duza1', 'mewa-duza2'] : ['mewa1', 'mewa2', 'mewa3', 'mewa4', 'mewa5', 'mewa6', 'mewa7'];
    let name = pool[Math.floor(rnd() * pool.length)]; if (name === lastGull) name = pool[(pool.indexOf(name) + 1) % pool.length]; lastGull = name;
    const buf = bufs[name]; if (!buf) return;
    const q = Math.pow(rnd(), 1.6);                                   // 0 blisko, 1 daleko
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = big ? 0.88 + rnd() * 0.14 : 0.92 + rnd() * 0.18;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 - 6500 * q;
    const g = ctx.createGain(); g.gain.value = 0.9 - 0.65 * q;
    src.connect(f); f.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = (rnd() * 2 - 1) * 0.85; g.connect(p); p.connect(N.bus.gulls); } else g.connect(N.bus.gulls);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) { /* już odłączone */ } };
    src.start();
    st.gulls++;
  }

  // Wołane co klatkę z dt [s] rzeczywistego czasu. Nastawy liczy co ok. 0,08 s.
  function update(dt) {
    if (!ctx || !ready) return;
    acc += dt; if (acc < 0.08) return; const d = acc; acc = 0;
    const sn = snap(), gate = soundGate(sn, cfg.on) && !(typeof document !== 'undefined' && document.hidden);
    st.gate = gate ? 1 : 0;
    ramp(N.master.gain, gate ? cfg.vol.master : 0, gate ? 0.4 : 0.2);
    if (!gate) {                                                          // dłuższa cisza: wstrzymaj kontekst (oszczędza procesor i baterię)
      offT += d; if (offT > 4 && !suspended && ctx.state === 'running') { suspended = true; ctx.suspend(); }
      return;
    }
    offT = 0; if (suspended) { suspended = false; ctx.resume(); }
    const e = engineMix(sn.nu, sn.L);
    ramp(N.eng.g.gain, e.gain); ramp(N.eng.src.playbackRate, e.rate); ramp(N.eng.f.frequency, e.lp);
    ramp(N.pul.g.gain, e.pulse); ramp(N.pul.src.playbackRate, e.pulseRate); ramp(N.pul.f.frequency, e.lp * 1.4);
    const sea = seaMix(sn.speed, sn.wind, sn.shore);
    ramp(N.sea.g.gain, sea.gain); ramp(N.sea.f.frequency, sea.lp);
    const w = windMix(sn.wind), gust = 0.85 + 0.15 * Math.sin(ctx.currentTime * 0.37) * Math.sin(ctx.currentTime * 0.91 + 1.3);
    ramp(N.wind.g.gain, w.gain * gust, 0.6); ramp(N.wind.f.frequency, w.freq, 0.6);
    st.engine = e; st.sea = sea; st.wind = w; st.tugs = [];
    for (let i = 0; i < 2; i++) {
      const t = sn.tugs[i], v = N.tug[i]; const m = t ? tugMix(t.vis, t.p, t.F, t.n, t.dist) : { gain: 0, rate: 1, lp: 900, pulse: 0, wash: 0, pan: 0 };
      ramp(v.drone.g.gain, m.gain, 0.3); ramp(v.drone.src.playbackRate, m.rate, 0.3); ramp(v.drone.f.frequency, m.lp, 0.3);
      ramp(v.pulse.g.gain, m.pulse, 0.3); ramp(v.pulse.src.playbackRate, m.rate * 1.3, 0.3); ramp(v.pulse.f.frequency, m.lp * 1.3, 0.3);
      ramp(v.wash.g.gain, m.wash, 0.3); ramp(v.wash.f.frequency, 250 + 700 * m.wash, 0.3);
      for (const x of [v.drone, v.pulse, v.wash]) if (x.p) ramp(x.p.pan, m.pan, 0.3);
      st.tugs.push(m);
    }
    st.npcs = [];
    for (let i = 0; i < 3; i++) {
      const q = sn.npcs[i], v = N.npc[i], m = q ? npcMix(q.d, q.brg, q.L, q.u, q.g) : { gain: 0, rate: 1, lp: 400, pan: 0 };
      ramp(v.g.gain, m.gain, 0.4); ramp(v.src.playbackRate, m.rate, 0.4); ramp(v.f.frequency, m.lp, 0.4); if (v.p) ramp(v.p.pan, m.pan, 0.4);
      st.npcs.push(m);
    }
    const mean = gullInterval(sn.shore, sn.wind); st.nextGull = mean;
    if (isFinite(mean)) {
      gullT -= d;
      if (gullT <= 0) { playGull(sn); gullT = rnd() < 0.35 ? 0.4 + rnd() * 1.6 : Math.max(4, -Math.log(1 - rnd()) * mean); }   // czasem dwa krzyki z rzędu
    } else gullT = Math.max(gullT, 6);
  }

  function setOn(on) { cfg.on = !!on; save(cfg); if (cfg.on) unlock(); }
  function setVol(k, v) {
    if (!(k in cfg.vol)) return; cfg.vol[k] = clamp(v); save(cfg);
    if (N && N.bus[k]) ramp(N.bus[k].gain, BUS_GAIN[k] * cfg.vol[k], 0.1);
  }
  // Poziom wyjścia (RMS w dBFS) z analizatora: do testów i podglądu; −Infinity, gdy cisza albo brak kontekstu.
  function level() {
    if (!N) return -Infinity;
    const a = new Float32Array(N.an.fftSize); N.an.getFloatTimeDomainData(a);
    let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i];
    return 20 * Math.log10(Math.sqrt(s / a.length) + 1e-9);
  }
  // gull(): wymusza jeden krzyk mewy (do testów); buffers: ile próbek się zdekodowało.
  return { unlock, update, setOn, setVol, level, cfg, gull: () => { if (N) playGull(snap()); }, state: () => ({ ...st, ready, ctx: ctx && ctx.state, buffers: Object.keys(bufs).length, time: ctx ? ctx.currentTime : 0 }), get ready() { return ready; } };
}
