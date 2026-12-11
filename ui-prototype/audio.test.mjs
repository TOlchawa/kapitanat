// Testy czystych funkcji dźwięku (audio.mjs): silnik od obrotów, fale i wiatr, holowniki, inne statki, mewy, bramka tempa ×1. Uruchomienie: node audio.test.mjs
import * as A from './audio.mjs';
let n = 0;
const ok = (c, msg) => { n++; if (!c) { console.error('BŁĄD: ' + msg); process.exit(1); } };
const near = (a, b, e, msg) => ok(Math.abs(a - b) <= e, msg + ' (jest ' + a + ', oczekiwano ' + b + ' ± ' + e + ')');

// 1. wysokość tonu silnika: mały statek wyżej, duży niżej, w granicach 0,8…1,9
ok(A.shipPitch(8.5) > A.shipPitch(28) && A.shipPitch(28) > A.shipPitch(150) && A.shipPitch(150) > A.shipPitch(400), 'silnik małej jednostki jest wyższy niż dużej');
near(A.shipPitch(150), 1, 1e-9, 'prom 150 m = tony pętli'); ok(A.shipPitch(3) <= 1.9 && A.shipPitch(1000) >= 0.8, 'granice wysokości tonu');

// 2. silnik: rośnie z obrotami, stoi = tylko agregaty, wstecz brzmi jak naprzód
const e0 = A.engineMix(0, 150), e1 = A.engineMix(0.3, 150), e2 = A.engineMix(1, 150), em = A.engineMix(-1, 150);
ok(e0.gain > 0 && e0.gain < 0.15 && e0.pulse === 0, 'maszyna stoi: cichy szum agregatów, bez uderzeń');
ok(e0.gain < e1.gain && e1.gain < e2.gain && e2.gain <= 1.0001, 'głośność rośnie z obrotami');
ok(e0.rate < e1.rate && e1.rate < e2.rate, 'ton rośnie z obrotami');
ok(e0.lp < e2.lp && e2.pulse > e1.pulse, 'filtr otwiera się, a uderzenia cylindrów rosną z mocą');
near(em.gain, e2.gain, 1e-9, 'wstecz tak samo głośno jak naprzód'); near(em.rate, e2.rate, 1e-9, 'wstecz ten sam ton');
ok(A.engineMix(1, 8.5).lp > A.engineMix(1, 150).lp, 'na małej jednostce silnik jest jaśniejszy (bliżej)');
ok(A.engineMix(0.01, 150).pulse < 0.01, 'tuż nad zerem prawie bez uderzeń (płynne wejście)');

// 3. fale: rosną z prędkością, wiatrem i bliskością brzegu; na stojącym statku na pełnym morzu prawie nic
const s0 = A.seaMix(0, 0, null), s1 = A.seaMix(8, 0, null), s2 = A.seaMix(0, 14, null), s3 = A.seaMix(0, 0, 50), s4 = A.seaMix(0, 0, 600);
ok(s0.gain <= 0.07 && s1.gain > 4 * s0.gain, 'fala przy burcie rośnie z prędkością');
ok(s2.gain > s0.gain && s3.gain > s2.gain, 'wiatr i brzeg dodają fal');
near(s4.gain, s0.gain, 1e-9, 'brzeg dalej niż 500 m nie słychać'); ok(s3.lp > s0.lp, 'przy brzegu fale jaśniejsze');
ok(A.seaMix(30, 30, 0).gain <= 1, 'fale nie przekraczają 1');

// 4. wiatr: bezgłośny poniżej 2 m/s, rośnie i wyżej brzmi
ok(A.windMix(0).gain === 0 && A.windMix(2).gain === 0, 'cisza wiatru');
ok(A.windMix(10).gain > 0.1 && A.windMix(18).gain > A.windMix(10).gain && A.windMix(18).freq > A.windMix(10).freq, 'wiatr rośnie z siłą');

