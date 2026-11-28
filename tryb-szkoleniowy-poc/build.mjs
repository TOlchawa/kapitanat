// Składa pojedynczy plik HTML: wstawia rdzeń symulatora (sim.mjs, bez zmian poza usunięciem słowa `export`)
// oraz kalibrację (calib_all.json) w szablon interfejsu.
import fs from 'fs';
const dir = new URL('.', import.meta.url);
const simPath = process.argv[2] ?? new URL('../ship-sim-prototype/sim.mjs', dir).pathname;
const calibPath = process.argv[3] ?? new URL('../ship-sim-prototype/calib_all.json', dir).pathname;
const outPath = process.argv[4] ?? new URL('./mostek.html', dir).pathname;
const tpl = fs.readFileSync(new URL('./template.html', dir), 'utf8');
const core = fs.readFileSync(simPath, 'utf8').replace(/^export /gm, '');
const calib = JSON.stringify(JSON.parse(fs.readFileSync(calibPath, 'utf8')));
const out = tpl.replace('/*@@CORE@@*/', () => core).replace('/*@@CALIB@@*/', () => calib);
fs.writeFileSync(outPath, out);
console.log('zapisano', outPath, (out.length / 1024).toFixed(1) + ' KB');
