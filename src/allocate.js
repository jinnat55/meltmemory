// Exact scrap-to-product allocation for one tramp element (copper).
// Maximise scrap melted, so that virgin iron is minimised, subject to:
//   each scrap stream is used at most once, each product takes at most its demand,
//   and each product's blended Cu stays at or below its tolerance.
// Linear program solved with a dense primal simplex. Every constraint is "<= b" with b >= 0,
// so the origin is feasible and no phase 1 is needed. Bland's rule prevents cycling.
const EPS = 1e-10;

export function simplexMax(c, A, b) {
  const n = c.length, m = b.length;
  const T = A.map((row, i) => {
    const r = new Float64Array(n + m + 1);
    r.set(row); r[n + i] = 1; r[n + m] = b[i];
    return r;
  });
  const z = new Float64Array(n + m + 1);
  for (let j = 0; j < n; j++) z[j] = -c[j];
  const basis = Array.from({ length: m }, (_, i) => n + i);
  for (;;) {
    let col = -1;
    for (let j = 0; j < n + m; j++) if (z[j] < -EPS) { col = j; break; }
    if (col < 0) break;
    let row = -1, best = Infinity;
    for (let i = 0; i < m; i++) {
      if (T[i][col] > EPS) {
        const q = T[i][n + m] / T[i][col];
        if (q < best - EPS || (Math.abs(q - best) <= EPS && basis[i] < basis[row])) { best = q; row = i; }
      }
    }
    if (row < 0) throw new Error('unbounded LP');
    const p = T[row][col];
    for (let j = 0; j <= n + m; j++) T[row][j] /= p;
    for (const r of [...T, z]) {
      if (r === T[row]) continue;
      const f = r[col];
      if (Math.abs(f) > EPS) for (let j = 0; j <= n + m; j++) r[j] -= f * T[row][j];
    }
    basis[row] = col;
  }
  const x = new Array(n).fill(0);
  basis.forEach((v, i) => { if (v < n) x[v] = Math.max(0, T[i][n + m]); });
  return { x, value: z[n + m] };
}

/**
 * streams:  [{id, mass, cu}]        cu in weight percent
 * products: [{id, demand, maxCu}]
 * virginCu: Cu in virgin iron, wt%. Must not exceed any product tolerance.
 */
export function allocate(streams, products, virginCu) {
  for (const p of products)
    if (p.maxCu < virginCu) throw new Error(`virgin iron is dirtier than the tolerance of ${p.id}`);
  const S = streams.length, P = products.length, n = S * P;
  const A = [], b = [];
  streams.forEach((s, i) => {
    const r = new Array(n).fill(0);
    for (let j = 0; j < P; j++) r[i * P + j] = 1;
    A.push(r); b.push(s.mass);
  });
  products.forEach((p, j) => {
    const mass = new Array(n).fill(0), cu = new Array(n).fill(0);
    streams.forEach((s, i) => { mass[i * P + j] = 1; cu[i * P + j] = s.cu - virginCu; });
    A.push(mass); b.push(p.demand);
    A.push(cu); b.push(p.demand * (p.maxCu - virginCu));
  });
  const { x } = simplexMax(new Array(n).fill(1), A, b);
  return summarise(streams, products, virginCu, (i, j) => x[i * P + j]);
}

/** Baseline: all scrap goes into one pile, and every product draws from that average. */
export function allocateMixed(streams, products, virginCu) {
  const total = streams.reduce((a, s) => a + s.mass, 0);
  const avg = total ? streams.reduce((a, s) => a + s.mass * s.cu, 0) / total : 0;
  // one pooled stream, then split the use back pro rata
  const pooled = allocate([{ id: 'pool', mass: total, cu: avg }], products, virginCu);
  return summarise(streams, products, virginCu,
    (i, j) => (total ? pooled.flows[0][j] * streams[i].mass / total : 0));
}

function summarise(streams, products, virginCu, flow) {
  const flows = streams.map((_, i) => products.map((_, j) => flow(i, j)));
  const out = products.map((p, j) => {
    const scrap = streams.reduce((a, _, i) => a + flows[i][j], 0);
    const virgin = Math.max(0, p.demand - scrap);
    const copper = streams.reduce((a, s, i) => a + flows[i][j] * s.cu, 0) + virgin * virginCu;
    return { id: p.id, scrap, virgin, cu: p.demand ? copper / p.demand : virginCu };
  });
  const scrapUsed = out.reduce((a, p) => a + p.scrap, 0);
  const scrapTotal = streams.reduce((a, s) => a + s.mass, 0);
  return { flows, products: out, scrapUsed, surplus: Math.max(0, scrapTotal - scrapUsed),
           virgin: out.reduce((a, p) => a + p.virgin, 0) };
}
