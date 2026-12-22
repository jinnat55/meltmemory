// Year-by-year steel loop. Steel made in year t stays in use for a sector's lifetime,
// returns as scrap carrying the Cu it was melted with, and picks up extra Cu in shredding.
// All numbers come from the scenario object; this file holds no data.
import { allocate, allocateMixed } from './allocate.js';

/** Discretised Weibull lifetime: share of a cohort that retires at age 1..maxAge. */
export function lifetime(mean, shape, maxAge = 150) {
  const scale = mean / gamma(1 + 1 / shape);
  const cdf = a => 1 - Math.exp(-Math.pow(a / scale, shape));
  return Array.from({ length: maxAge }, (_, k) => cdf(k + 1) - cdf(k));
}

function gamma(x) { // Lanczos approximation
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  const g = 7, p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  x -= 1; let a = p[0]; const t = x + g + 0.5;
  for (let i = 1; i < 9; i++) a += p[i] / (x + i);
  return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
}

/**
 * sc = { startYear, endYear, warmupFrom, virginCu, strategy: 'sorted'|'mixed',
 *        sectors: [{id, life:{mean,shape}, recovery, pickup}],   pickup in wt% Cu (number, or function of year)
 *        products: [{id, sector, maxCu}],
 *        demand: (productId, year) => mass }
 */
export function simulate(sc) {
  const curves = Object.fromEntries(sc.sectors.map(s => [s.id, lifetime(s.life.mean, s.life.shape)]));
  const cohorts = new Map(); // year -> {sector: {mass, copper}}
  const years = [];
  for (let year = sc.warmupFrom; year <= sc.endYear; year++) {
    const streams = sc.sectors.map(sec => {
      let mass = 0, copper = 0;
      for (const [made, bySector] of cohorts) {
        const age = year - made, c = bySector[sec.id];
        const f = curves[sec.id][age - 1];
        if (!c || !f) continue;
        mass += c.mass * f * sec.recovery;
        copper += c.copper * f * sec.recovery;
      }
      const pickup = typeof sec.pickup === 'function' ? sec.pickup(year) : sec.pickup;
      return { id: sec.id, mass, cu: mass ? copper / mass + pickup : pickup };
    });
    const products = sc.products.map(p => ({ ...p, demand: sc.demand(p.id, year) }));
    const solve = sc.strategy === 'mixed' ? allocateMixed : allocate;
    const r = solve(streams, products, sc.virginCu);
    const bySector = {};
    r.products.forEach((out, j) => {
      const sec = products[j].sector, c = (bySector[sec] ||= { mass: 0, copper: 0 });
      c.mass += products[j].demand; c.copper += products[j].demand * out.cu;
    });
    cohorts.set(year, bySector);
    if (year >= sc.startYear) {
      const supply = streams.reduce((a, s) => a + s.mass, 0);
      years.push({
        year, streams, products: r.products, flows: r.flows, supply,
        scrapUsed: r.scrapUsed, surplus: r.surplus, virgin: r.virgin,
        surplusShare: supply ? r.surplus / supply : 0,
        cuArriving: streams.reduce((a, s) => a + s.mass * s.cu, 0) / 100,
        cuTolerated: products.reduce((a, p) => a + p.demand * p.maxCu, 0) / 100,
        scrapCu: supply ? streams.reduce((a, s) => a + s.mass * s.cu, 0) / supply : 0,
      });
    }
  }
  return years;
}

/** First year in which more than `share` of the available scrap cannot be melted in tolerance. */
export const ceilingYear = (years, share = 0.01) => years.find(y => y.surplusShare > share)?.year ?? null;
