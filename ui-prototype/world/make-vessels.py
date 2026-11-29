#!/usr/bin/env python3
"""Statki stojące: rozmieszcza w portach z ports.json statki zacumowane przy nabrzeżach, statki na kotwicowiskach
i małe łódki w marinach. Wynik: world/vessels.json ({id portu: [[klasa, n, e, kurs°, L, B, wariant, miejsce], ...] (miejsce: 0 nabrzeże, 1 marina, 2 kotwicowisko)}), wklejany przez build.mjs jako VESSELS.

Wszystko jest wyprowadzone z geometrii portu (woda minus lądy, nabrzeża, tor, stanowisko docelowe), bez dodatkowych danych:
- nabrzeża: statki burtą do kei wzdłuż odcinków `quays` i `berths` (z prześwitem 1,2 m na odbijacze), długość statku dobrana do odcinka;
- mariny: cienkie lądy (pirsy-palce węższe niż ok. 12 m, długie 18-160 m) znajdowane otwarciem morfologicznym lądu; łódki stoją przy nich
  prostopadle (dziobem do pirsu) albo burtą, gdy między palcami jest ciasno;
- kotwicowiska: skupiska statków na otwartej wodzie, dziobem pod wiatr domyślny portu; okręgi cumowania (L/2 + 90 m) nie nachodzą na siebie.
Strefy zakazane (żeby tor, start i cel zostały takie jak były, więc trudność portu `p` się nie zmienia): tor (oś) ± 110 m dla nabrzeży i ± 300 m dla kotwicowisk,
koła 400/900 m wokół startów, stanowisko docelowe 0 z zapasem 40 m i 170 m przed nim, linie wyjścia ± 150/200 m.
Generator jest deterministyczny (ziarno z id portu). Uruchomienie: `python3 make-vessels.py [id ...]` w tym folderze; `--plot` zapisuje podglądy do vessel-plots/.
"""
import json, math, random, sys, zlib, os
from shapely.geometry import Polygon, Point, LineString, box, MultiPolygon
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))

# klasy: długość [m], stosunek B/L, który decyduje o szerokości
CLS = {
    'ulcv': dict(L=(340, 400), br=(0.145, 0.154)), 'panamax': dict(L=(240, 300), br=(0.108, 0.118)), 'feeder': dict(L=(110, 180), br=(0.148, 0.158)),
    'coaster': dict(L=(70, 115), br=(0.150, 0.160)), 'pctc': dict(L=(160, 220), br=(0.170, 0.178)), 'tanker': dict(L=(150, 250), br=(0.165, 0.178)),
    'vlcc': dict(L=(300, 335), br=(0.172, 0.180)), 'bulker': dict(L=(180, 290), br=(0.140, 0.156)), 'barka': dict(L=(70, 110), br=(0.105, 0.115)),
    'holownik': dict(L=(24, 34), br=(0.31, 0.35)), 'kuter': dict(L=(18, 28), br=(0.27, 0.29)), 'kuterek': dict(L=(9, 14), br=(0.30, 0.33)),
    'jacht': dict(L=(6, 16), br=(0.30, 0.34)), 'motorowka': dict(L=(5, 14), br=(0.30, 0.36)),
}
Q = 'ulcv panamax feeder coaster pctc tanker vlcc bulker barka holownik kuter'.split()


def prof(q, a, n, marina=0.6, occ=0.65):
    return dict(q=q, a=a, n=n, marina=marina, occ=occ)


