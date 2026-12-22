import { calibrate, run } from './scenario.js';
import { ceilingYear } from './loop.js';
import { SECTORS, GRADES, SOURCES } from './data.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id);
const pickup = calibrate();
let years = [], grade = 'drawing', timer = null, scene = null;
try { scene = createScene($('scene')); }
catch { $('scene').textContent = '3D view is not available in this browser. All numbers below still work.'; }

const levers = () => ({
  pickupCut: +$('pickupCut').value, rebarCut: +$('rebarCut').value, growth: +$('growth').value,
  virginCu: +$('virginCu').value, strategy: document.querySelector('[name=strategy]:checked').value,
});
const pct = (x, d = 0) => `${(100 * x).toFixed(d)}%`;
const fmtCeil = y => y ?? 'after 2100';
const el = (tag, attrs = {}, text) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
};

function chart(svg, series, { max, unit, year, height, label, limits = [] }) {
  svg.replaceChildren(); svg.setAttribute('aria-label', label);
  const width = Math.max(300, Math.round(svg.parentElement.clientWidth));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const L = 44, R = width - (limits.length ? 92 : 10), T = 8, B = height - 24;
  const x = y => L + (R - L) * (y - 2000) / 100, y = v => B - (B - T) * v / max;
  for (let i = 0; i <= 4; i++) {
    const v = max * i / 4;
    svg.append(el('line', { x1: L, x2: R, y1: y(v), y2: y(v), stroke: '#262d39' }),
      el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, unit(v)));
  }
  for (let yr = 2000; yr <= 2100; yr += width < 420 ? 50 : 20) svg.append(el('text', { x: x(yr), y: height - 6, 'text-anchor': 'middle' }, yr));
  for (const l of limits) svg.append(el('line', { x1: L, x2: R, y1: y(l.v), y2: y(l.v), stroke: '#8fa6c4', 'stroke-dasharray': '5 4', opacity: 0.7 }),
    el('text', { x: R + 6, y: y(l.v) + 4 + (l.dy ?? 0) }, l.name));
  for (const s of series) {
    svg.append(el('path', { d: years.map((r, i) => `${i ? 'L' : 'M'}${x(r.year)},${y(s.get(r))}`).join(''), fill: 'none', stroke: s.color, 'stroke-width': 2.5 }));
    const r = years[year - 2000];
    svg.append(el('circle', { cx: x(year), cy: y(s.get(r)), r: 4, fill: s.color }));
  }
  svg.append(el('line', { x1: x(year), x2: x(year), y1: T, y2: B, stroke: '#eef1f6', 'stroke-dasharray': '3 4', opacity: 0.5 }));
  series.forEach((s, i) => svg.append(el('rect', { x: L + 10, y: T + 6 + i * 18, width: 14, height: 4, fill: s.color }),
    el('text', { x: L + 30, y: T + 12 + i * 18 }, s.name)));
}

