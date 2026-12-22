import test from 'node:test';
import assert from 'node:assert/strict';
import { lifetime, simulate, ceilingYear } from '../src/loop.js';

// Toy numbers for testing the machinery only. They are not data.
const toy = (over = {}) => ({
  warmupFrom: 1950, startYear: 2000, endYear: 2080, virginCu: 0.01, strategy: 'sorted',
  sectors: [{ id: 'a', life: { mean: 20, shape: 3 }, recovery: 0.8, pickup: 0.15 }],
  products: [{ id: 'bar', sector: 'a', maxCu: 0.4 }, { id: 'sheet', sector: 'a', maxCu: 0.06 }],
  demand: (id, y) => (id === 'bar' ? 60 : 40) * (1 + Math.min(y - 1950, 80) / 80),
  ...over,
});

test('lifetime shares sum to one and have the requested mean', () => {
  const f = lifetime(40, 3);
  assert.ok(Math.abs(f.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const mean = f.reduce((a, b, i) => a + b * (i + 0.5), 0);
  assert.ok(Math.abs(mean - 40) < 0.1, String(mean));
});

test('mass and tolerance hold every year', () => {
  for (const y of simulate(toy())) {
    assert.ok(Math.abs(y.scrapUsed + y.surplus - y.supply) < 1e-6);
    assert.ok(Math.abs(y.scrapUsed + y.virgin - y.products.reduce((a, p) => a + p.scrap + p.virgin, 0)) < 1e-6);
    y.products.forEach((p, j) => assert.ok(p.cu <= [0.4, 0.06][j] + 1e-9));
  }
});

test('separate streams never melt less scrap than one mixed pile', () => {
  const a = simulate(toy()), b = simulate(toy({ strategy: 'mixed' }));
  assert.ok(a[0].scrapUsed >= b[0].scrapUsed - 1e-9);
});

test('clean sorting never reaches the ceiling earlier than dirty sorting', () => {
  const sec = p => [{ id: 'a', life: { mean: 20, shape: 3 }, recovery: 0.8, pickup: p }];
  const clean = ceilingYear(simulate(toy({ sectors: sec(0.02) }))) ?? Infinity;
  const dirty = ceilingYear(simulate(toy({ sectors: sec(0.4) }))) ?? Infinity;
  assert.ok(clean >= dirty, `${clean} vs ${dirty}`);
  assert.notEqual(dirty, Infinity);
});

test('published 2008 inputs: calibration matches scrap Cu, and total scrap is within 10% of 298 Mt', async () => {
  const { calibrate, run } = await import('../src/scenario.js');
  const { SECTORS } = await import('../src/data.js');
  const y = run({}, calibrate()).find(r => r.year === 2008);
  for (const s of SECTORS) assert.ok(Math.abs(y.streams.find(x => x.id === s.id).cu - s.cu2008) < 1e-3);
  assert.ok(Math.abs(y.supply / 298 - 1) < 0.1, String(y.supply));
});

test('moving demand away from rebar never delays the ceiling', async () => {
  const { calibrate, run } = await import('../src/scenario.js');
  const p = calibrate();
  const a = ceilingYear(run({}, p)) ?? Infinity, b = ceilingYear(run({ rebarCut: 0.8 }, p)) ?? Infinity;
  assert.ok(b <= a);
});
