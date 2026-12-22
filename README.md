# MeltMemory

Copper that is shredded together with steel stays in the steel when it is melted again. MeltMemory models how it builds up, and what changes that.

**Status: in development** for the Future Materials Innovation Challenge 2026.

- `src/allocate.js`: exact linear-programming allocation of scrap to steel products under copper limits.
- `src/loop.js`: year-by-year loop of production, service life, scrap return and copper pick-up.
- `npm test`: unit tests, plus a cross-check of the solver against SciPy HiGHS on 2000 random cases.

The interface and the sourced data set are not in the repository yet.

Built with AI coding assistance (Claude).
