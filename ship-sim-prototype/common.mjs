import fs from 'fs';
import { SHIPS, buildShip, newState, step, openWater, KN, RHO, G } from './sim.mjs';
export const CAL = JSON.parse(fs.readFileSync(new URL('./calib_all.json', import.meta.url)));
export const getShip = (k, ld = 'laden', over = {}) => buildShip(SHIPS[k], ld, { ...CAL[k + '.' + ld], ...over });
export { SHIPS, newState, step, openWater, KN, RHO, G };
export const DEG = Math.PI / 180;