PROFILES = {
    'rtm': prof(dict(ulcv=2, panamax=3, feeder=3, tanker=3, vlcc=1, bulker=1.5, barka=3, coaster=1.5, holownik=.5), dict(tanker=3, bulker=3, panamax=1), 6, .8, .7),
    'ham': prof(dict(ulcv=2.5, panamax=3, feeder=4, barka=2, coaster=1.5, pctc=.5, holownik=.5), dict(panamax=2, bulker=1), 3, .8, .7),
    'gdn': prof(dict(panamax=1, feeder=3, coaster=2, tanker=2, bulker=2, pctc=1, ulcv=.3), dict(tanker=3, bulker=3, panamax=1, coaster=1), 6, .4, .6),
    'gdy': prof(dict(feeder=3, coaster=3, pctc=2, bulker=1, kuter=1.5, panamax=.5), dict(tanker=2, bulker=2, feeder=1), 4, 1.0, .65),
    'alg': prof(dict(ulcv=2, panamax=3, feeder=3, tanker=1.5, pctc=1, coaster=1), dict(tanker=4, bulker=3, panamax=2, vlcc=1, coaster=1), 12, .6, .6),
    'pir': prof(dict(feeder=3, panamax=2, ulcv=1, pctc=2, coaster=2, kuter=1), dict(tanker=3, bulker=3, panamax=1), 8, 1.0, .65),
    'psd': prof(dict(feeder=2, panamax=2, tanker=2, bulker=2, holownik=2, coaster=1), dict(tanker=4, bulker=4, panamax=1, vlcc=1), 10, .2, .5),
    'suz': prof(dict(feeder=2, panamax=2, tanker=2, bulker=2, holownik=2, coaster=1), dict(tanker=4, bulker=4, panamax=1, vlcc=1), 8, .2, .5),
    'sin': prof(dict(ulcv=3, panamax=3, feeder=3, tanker=1), dict(tanker=4, bulker=3, panamax=2, ulcv=1, vlcc=1), 20, .3, .8),
    'sha': prof(dict(ulcv=4, panamax=3, feeder=2, bulker=1), dict(tanker=3, bulker=4, panamax=2, ulcv=1), 14, 0, .8),
    'lax': prof(dict(ulcv=3, panamax=3, feeder=2, tanker=2, pctc=1), dict(tanker=3, panamax=3, ulcv=2, bulker=2), 12, 1.2, .7),
    'nyc': prof(dict(ulcv=1, panamax=3, feeder=3, tanker=2, pctc=1, coaster=1, holownik=1, barka=1), dict(tanker=3, bulker=2, panamax=1), 6, .8, .7),
    'bal': prof(dict(panamax=3, feeder=2, bulker=3, tanker=2, holownik=2), dict(bulker=4, tanker=3, panamax=2, pctc=1), 10, .3, .6),
    'cri': prof(dict(panamax=3, feeder=2, bulker=3, tanker=2, holownik=2), dict(bulker=4, tanker=3, panamax=2, pctc=1), 10, .3, .6),
    'sts': prof(dict(panamax=2, feeder=3, bulker=4, tanker=2, coaster=1), dict(bulker=5, tanker=3, panamax=1), 8, .5, .65),
    'jea': prof(dict(ulcv=3, panamax=3, feeder=2, tanker=1, pctc=1), dict(tanker=4, bulker=3, panamax=2, ulcv=1), 14, .3, .75),
    'cpt': prof(dict(feeder=3, panamax=1, coaster=2, bulker=1.5, tanker=1, kuter=2), dict(tanker=3, bulker=3, panamax=1), 6, 1.0, .6),
    'syd': prof(dict(feeder=2, panamax=1.5, coaster=1.5, tanker=2, pctc=1.5, holownik=1), dict(tanker=2, bulker=2), 4, 1.3, .6),
}

CORR_Q, CORR_A = 110.0, 300.0          # pół szerokości zakazanego pasa wokół osi toru: dla nabrzeży i dla kotwicowisk
START_Q, START_A = 400.0, 900.0        # koła wokół startów
GAP_Q = 1.2                            # prześwit burty od kei (odbijacze)
SWING = 90.0                           # zapas okręgu cumowania na łańcuch kotwiczny
MARGIN_A = 250.0                       # kotwicowisko nie bliżej niż tyle od krawędzi okna portu
CAPS = {'holownik': 10, 'kuter': 18}       # tyle ile w porcie realnie stoi na raz: holowniki przy swoich pirsach, kutry w porcie rybackim
MIN_DEPTH = 70.0                       # nabrzeże musi mieć co najmniej tyle wody przed sobą, żeby stały przy nim statki


def poly(ring):
    return Polygon([(q[1], q[0]) for q in ring]).buffer(0)       # x = wschód, y = północ