function sankey(r) {
  const svg = $('sankey'); svg.replaceChildren();
  const grades = Object.keys(GRADES);
  const flow = SECTORS.map(() => grades.map(() => 0));
  const byGrade = grades.map(g => ({ scrap: 0, virgin: 0, copper: 0 }));
  r.products.forEach((p, j) => {
    const g = grades.indexOf(p.id.split(':')[1]);
    byGrade[g].scrap += p.scrap; byGrade[g].virgin += p.virgin; byGrade[g].copper += p.cu * (p.scrap + p.virgin);
    r.flows.forEach((row, i) => (flow[i][g] += row[j]));
  });
  const sources = [...r.streams.map(s => ({ name: SECTORS.find(x => x.id === s.id).name, sub: `${s.mass.toFixed(0)} Mt, ${s.cu.toFixed(2)}% Cu`, total: s.mass })),
    { name: 'Virgin iron', sub: `${r.virgin.toFixed(0)} Mt`, total: r.virgin }];
  const total = r.products.reduce((a, p) => a + p.scrap + p.virgin, 0);
  const all = sources.reduce((a, s) => a + s.total, 0);
  const k = (420 - 5 * 12) / Math.max(total, all);
  let ly = 0; const left = sources.map(s => { const o = { ...s, y: ly, at: ly }; ly += s.total * k + 12; return o; });
  let ry = 0; const right = byGrade.map((g, i) => { const t = g.scrap + g.virgin; const o = { ...g, t, y: ry, at: ry, i }; ry += t * k + 12; return o; });
  const colors = ['#8fa6c4', '#f08a4b', '#e4b24c', '#d4677f', '#4a5263'];
  const link = (i, j, mass) => {
    if (mass * k < 0.3) return;
    const a = left[i], b = right[j], h = mass * k, m = 450;
    const p = el('path', { d: `M170,${a.at}C${m},${a.at} ${m},${b.at} 730,${b.at}L730,${b.at + h}C${m},${b.at + h} ${m},${a.at + h} 170,${a.at + h}Z`, fill: colors[i], opacity: i === 4 ? 0.35 : 0.55 });
    p.append(el('title', {}, `${a.name} to ${GRADES[grades[j]].name}: ${mass.toFixed(0)} Mt`));
    svg.append(p); a.at += h; b.at += h;
  };
  right.forEach((_, j) => { flow.forEach((row, i) => link(i, j, row[j])); link(4, j, byGrade[j].virgin); });
  left.forEach((s, i) => { const h = Math.max(1, s.total * k); svg.append(el('rect', { x: 160, y: s.y, width: 10, height: h, fill: colors[i] }),
    el('text', { x: 152, y: s.y + h / 2, 'text-anchor': 'end' }, s.name), el('text', { x: 152, y: s.y + h / 2 + 14, 'text-anchor': 'end' }, s.sub)); });
  right.forEach((g, j) => { const h = Math.max(1, g.t * k); svg.append(el('rect', { x: 730, y: g.y, width: 10, height: h, fill: '#eef1f6' }),
    el('text', { x: 748, y: g.y + h / 2 + 4 }, GRADES[grades[j]].name)); });
  $('grid').innerHTML = '<tr><th>Grade</th><th>Limit, % Cu</th><th>Result, % Cu</th><th>Scrap, Mt</th><th>Virgin iron, Mt</th></tr>' +
    byGrade.map((g, j) => { const t = g.scrap + g.virgin; return `<tr><td>${GRADES[grades[j]].name}</td><td>${GRADES[grades[j]].maxCu.toFixed(2)}</td><td>${(t ? g.copper / t : 0).toFixed(3)}</td><td>${g.scrap.toFixed(0)}</td><td>${g.virgin.toFixed(0)}</td></tr>`; }).join('');
}

function draw() {
  const year = +$('year').value, r = years[year - 2000];
  document.querySelectorAll('.yr').forEach(n => (n.textContent = year));
  $('sCu').textContent = `${r.scrapCu.toFixed(2)}%`;
  $('sRoom').textContent = pct(r.cuArriving / r.cuTolerated);
  const fits = Object.values(GRADES).filter(g => r.scrapCu <= g.maxCu).length;
  $('sFit').textContent = `${fits} of ${Object.keys(GRADES).length}`;
  const c = ceilingYear(years);
  $('headline').textContent = c
    ? `With these settings, scrap starts to have nowhere to go in ${c}.`
    : 'With these settings, all scrap can still be placed until 2100, if it is sorted and diluted as the flow diagram below shows.';
  if (levers().strategy === 'mixed' && !c) $('headline').textContent = 'With these settings, one mixed pile can still be used until 2100.';
  $('headline').classList.toggle('bad', !!c);
  const limit = GRADES[grade].maxCu, over = r.scrapCu > limit;
  scene?.set(r.scrapCu, limit);
  $('verdict').textContent = over
    ? `${r.scrapCu.toFixed(2)}% Cu is above the ${limit}% limit: risk of hot cracking. It needs dilution.`
    : `${r.scrapCu.toFixed(2)}% Cu is within the ${limit}% limit.`;
  $('verdict').className = over ? 'bad' : 'ok';
  const max = Math.ceil(Math.max(...years.map(y => Math.max(y.cuTolerated, y.cuArriving))));
  chart($('chRoom'), [{ name: 'Demand can absorb', color: '#62d2a2', get: y => y.cuTolerated }, { name: 'Arriving in scrap', color: '#f08a4b', get: y => y.cuArriving }],
    { max, unit: v => v.toFixed(1), year, height: 260, label: `In ${year}, ${r.cuArriving.toFixed(2)} million tonnes of copper arrive in scrap and demand can absorb ${r.cuTolerated.toFixed(2)}.` });
  chart($('chGrade'), [{ name: 'Average scrap, % Cu', color: '#f08a4b', get: y => y.scrapCu }],
    { max: 0.5, unit: v => v.toFixed(2), year, height: 250, label: `In ${year} average scrap holds ${r.scrapCu.toFixed(2)}% copper and fits ${fits} of 5 grades undiluted.`,
      limits: [{ v: .4, name: 'Rebar' }, { v: .12, name: 'Structural', dy: -5 }, { v: .10, name: 'Commercial', dy: 1 }, { v: .07, name: 'Fine wire', dy: 1 }, { v: .06, name: 'Drawing', dy: 9 }] });
  sankey(r);
}

