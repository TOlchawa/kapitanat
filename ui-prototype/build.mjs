// Składa pojedynczy plik HTML: wstawia rdzeń symulatora (sim.mjs, bez zmian poza usunięciem słowa `export`),
// kalibrację (calib_all.json), uproszczone lądy świata (world/world-land.json) i mapy portów (world/ports.json) w szablon interfejsu.
// Dźwięk: moduł audio.mjs i próbki z folderu audio/ (base64). Dodatkowo: model prestiżu (prestige.mjs), misje (missions.mjs), rejsy (voyages.mjs), ilustracje (art.mjs), odblokowania z oknem gratulacji (unlocks.mjs) oraz powtórkę manewru (replay.mjs zapis, replay3d.mjs scena Three.js, export.mjs paczka do generowania filmu), widok 3D z mostka (bridge.mjs), każdy owinięty w funkcję, żeby nie kolidował z nazwami rdzenia, wskaźniki statków (ship-indicators.json) i miary portów (world/difficulty.json).
// Użycie: node build.mjs [sim.mjs] [calib_all.json] [wyjście.html] [world-land.json] [ports.json]
import fs from 'fs';
import { runtimeSource } from './i18n/dict.mjs';
const dir = new URL('.', import.meta.url);
const simPath = process.argv[2] ?? new URL('../ship-sim-prototype/sim.mjs', dir).pathname;
const calibPath = process.argv[3] ?? new URL('../ship-sim-prototype/calib_all.json', dir).pathname;
const outPath = process.argv[4] ?? new URL('./mostek.html', dir).pathname;
const worldPath = process.argv[5] ?? new URL('./world/world-land.json', dir).pathname;
const portsPath = process.argv[6] ?? new URL('./world/ports.json', dir).pathname;
const tpl = fs.readFileSync(new URL('./template.html', dir), 'utf8');
const core = fs.readFileSync(simPath, 'utf8').replace(/^export /gm, '');
const json = (p) => JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')));
const noPre = (src) => src.split('\n').filter((l) => !l.includes('// i18n-prelude')).join('\n');   // moduł ma linię `const __ = …` na potrzeby testów w Node; w grze `__` jest globalne (i18n/runtime.js)
const prSrc = noPre(fs.readFileSync(new URL('./prestige.mjs', dir), 'utf8'));
const prNames = [...prSrc.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
const prestige = '(() => {\n' + prSrc.replace(/^export /gm, '') + '\nreturn { ' + prNames.join(', ') + ' };\n})()';
const msSrc = noPre(fs.readFileSync(new URL('./missions.mjs', dir), 'utf8'));
const msNames = [...msSrc.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
const missions = '(() => {\n' + msSrc.replace(/^export /gm, '') + '\nreturn { ' + msNames.join(', ') + ' };\n})()';
const wrapMod = (file) => {          // moduł z `export` owinięty w funkcję zwracającą jego eksporty (brak pliku: null, żeby gałąź budowała się bez cudzych modułów)
  if (!fs.existsSync(new URL(file, dir))) return 'null';
  const src = noPre(fs.readFileSync(new URL(file, dir), 'utf8')), names = [...src.matchAll(/^export (?:const|async function|function) (\w+)/gm)].map((m) => m[1]);
  return '(() => {\n' + src.replace(/^export /gm, '') + '\nreturn { ' + names.join(', ') + ' };\n})()';
};
const sounds = () => {                // próbki dźwięku (audio/*.mp3, CC0, zob. audio/LICENCJE.md) jako base64; brak folderu = gra bez dźwięku
  const dirA = new URL('./audio/', dir), o = {};
  if (fs.existsSync(dirA)) for (const f of fs.readdirSync(dirA).sort()) if (f.endsWith('.mp3')) o[f.slice(0, -4)] = fs.readFileSync(new URL(f, dirA)).toString('base64');
  return JSON.stringify(o);
};
const out = tpl.replace('/*@@I18N@@*/', () => runtimeSource('g')).replace('/*@@CORE@@*/', () => core).replace('/*@@PRESTIGE@@*/', () => prestige).replace('/*@@MISSIONS@@*/', () => missions).replace('/*@@VOYAGES@@*/', () => wrapMod('./voyages.mjs')).replace('/*@@ART@@*/', () => wrapMod('./art.mjs'))
  .replace('/*@@UNLOCKS@@*/', () => wrapMod('./unlocks.mjs'))
  .replace('/*@@TUGS@@*/', () => wrapMod('./tugs.mjs'))
  .replace('/*@@AUDIO@@*/', () => wrapMod('./audio.mjs')).replace('/*@@SOUNDS@@*/', () => sounds())
  .replace('/*@@BRIDGE@@*/', () => wrapMod('./bridge.mjs')).replace('/*@@REPLAY@@*/', () => wrapMod('./replay.mjs')).replace('/*@@REPLAY3D@@*/', () => wrapMod('./replay3d.mjs')).replace('/*@@EXPORT@@*/', () => wrapMod('./export.mjs'))
  .replace('/*@@IND@@*/', () => json(new URL('../ship-sim-prototype/ship-indicators.json', dir).pathname)).replace('/*@@DIFF@@*/', () => json(new URL('./world/difficulty.json', dir).pathname)).replace('/*@@CALIB@@*/', () => json(calibPath))
  .replace('/*@@VESSELS@@*/', () => json(new URL('./world/vessels.json', dir).pathname)).replace('/*@@WORLD@@*/', () => json(worldPath)).replace('/*@@PORTS@@*/', () => json(portsPath));
fs.writeFileSync(outPath, out);
console.log('zapisano', outPath, (out.length / 1024).toFixed(1) + ' KB');
