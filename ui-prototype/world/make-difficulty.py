#!/usr/bin/env python3
"""Miary trudności portów dla modelu prestiżu (patrz ../prestiz-model i ../prestige.mjs).
Czyta ports.json i zapisuje difficulty.json: dla każdego portu
  wmin  - najwęższe miejsce toru [m] (2. percentyl szerokości wolnej wody poprzecznie do osi),
  turn  - suma zmian kursu wzdłuż osi toru [°],
  len   - długość osi toru [m],
  wind  - prędkość wiatru scenariuszy [m/s],
  adj   - korekta redakcyjna trudności portu w stopniach podwojenia (domyślnie 0; do ręcznej edycji, zostaje po ponownym uruchomieniu),
  ell   - szacowana długość trasy każdego scenariusza [m] (wejście i wyjście: 1,25 × odległość w linii prostej, przejście toru: długość osi).
Użycie: python3 make-difficulty.py   (wymaga: pip install shapely numpy)"""
import json, math, os
import numpy as np
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from shapely import make_valid

here = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(here, 'ports.json')))
prev = {}
try: prev = json.load(open(os.path.join(here, 'difficulty.json')))
except Exception: pass
berth_mid = lambda b: [(b['a'][0] + b['b'][0]) / 2, (b['a'][1] + b['b'][1]) / 2]
out = {}
for x in P:
    if x['id'] == 'cw' or not x.get('axis'): continue
    W = unary_union([make_valid(Polygon(p)) for p in x['water']])
    L = unary_union([make_valid(Polygon(l['poly'])) for l in x['land']]) if x['land'] else Polygon()
    free = W.difference(L)
    ax = np.array(x['axis'], float)
    ls = LineString(ax)
    n = int(ls.length // 25)
    widths = []
    for i in range(n + 1):
        pt = ls.interpolate(i * 25)
        a = ls.interpolate(max(0, i * 25 - 25)); b = ls.interpolate(min(ls.length, i * 25 + 25))
        d = np.array([b.x - a.x, b.y - a.y]); nd = np.linalg.norm(d)
        if nd == 0: continue
        d /= nd; nrm = np.array([-d[1], d[0]])
        seg = LineString([(pt.x - nrm[0] * 3000, pt.y - nrm[1] * 3000), (pt.x + nrm[0] * 3000, pt.y + nrm[1] * 3000)])
        inter = free.intersection(seg)
        parts = [inter] if inter.geom_type == 'LineString' else [g for g in getattr(inter, 'geoms', []) if g.geom_type == 'LineString']
        w = 0
        for g in parts:
            if g.distance(pt) < 1.0: w = g.length
        widths.append(w)
    widths = np.array(widths)
    hd = np.unwrap(np.radians([math.degrees(math.atan2(ax[i + 1][1] - ax[i][1], ax[i + 1][0] - ax[i][0])) for i in range(len(ax) - 1)]))
    turn = float(np.abs(np.diff(np.degrees(hd))).sum())
    ell = {}
    for sc in x['scen']:
        st, ms = sc['start'], sc.get('mission', {})
        if sc['type'] == 'transit':
            axs = np.array(sc.get('axis') or x['axis'], float); ell[sc['id']] = float(LineString(axs).length)
        elif sc['type'] == 'exit':
            bm = berth_mid(x['berths'][st['berth']]); g = ms['gate']; mid = [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2]
            ell[sc['id']] = 1.25 * math.hypot(bm[0] - mid[0], bm[1] - mid[1])
        elif sc['type'] == 'entry' and ms.get('type') == 'berth':
            bm = berth_mid(x['berths'][ms['berth']])
            ell[sc['id']] = 1.25 * math.hypot(bm[0] - st['x'], bm[1] - st['y'])
    out[x['id']] = dict(wmin=round(float(np.percentile(widths, 2))), turn=round(turn), len=round(ls.length),
                        wind=x['wind'][1], adj=prev.get(x['id'], {}).get('adj', 0), ell={k: round(v) for k, v in ell.items()})
json.dump(out, open(os.path.join(here, 'difficulty.json'), 'w'), indent=1, ensure_ascii=False)
print('zapisano difficulty.json:', len(out), 'portów')