const CUTS = [0, 0.25, 0.5, 0.75], REBAR = [0, 0.25, 0.5, 0.75, 1];
function heat() {
  const base = levers();
  $('heat').innerHTML = `<tr><th>Less rebar demand \\ cleaner scrap</th>${CUTS.map(c => `<th>${pct(c)}</th>`).join('')}</tr>` +
    REBAR.map(rc => `<tr><th>${pct(rc)}</th>${CUTS.map(pc => {
      const y = ceilingYear(run({ ...base, rebarCut: rc, pickupCut: pc }, pickup));
      const bg = y ? `hsl(${8 + 40 * (y - 2030) / 70} 70% 34%)` : '#1f4d3c';
      return `<td><button type="button" data-r="${rc}" data-c="${pc}" style="background:${bg}">${fmtCeil(y)}</button></td>`;
    }).join('')}</tr>`).join('');
}

function recompute({ map = false } = {}) {
  $('oPickup').textContent = pct(+$('pickupCut').value);
  $('oRebar').textContent = pct(+$('rebarCut').value);
  $('oGrowth').textContent = `${pct(+$('growth').value, 2)} a year`;
  $('oVirgin').textContent = `${(+$('virginCu').value).toFixed(3)}%`;
  years = run(levers(), pickup);
  draw();
  if (map) heat();
}

$('grades').innerHTML = Object.entries(GRADES).map(([id, g]) => `<button type="button" role="radio" aria-checked="${id === grade}" data-g="${id}">${g.name} ≤ ${g.maxCu}%</button>`).join('');
$('grades').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  grade = b.dataset.g;
  $('grades').querySelectorAll('button').forEach(n => n.setAttribute('aria-checked', n === b));
  draw();
});
$('year').addEventListener('input', draw);
let rw = innerWidth;
addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; draw(); } });
for (const id of ['pickupCut', 'rebarCut']) $(id).addEventListener('input', () => recompute());
for (const id of ['growth', 'virginCu']) { $(id).addEventListener('input', () => recompute()); $(id).addEventListener('change', heat); }
document.querySelectorAll('[name=strategy]').forEach(n => n.addEventListener('change', () => recompute({ map: true })));
const PRESETS = { today: [0, 0], squeeze: [0, 0.75], fix: [0.5, 0.75] };
document.querySelector('.presets').addEventListener('click', e => {
  const p = PRESETS[e.target.dataset.p]; if (!p) return;
  [$('pickupCut').value, $('rebarCut').value] = p; recompute();
});
$('heat').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('rebarCut').value = b.dataset.r; $('pickupCut').value = b.dataset.c; recompute();
  $('model').scrollIntoView();
});
const stop = () => { clearInterval(timer); timer = null; $('play').textContent = 'Play'; };
$('play').addEventListener('click', () => {
  if (timer) return stop();
  if (+$('year').value >= 2100) $('year').value = 2000;
  $('play').textContent = 'Pause';
  timer = setInterval(() => { $('year').value = +$('year').value + 1; draw(); if (+$('year').value >= 2100) stop(); }, 120);
});

recompute({ map: true });
const y08 = run({}, pickup)[8];
$('calib').innerHTML = '<tr><th>End-of-life scrap, 2008</th><th>Published Mt</th><th>Model Mt</th><th>% Cu</th></tr>' +
  SECTORS.map(s => `<tr><td>${s.name}</td><td>${s.scrap2008}</td><td>${y08.streams.find(x => x.id === s.id).mass.toFixed(0)}</td><td>${s.cu2008} (fitted)</td></tr>`).join('') +
  `<tr><td><b>Total</b></td><td><b>${SECTORS.reduce((a, s) => a + s.scrap2008, 0)}</b></td><td><b>${y08.supply.toFixed(0)}</b></td><td></td></tr>`;
$('calibNote').textContent = 'Masses were not fitted. The total is close; the split is not: the model has too little vehicle scrap and too much goods scrap, because of its simple single-lifetime sectors.';
$('totals').innerHTML = '<tr><th>Copper in 2008, Mt (not fitted to these)</th><th>Daehn et al.</th><th>Model</th></tr>' +
  `<tr><td>Arriving in scrap</td><td>about 0.7</td><td>${y08.cuArriving.toFixed(2)}</td></tr><tr><td>Demand could tolerate</td><td>1.8</td><td>${y08.cuTolerated.toFixed(2)}</td></tr>`;
$('sources').innerHTML = Object.values(SOURCES).map(s => `<li><a href="${s.url}" rel="noopener">${s.label}</a></li>`).join('');
