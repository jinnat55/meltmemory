// Every number here is either published (ref) or an assumption (ref: 'A'). The interface shows which.
export const SOURCES = {
  D17t: { label: 'Daehn et al. (2017), full text: 2008 copper totals, demand for tolerant products, limit around 2050', url: 'https://core.ac.uk/download/96707071.pdf' },
  D17: { label: 'Daehn, Cabrera Serrenho & Allwood (2017), Environ. Sci. Technol. 51:6599 (values as tabulated in MEDALS D2.1, KTH)', url: 'https://doi.org/10.1021/acs.est.7b00997' },
  D17m: { label: 'Daehn et al. (2017): 80% recovery, 75-year construction lifetime, 165 Mt rebar in 2008', url: 'https://doi.org/10.1021/acs.est.7b00997' },
  C12: { label: 'Cullen, Allwood & Bambach (2012): steel goods by sector, 2008', url: 'https://doi.org/10.1021/es302433p' },
  WSA: { label: 'worldsteel, World Steel in Figures: crude steel production', url: 'https://worldsteel.org/data/world-steel-in-figures/world-steel-in-figures-2024/' },
  P12: { label: 'Pauliuk, Wang & Müller (2012): lifetimes used for the Chinese steel cycle', url: 'https://www.industrialecology.uni-freiburg.de/research/Documents/Chinese_Steel_Cycle_Self-archive.pdf' },
  TOL: { label: 'Maximum tolerable Cu by grade, table in NSF PAR 10205039 (after ECSC report, 1995)', url: 'https://par.nsf.gov/servlets/purl/10205039' },
};

// wt% Cu of end-of-life scrap and 2008 masses (Mt)
export const SECTORS = [
  { id: 'construction', name: 'Construction',        cu2008: 0.1, scrap2008: 68,  demand2008: 596, life: 75, recovery: 0.8, lifeRef: 'D17m' },
  { id: 'vehicles',     name: 'Vehicles',            cu2008: 0.3, scrap2008: 107, demand2008: 139, life: 25, recovery: 0.8, lifeRef: 'P12' },
  { id: 'machinery',    name: 'Industrial machinery',cu2008: 0.2, scrap2008: 81,  demand2008: 176, life: 30, recovery: 0.8, lifeRef: 'P12' },
  { id: 'goods',        name: 'Metal goods',         cu2008: 0.3, scrap2008: 42,  demand2008: 177, life: 15, recovery: 0.8, lifeRef: 'P12' },
];

export const GRADES = {
  rebar:      { name: 'Reinforcing bar', maxCu: 0.40 },
  structural: { name: 'Structural',      maxCu: 0.12 },
  commercial: { name: 'Commercial',      maxCu: 0.10 },
  finewire:   { name: 'Fine wire',       maxCu: 0.07 },
  drawing:    { name: 'Drawing sheet',   maxCu: 0.06 },
};

// ASSUMPTION: how each sector's demand splits into grades. Only the rebar total (165 of 1088 Mt) is published.
export const MIX = {
  construction: { rebar: 165 / 596, structural: 0.45, commercial: 1 - 165 / 596 - 0.45 },
  vehicles:     { structural: 0.2, commercial: 0.3, drawing: 0.5 },
  machinery:    { structural: 0.5, commercial: 0.5 },
  goods:        { commercial: 0.5, finewire: 0.15, drawing: 0.35 },
};

// Crude steel, Mt. 1950 onwards from worldsteel. 1900 is an approximate anchor for the model warm-up.
export const CRUDE = [[1900, 28], [1950, 189], [1960, 347], [1970, 595], [1980, 717], [1990, 770], [2000, 850],
  [2005, 1148], [2008, 1345], [2010, 1435], [2015, 1626], [2020, 1885], [2024, 1885]];
export const GOODS_PER_CRUDE = 1088 / 1345;

export const DEFAULTS = { growth: 0.01, virginCu: 0.01, shape: 3 }; // all three are assumptions