def hull_rect(n, e, psi, L, B, pad=0.0):
    p = math.radians(psi); s, c = math.sin(p), math.cos(p)       # kurs kompasowy: dziób = (n: cos, e: sin)
    pts = []
    for bx, by in ((L / 2, B / 2), (L / 2, -B / 2), (-L / 2, -B / 2), (-L / 2, B / 2)):
        pts.append((e + bx * s + by * c, n + bx * c - by * s))
    pl = Polygon(pts)
    return pl.buffer(pad, join_style=2) if pad else pl


def wchoice(rnd, weights, ok=None):
    items = [(k, w) for k, w in weights.items() if w > 0 and (ok is None or ok(k))]
    if not items:
        return None
    t = rnd.random() * sum(w for _, w in items)
    for k, w in items:
        t -= w
        if t <= 0:
            return k
    return items[-1][0]


def dims(rnd, cls, maxL=None):
    c = CLS[cls]; lo, hi = c['L']
    if maxL is not None:
        hi = min(hi, maxL)
        if hi < lo:
            return None
    L = lo + (hi - lo) * rnd.random() ** 1.3 if cls not in ('jacht', 'motorowka') else math.exp(rnd.uniform(math.log(lo), math.log(hi * 0.9)))
    L = min(L, hi)
    return L, L * rnd.uniform(*c['br'])