// 5. holowniki: ukryty nie gra, nastawa wyznacza głośność i ton od razu, woda za rufą rośnie z uciągiem, strona po burcie przeciwnej do siły, dalszy jest cichszy
const t0 = A.tugMix(0, 1, 1, 1, 30), tIdle = A.tugMix(1, 0, 0, 1, 30), tCmd = A.tugMix(1, 0.6, 0, 1, 30), tF = A.tugMix(1, 0.6, 0.6, 1, 30), tL = A.tugMix(1, -0.6, -0.6, 1, 30), tFar = A.tugMix(1, 0.6, 0.6, 1, 120);
ok(t0.gain === 0 && t0.pulse === 0 && t0.wash === 0, 'ukryty holownik milczy');
ok(tIdle.gain > 0.05 && tIdle.gain < 0.2 && tIdle.wash === 0 && tIdle.pan === 0, 'czekający holownik tylko cicho mruczy, bez wody za rufą');
near(tCmd.gain, tF.gain, 1e-9, 'silnik reaguje od razu na nastawę, nie czeka na siłę'); ok(tCmd.gain > 3 * tIdle.gain && tCmd.rate > tIdle.rate, 'po nastawie silnik jest głośniejszy i wyższy');
ok(tF.wash > tCmd.wash && tF.wash > 0.1, 'woda za rufą rośnie z rzeczywistym uciągiem');
near(tF.pan, -tL.pan, 1e-9, 'symetria stron holownika'); ok(tF.pan < 0 && tL.pan > 0, 'nastawa w prawo = holownik po lewej burcie, w lewo = po prawej');
ok(tFar.gain < tF.gain / 1.5, 'dalszy holownik jest cichszy');
ok(A.tugMix(1, 0.6, 0.6, 3, 30).gain > tF.gain, 'trzy holowniki głośniej niż jeden');
ok(A.tugMix(1, 1, 1, 3, 15).gain < 3, 'holowniki nie rosną bez końca');

// 6. inne statki: dalej = ciszej i ciemniej, stojące milczą, wielki statek głośniejszy od motorówki, strona z kierunku
const n1 = A.npcMix(200, 0.5, 200, 5, 'ship'), n2 = A.npcMix(1500, 0.5, 200, 5, 'ship'), nS = A.npcMix(200, 0.5, 200, 0.1, 'ship'), nB = A.npcMix(200, 0.5, 8, 5, 'boat');
ok(n1.gain > 5 * n2.gain && n1.lp > n2.lp, 'dalszy statek jest cichszy i ciemniejszy');
ok(nS.gain === 0 && A.npcMix(3000, 0, 200, 5, 'ship').gain === 0, 'stojący i bardzo daleki milczą');
ok(n1.gain > nB.gain, 'duży statek głośniejszy od motorówki'); ok(nB.rate > n1.rate, 'motorówka wyżej niż duży statek');
ok(A.npcMix(300, Math.PI / 2, 100, 4, 'ship').pan > 0.7 && A.npcMix(300, -Math.PI / 2, 100, 4, 'ship').pan < -0.7 && Math.abs(A.npcMix(300, 0, 100, 4, 'ship').pan) < 1e-9, 'strona z kierunku: prawa burta +, lewa −, dziób środek');

// 7. mewy: tylko przy lądzie, rzadziej przy silnym wietrze
ok(A.gullInterval(null, 0) === Infinity && A.gullInterval(3500, 0) === Infinity, 'na pełnym morzu mew nie ma');
ok(A.gullInterval(100, 0) > 10 && A.gullInterval(100, 0) < 20, 'przy brzegu krzyk co kilkanaście sekund');
ok(A.gullInterval(1500, 0) > A.gullInterval(100, 0), 'dalej od brzegu rzadziej'); ok(A.gullInterval(100, 18) > 2 * A.gullInterval(100, 0), 'silny wiatr przerzedza mewy');

// 8. bramka: tylko tempo ×1 (snap.run), tylko gdy włączony
ok(A.soundGate({ run: true }, true) === true && A.soundGate({ run: false }, true) === false && A.soundGate({ run: true }, false) === false && A.soundGate(null, true) === false, 'bramka dźwięku');

// 9. odległość do lądu: ściana 700 m na wschodzie; kierunek na ścianę znajduje ją, brak lądu daje null
const wall = (x, y) => y >= 700;
const sd = A.shoreDistance(0, 0, wall); ok(sd >= 700 && sd <= 760, 'odległość do ściany ok. 700 m (jest ' + sd + ')');
ok(A.shoreDistance(0, 0, () => false) === null, 'brak lądu = null'); ok(A.shoreDistance(0, 0, (x, y) => y >= 5000) === null, 'ląd poza zasięgiem = null');
ok(A.shoreDistance(0, 0, () => true) === 60, 'ląd tuż obok = pierwszy krok');

// 10. domyślny mikser i nazwy próbek zgadzają się z plikami w audio/
import fs from 'fs';
for (const nm of A.SOUND_NAMES) ok(fs.existsSync(new URL('./audio/' + nm + '.mp3', import.meta.url)), 'brakuje pliku audio/' + nm + '.mp3');
ok(Object.keys(A.VOL).join() === 'master,engine,sea,gulls,tugs,npc' && Object.keys(A.BUS_GAIN).join() === 'engine,sea,gulls,tugs,npc', 'szyny miksera');
console.log('audio.test.mjs: ' + n + ' sprawdzeń OK');
