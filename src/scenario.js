import { SECTORS, GRADES, MIX, CRUDE, GOODS_PER_CRUDE, DEFAULTS } from './data.js';
import { simulate } from './loop.js';

export function crude(year, growth = DEFAULTS.growth) {
  const last = CRUDE[CRUDE.length - 1];
  if (year >= last[0]) return last[1] * Math.pow(1 + growth, year - last[0]);
  const i = CRUDE.findIndex(([y]) => y > year);
  if (i <= 0) return CRUDE[0][1];
  const [y0, v0] = CRUDE[i - 1], [y1, v1] = CRUDE[i];
  return v0 + (v1 - v0) * (year - y0) / (y1 - y0);
}

/**
 * levers: pickupCut  0..1  share of shredding copper pick-up removed by better dismantling and sorting
 *         from       year the lever starts
 *         strategy   'sorted' | 'mixed'
 *         growth     demand growth per year after 2024
 *         rebarCut   0..1  share of rebar demand that has moved to structural steel by 2060
 */
export function scenario(levers = {}, pickup) {
  const { pickupCut = 0, from = 2027, strategy = 'sorted', growth = DEFAULTS.growth, virginCu = DEFAULTS.virginCu, rebarCut = 0 } = levers;
  const total2008 = SECTORS.reduce((a, s) => a + s.demand2008, 0);
  const products = SECTORS.flatMap(s => Object.entries(MIX[s.id]).map(([g, share]) =>
    ({ id: `${s.id}:${g}`, sector: s.id, grade: g, share: share * s.demand2008 / total2008, maxCu: GRADES[g].maxCu })));
  const share = Object.fromEntries(products.map(p => [p.id, p.share]));
  return {
    warmupFrom: 1900, startYear: 2000, endYear: 2100, virginCu, strategy,
    sectors: SECTORS.map(s => ({ id: s.id, life: { mean: s.life, shape: DEFAULTS.shape }, recovery: s.recovery,
      pickup: (year) => pickup[s.id] * (year >= from ? 1 - pickupCut : 1) })),
    products,
    demand: (id, year) => {
      let v = share[id];
      const moved = rebarCut * Math.min(1, Math.max(0, (year - 2024) / 36)) * (share['construction:rebar'] ?? 0);
      if (id === 'construction:rebar') v -= moved;
      if (id === 'construction:structural') v += moved;
      return v * crude(year, growth) * GOODS_PER_CRUDE;
    },
  };
}

/** Choose each sector's pick-up so that modelled 2008 scrap Cu equals the published value. */
export function calibrate() {
  const pickup = Object.fromEntries(SECTORS.map(s => [s.id, s.cu2008 / 2]));
  for (let k = 0; k < 40; k++) {
    const sc = scenario({}, pickup);
    sc.endYear = 2008;
    const y = simulate(sc).at(-1);
    let gap = 0;
    for (const s of SECTORS) {
      const d = s.cu2008 - y.streams.find(x => x.id === s.id).cu;
      pickup[s.id] = Math.max(0, pickup[s.id] + d);
      gap = Math.max(gap, Math.abs(d));
    }
    if (gap < 1e-5) break;
  }
  return pickup;
}

export const run = (levers, pickup = calibrate()) => simulate(scenario(levers, pickup));
