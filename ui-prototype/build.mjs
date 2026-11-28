// Składa pojedynczy plik HTML: wstawia rdzeń symulatora (sim.mjs, bez zmian poza usunięciem słowa `export`),
// kalibrację (calib_all.json), uproszczone lądy świata (world/world-land.json) i mapy portów (world/ports.json) w szablon interfejsu.
// Użycie: node build.mjs [sim.mjs] [calib_all.json] [wyjście.html] [world-land.json] [ports.json]
import fs from 'fs';
const dir = new URL('.', import.meta.url);
const simPath = process.argv[2] ?? new URL('../ship-sim-prototype/sim.mjs', dir).pathname;
const calibPath = process.argv[3] ?? new URL('../ship-sim-prototype/calib_all.json', dir).pathname;
const outPath = process.argv[4] ?? new URL('./mostek.html', dir).pathname;
const worldPath = process.argv[5] ?? new URL('./world/world-land.json', dir).pathname;
const portsPath = process.argv[6] ?? new URL('./world/ports.json', dir).pathname;
const tpl = fs.readFileSync(new URL('./template.html', dir), 'utf8');
const core = fs.readFileSync(simPath, 'utf8').replace(/^export /gm, '');
const json = (p) => JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')));
const out = tpl.replace('/*@@CORE@@*/', () => core).replace('/*@@CALIB@@*/', () => json(calibPath))
  .replace('/*@@WORLD@@*/', () => json(worldPath)).replace('/*@@PORTS@@*/', () => json(portsPath));
fs.writeFileSync(outPath, out);
console.log('zapisano', outPath, (out.length / 1024).toFixed(1) + ' KB');