class Port:
    def __init__(self, p):
        self.p = p; self.id = p['id']
        self.rnd = random.Random(zlib.crc32(('vessels:' + self.id).encode()))
        nav = unary_union([poly(w) for w in p['water']])
        for l in p['land']:
            nav = nav.difference(poly(l['poly']))
        b = p.get('win', p['bounds']); self.bb = box(b[2], b[0], b[3], b[1])
        self.nav = nav.intersection(self.bb).buffer(0)
        self.pnav = prep(self.nav)
        self.land = self.bb.difference(self.nav)
        self.placed = []                 # (poly, rec)
        self.recs = []
        self._tree = None
        self.build_reserved()

    # strefy zakazane ---------------------------------------------------------------------------------------------------------
    def build_reserved(self):
        p = self.p; axes = [p['axis']] + [s['axis'] for s in p['scen'] if s.get('axis')]
        starts, gates, berths = [], [], set()
        for s in p['scen']:
            st = s['start']
            if st['type'] == 'abs': starts.append(Point(st['y'], st['x']))
            else: berths.add(st['berth'])
            m = s.get('mission') or {}
            if m.get('type') == 'gate': gates.append(LineString([(q[1], q[0]) for q in m['gate']]))
            if m.get('type') == 'berth': berths.add(m['berth'])
        ax = [LineString([(q[1], q[0]) for q in a]) for a in axes if len(a) > 1]
        zq, za = [], []
        for l in ax:
            zq.append(l.buffer(CORR_Q)); za.append(l.buffer(CORR_A))
        for pt in starts:
            zq.append(pt.buffer(START_Q)); za.append(pt.buffer(START_A))
        for g in gates:
            zq.append(g.buffer(150)); za.append(g.buffer(200))
        for bi in berths:
            b = p['berths'][bi]; a, c, w = b['a'], b['b'], b['w']
            ln = math.hypot(c[0] - a[0], c[1] - a[1]); t = ((c[0] - a[0]) / ln, (c[1] - a[1]) / ln)
            o = [(a[0] - t[0] * 40, a[1] - t[1] * 40), (c[0] + t[0] * 40, c[1] + t[1] * 40)]
            o += [(o[1][0] + w[0] * 170, o[1][1] + w[1] * 170), (o[0][0] + w[0] * 170, o[0][1] + w[1] * 170)]
            r = Polygon([(q[1], q[0]) for q in o]).buffer(2)
            zq.append(r); za.append(r.buffer(300))
        self.RQ = unary_union(zq); self.RA = unary_union(za)
        self.pRQ = prep(self.RQ); self.pRA = prep(self.RA)

    # kolizje między statkami -------------------------------------------------------------------------------------------------
    def free(self, hull, gap):
        g = hull.buffer(gap)
        if self._tree is None and self.placed:
            self._tree = STRtree([q for q, _ in self.placed])
        if self._tree is not None:
            for i in self._tree.query(g):
                if g.intersects(self.placed[i][0]):
                    return False
        return True

    def add(self, hull, rec):
        self.placed.append((hull, rec)); self.recs.append(rec); self._tree = None

    def add_batch_ok(self):
        self._tree = None

    def depth_at(self, n, e, w, maxd=400):
        d = 1.0
        while d < maxd:
            if not self.pnav.contains(Point(e + w[1] * d, n + w[0] * d)): return d
            d += 4.0
        return maxd

    # nabrzeża ----------------------------------------------------------------------------------------------------------------
    def quays(self, prf):
        rnd = self.rnd; p = self.p
        segs = []
        for src in (p['berths'], p['quays']):
            for q in src:
                a, b = q['a'], q['b']; L = math.hypot(b[0] - a[0], b[1] - a[1])
                if L < 60: continue
                segs.append((L, a, b, q.get('w')))
        segs.sort(key=lambda s: -s[0])
        qocc = prf['occ']
        for L, a, b, w in segs:
            t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if w is None:
                cand = [(-t[1], t[0]), (t[1], -t[0])]
                w = max(cand, key=lambda v: self.depth_at(mid[0], mid[1], v, 120))
            depth = self.depth_at(mid[0], mid[1], w)
            if depth < MIN_DEPTH: continue
            base = math.degrees(math.atan2(t[1], t[0])) % 360
            flip0 = rnd.random() < 0.5
            s = rnd.uniform(4, 22)
            while s < L - 30:
                if rnd.random() > qocc:               # wolne miejsce przy kei
                    s += rnd.uniform(40, 120); continue
                rem = L - s - 6
                cls = wchoice(rnd, prf['q'], lambda k: CLS[k]['L'][0] <= rem and CLS[k]['L'][0] * CLS[k]['br'][0] <= depth * 0.42 and sum(1 for _, r in self.placed if r[0] == k) < CAPS.get(k, 10 ** 6))
                if cls is None:
                    s += 40; continue
                Ls, Bs = dims(rnd, cls, rem)
                if Bs > depth * 0.42: s += 30; continue
                c = s + Ls / 2
                n = a[0] + t[0] * c + w[0] * (Bs / 2 + GAP_Q); e = a[1] + t[1] * c + w[1] * (Bs / 2 + GAP_Q)
                psi = base + (180 if (flip0 != (rnd.random() < 0.12)) else 0)
                hull = hull_rect(n, e, psi, Ls, Bs, 0.25)
                big = Ls > 100
                if self.pnav.contains(hull) and not self.pRQ.intersects(hull) and self.free(hull, 6 if big else 2.5):
                    self.add(hull, [cls, round(n, 1), round(e, 1), round(psi % 360, 1), round(Ls, 1), round(Bs, 1), rnd.randrange(256), 0])
                    s += Ls + (rnd.uniform(14, 40) if big else rnd.uniform(5, 14))
                else:
                    s += 25

    # mariny ------------------------------------------------------------------------------------------------------------------
    def marinas(self, prf, cap):
        rnd = self.rnd
        land = self.land
        thin = land.difference(land.buffer(-6).buffer(6))
        comps = []
        for g in (thin.geoms if hasattr(thin, 'geoms') else [thin]):
            if g.area < 25: continue
            r = g.minimum_rotated_rectangle
            xs, ys = r.exterior.coords.xy
            e0 = [(xs[1] - xs[0], ys[1] - ys[0]), (xs[2] - xs[1], ys[2] - ys[1])]
            l0, l1 = math.hypot(*e0[0]), math.hypot(*e0[1])
            if l0 >= l1: u, Lp, Wp = e0[0], l0, l1
            else: u, Lp, Wp = e0[1], l1, l0
            if Lp < 18 or Lp > 160 or Wp > 16: continue
            u = (u[0] / Lp, u[1] / Lp)
            cx, cy = r.centroid.x, r.centroid.y
            comps.append(dict(cx=cx, cy=cy, u=u, L=Lp, W=Wp))
        if not comps: return
        pts = [Point(c['cx'], c['cy']) for c in comps]
        for i, c in enumerate(comps):
            c['nb'] = sum(1 for j, q in enumerate(pts) if j != i and pts[i].distance(q) < 90)
        cands = []
        for c in comps:
            if c['nb'] < 2 and rnd.random() > 0.35: continue          # samotne pirsy tylko czasem
            cands.append(c)
        dens = prf['marina']
        boats = []
        for c in cands:
            ux, uy = c['u']                                  # kierunek pirsu w (x = e, y = n)
            vx, vy = -uy, ux                                 # normalna
            for side in (1, -1):
                # prześwit od brzegu pirsu do następnego lądu
                ex, ey = c['cx'] + vx * side * c['W'] / 2, c['cy'] + vy * side * c['W'] / 2
                clear = 0.0
                while clear < 60 and self.pnav.contains(Point(ex + vx * side * (clear + 1), ey + vy * side * (clear + 1))): clear += 1
                if clear < 6: continue
                t = 2.0
                while t < c['L'] - 2:
                    cls = 'jacht' if rnd.random() < 0.45 else 'motorowka'
                    maxL = clear * 0.55
                    if maxL >= 5.5:                          # prostopadle do pirsu: dziobem albo rufą do kei
                        d = dims(rnd, cls, min(maxL, 15))
                        if d is None: t += 3; continue
                        Ls, Bs = d
                        pos = t + Bs / 2
                        if pos > c['L'] - 1: break
                        px = c['cx'] + ux * (pos - c['L'] / 2) + vx * side * (c['W'] / 2 + Ls / 2 + 0.3)
                        py = c['cy'] + uy * (pos - c['L'] / 2) + vy * side * (c['W'] / 2 + Ls / 2 + 0.3)
                        dirx, diry = vx * side, vy * side
                        if rnd.random() < 0.5: dirx, diry = -dirx, -diry
                        step = Bs + rnd.uniform(0.5, 1.4)
                    else:                                    # burtą do pirsu (ciasno)
                        if clear < 3.5: break
                        d = dims(rnd, cls, 11)
                        if d is None: t += 3; continue
                        Ls, Bs = d
                        if Bs + 1 > clear * 0.6: t += 3; continue
                        pos = t + Ls / 2
                        if pos > c['L'] - 1: break
                        px = c['cx'] + ux * (pos - c['L'] / 2) + vx * side * (c['W'] / 2 + Bs / 2 + 0.3)
                        py = c['cy'] + uy * (pos - c['L'] / 2) + vy * side * (c['W'] / 2 + Bs / 2 + 0.3)
                        dirx, diry = ux, uy
                        if rnd.random() < 0.5: dirx, diry = -dirx, -diry
                        step = Ls + rnd.uniform(0.8, 2.0)
                    t += step
                    if rnd.random() > min(0.85, 0.7 * dens + 0.1): continue
                    psi = math.degrees(math.atan2(dirx, diry)) % 360 + rnd.uniform(-2.5, 2.5)     # kurs: kierunek (e, n) → atan2(e, n)
                    hull = hull_rect(py, px, psi, Ls, Bs, 0.1)
                    boats.append((hull, [cls, round(py, 1), round(px, 1), round(psi % 360, 1), round(Ls, 1), round(Bs, 1), rnd.randrange(256), 1]))
        rnd.shuffle(boats)
        n = 0
        for hull, rec in boats:
            if n >= cap: break
            if self.pnav.contains(hull) and not self.pRQ.intersects(hull) and self.free(hull, 0.35):
                self.add(hull, rec); n += 1

    # kotwicowiska ------------------------------------------------------------------------------------------------------------
    def anchorage(self, prf, nwant):
        rnd = self.rnd; p = self.p
        b = p.get('win', p['bounds']); inner = box(b[2] + MARGIN_A, b[0] + MARGIN_A, b[3] - MARGIN_A, b[1] - MARGIN_A)
        openw = self.nav.buffer(-220).intersection(inner).difference(self.RA)
        if openw.is_empty or openw.area < 3e5: return
        minx, miny, maxx, maxy = openw.bounds
        pop = prep(openw)

        def rand_pt():
            for _ in range(400):
                q = Point(rnd.uniform(minx, maxx), rnd.uniform(miny, maxy))
                if pop.contains(q): return q
            return None
        # środki skupisk
        nz = 1 if openw.area < 3e6 else 2 if openw.area < 1.2e7 else 3
        centers = []
        for _ in range(nz):
            best = None
            for _ in range(30):
                q = rand_pt()
                if q is None: continue
                d = min([q.distance(c) for c in centers] + [1e9])
                score = min(d, 4000) + (openw.boundary.distance(q)) * 0.3
                if best is None or score > best[0]: best = (score, q)
            if best: centers.append(best[1])
        if not centers: return
        windfrom = p['wind'][0]
        n = 0; tries = 0
        circles = []                                          # okręgi cumowania: (x, y, R)
        area_cap = int(openw.area / 2.2e5)                    # nie więcej niż ok. jeden statek na 0,22 km² wolnej wody
        nwant = min(nwant, max(1, area_cap))
        while n < nwant and tries < 1500:
            tries += 1
            cen = rnd.choice(centers)
            q = Point(rnd.gauss(cen.x, 900), rnd.gauss(cen.y, 900))
            if not pop.contains(q): continue
            cls = wchoice(rnd, prf['a'])
            Ls, Bs = dims(rnd, cls)
            R = Ls / 2 + SWING
            if any(math.hypot(q.x - cx, q.y - cy) < R + r + 25 for cx, cy, r in circles): continue
            swing = q.buffer(R)
            if not self.pnav.contains(swing) or self.pRA.intersects(q.buffer(Ls / 2 + 40)): continue
            psi = (windfrom + rnd.uniform(-12, 12)) % 360
            hull = hull_rect(q.y, q.x, psi, Ls, Bs, 0.25)
            if not self.free(hull, 30): continue
            self.add(hull, [cls, round(q.y, 1), round(q.x, 1), round(psi, 1), round(Ls, 1), round(Bs, 1), rnd.randrange(256), 2])
            circles.append((q.x, q.y, R)); n += 1


