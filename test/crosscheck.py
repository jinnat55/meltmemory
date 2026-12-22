"""Compare the JavaScript LP with SciPy HiGHS on random instances."""
import json, random, subprocess, pathlib
from scipy.optimize import linprog

root = pathlib.Path(__file__).resolve().parents[1]
random.seed(7)
cases = []
for _ in range(2000):
    v = random.choice([0.0, 0.005, 0.02])
    streams = [{"id": f"s{i}", "mass": random.choice([0, random.uniform(1, 500)]),
                "cu": random.choice([0.0, v, random.uniform(0, 0.8)])} for i in range(random.randint(1, 6))]
    products = [{"id": f"p{j}", "demand": random.choice([0, random.uniform(1, 500)]),
                 "maxCu": v + random.choice([0, random.uniform(0, 0.4)])} for j in range(random.randint(1, 8))]
    cases.append({"streams": streams, "products": products, "v": v})

js = ("import {allocate} from '%s';let d='';process.stdin.on('data',c=>d+=c).on('end',()=>"
      "console.log(JSON.stringify(JSON.parse(d).map(k=>allocate(k.streams,k.products,k.v)))))"
      % (root / "src/allocate.js").as_uri())
res = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], input=json.dumps(cases),
                                capture_output=True, text=True, check=True).stdout)
worst = 0
for c, r in zip(cases, res):
    S, P = c["streams"], c["products"]; n = len(S) * len(P); v = c["v"]
    A, b = [], []
    for i, s in enumerate(S):
        A.append([1 if k // len(P) == i else 0 for k in range(n)]); b.append(s["mass"])
    for j, p in enumerate(P):
        A.append([1 if k % len(P) == j else 0 for k in range(n)]); b.append(p["demand"])
        A.append([S[k // len(P)]["cu"] - v if k % len(P) == j else 0 for k in range(n)])
        b.append(p["demand"] * (p["maxCu"] - v))
    ref = -linprog([-1] * n, A_ub=A, b_ub=b, method="highs").fun
    worst = max(worst, abs(ref - r["scrapUsed"]))
    for pr, p in zip(r["products"], P):
        assert p["demand"] == 0 or pr["cu"] <= p["maxCu"] + 1e-7, ("tolerance broken", pr, p)
    for i, s in enumerate(S):
        assert sum(r["flows"][i]) <= s["mass"] + 1e-6, "stream overused"
assert worst < 1e-5, worst
print(f"{len(cases)} random cases match SciPy HiGHS; largest difference {worst:.2e}")
