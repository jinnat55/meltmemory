# MeltMemory

**Recycled steel remembers every wire.** An interactive model of copper contamination in recycled steel:
where today's scrap can go, how copper builds up over decades, and which levers move the limit.

![MeltMemory](docs/hero.png)

## The problem
Copper wiring is shredded together with steel. Once in the melt it is not removed commercially, so it comes
back with every recycling cycle. Above a grade's tolerance it causes surface cracking during hot working.
More recycling means lower emissions, but only if the scrap still has somewhere to go.

## What it does
- **Allocation:** an exact linear program places each scrap stream into product grades with the least virgin iron.
- **Memory loop:** today's steel becomes tomorrow's scrap (Weibull lifetimes), carrying its copper with it.
- **Levers:** cleaner scrap, less rebar demand, demand growth, copper in virgin iron, sorted or mixed scrap.
- **Limit map:** 20 scenarios at once, showing the first year more than 1% of scrap cannot be used.
- **3D view, checks and sources** on the same page.

![Model](docs/model.png)
![Flow](docs/flow.png)
![Limit map](docs/map.png)

## What the model shows (scenario results, not forecasts)
With default settings and a constant demand mix, sorted scrap can still be placed until 2100.
If rebar demand falls by half by 2060, the limit appears in 2094; by 75%, in 2076. In the tested grid,
cutting copper pick-up by 25% moves every one of those past 2100.

## How it works
```
src/data.js       published values and stated assumptions
        |
src/scenario.js   fits copper pick-up to 2008 scrap copper, builds a scenario
        |
src/loop.js       year by year: retire cohorts -> scrap streams -> allocate -> new cohorts
        |                                                     \
        |                                            src/allocate.js (simplex)
src/app.js        charts, flow diagram, limit map  +  src/scene.js (three.js)
```

## Run it
Needs Node 22+ and Python 3. The tests also need SciPy.
```
python3 -m http.server 8765      # then open http://localhost:8765
pip install scipy && npm test
```

## Checks
- The solver matches SciPy HiGHS on 2000 random problems.
- 2008 totals against Daehn et al. (not fitted): copper tolerated 1.60 Mt (paper 1.8); total end-of-life scrap 280 Mt (tabulated 298).
- Copper arriving 0.63 Mt (paper about 0.7); scrap copper percentages are fitted, so this one is only partly independent.

## Limits
- It does **not** reproduce the paper's finding of a global limit around 2050. It has five grades, four
  sectors and a fixed demand mix unless you move the rebar lever.
- The split of 2008 scrap by sector is off (vehicles 59 vs 107 Mt, goods 84 vs 42 Mt).
- The grade split inside each sector is assumed. Tin and other residuals are ignored.
- Exploratory tool, not engineering advice.

Next: regional scrap trade, more product grades, and measured grade splits.

## Credits
Sources are listed in [FACTS.md](FACTS.md). Uses [three.js](https://threejs.org) (MIT, `vendor/THREE-LICENSE`),
and the Inter and Space Grotesk fonts (SIL Open Font License). Built with AI coding assistance (Claude).

MIT licence.