def build(p, cap_marina=320):
    pt = Port(p); prf = PROFILES[p['id']]
    pt.quays(prf)
    nq = len(pt.recs)
    pt.marinas(prf, cap_marina)
    nm = len(pt.recs) - nq
    pt.anchorage(prf, prf['n'])
    na = len(pt.recs) - nq - nm
    return pt, (nq, nm, na)


def plot(pt, path):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import Polygon as MP
    fig, ax = plt.subplots(figsize=(12, 12)); ax.set_facecolor('#c9b99a')
    for g in (pt.nav.geoms if hasattr(pt.nav, 'geoms') else [pt.nav]):
        ax.add_patch(MP(list(g.exterior.coords), fc='#a8cde0', ec='none'))
    for z, col in ((pt.RA, '#ff00ff'),):
        for g in (z.geoms if hasattr(z, 'geoms') else [z]):
            ax.plot(*g.exterior.xy, color=col, lw=0.5, ls=':')
    colors = dict(ulcv='#c33', panamax='#c63', feeder='#a63', coaster='#6a3', pctc='#36c', tanker='#333', vlcc='#000', bulker='#963', barka='#6aa', holownik='#f0f', kuter='#06c', kuterek='#06c', jacht='#fff', motorowka='#fa0')
    for hull, rec in pt.placed:
        ax.add_patch(MP(list(hull.exterior.coords), fc=colors.get(rec[0], '#888'), ec='k', lw=0.3))
    b = pt.p.get('win', pt.p['bounds']); ax.set_xlim(b[2], b[3]); ax.set_ylim(b[0], b[1]); ax.set_aspect('equal'); ax.set_title(pt.id)
    fig.savefig(path, dpi=75, bbox_inches='tight'); plt.close(fig)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    P = json.load(open(os.path.join(HERE, 'ports.json')))
    out = {}
    total = 0
    for p in P:
        if p['id'] not in PROFILES or (args and p['id'] not in args): continue
        pt, (nq, nm, na) = build(p)
        out[p['id']] = pt.recs; total += len(pt.recs)
        print('%-4s nabrzeża %3d  mariny %3d  kotwicowisko %3d' % (p['id'], nq, nm, na))
        if '--plot' in sys.argv:
            os.makedirs(os.path.join(HERE, 'vessel-plots'), exist_ok=True)
            plot(pt, os.path.join(HERE, 'vessel-plots', p['id'] + '.png'))
    if not args:
        with open(os.path.join(HERE, 'vessels.json'), 'w') as f:
            json.dump(out, f, separators=(',', ':'))
        print('razem', total, 'statków →', os.path.getsize(os.path.join(HERE, 'vessels.json')), 'B')
