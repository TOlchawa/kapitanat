"""Buduje port z Overture Maps (dane OSM): woda -> kontur, nabrzeża, tor podejścia. Wynik: real/<id>.json (układ gry: x = północ, y = wschód, m)."""
import json, math, sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage.graph import route_through_array
import shapely
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import contains_xy
from portlib import load_raw
from specs import SPECS

RES = 10.0
def polys_of(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'): return [p for x in g.geoms for p in polys_of(x)]
    return []
def lines_of(g):
    if g.geom_type == 'LineString': return [g]
    if g.geom_type == 'MultiLineString': return list(g.geoms)
    if g.geom_type == 'GeometryCollection': return [l for x in g.geoms for l in lines_of(x)]
    return []

def straighten(pts, tol):
    """pts: lista (x,y) bez powtórzenia pierwszego. Zwraca (nowe_pkt, serie[(i0,i1)]) – serie to łańcuchy prawie współliniowych wierzchołków zastąpione cięciwą."""
    P = np.array(pts, float); n = len(P)
    if n < 4: return [tuple(p) for p in P], []
    d1 = np.roll(P, -1, 0) - P; d0 = P - np.roll(P, 1, 0)
    ang = np.abs(np.arctan2(d0[:, 0] * d1[:, 1] - d0[:, 1] * d1[:, 0], (d0 * d1).sum(1)))
    s = int(np.argmax(ang)); P = np.roll(P, -s, 0)
    out = [0]; i = 0
    while i < n:
        best = i + 1
        for k in range(i + 2, n + 1):
            a = P[i]; b = P[k % n]; ab = b - a; L = math.hypot(*ab)
            if L < 1e-9: break
            seg = P[i + 1:k]
            dist = np.abs((seg[:, 0] - a[0]) * ab[1] - (seg[:, 1] - a[1]) * ab[0]) / L
            if dist.max() <= tol: best = k
            else: break
        out.append(best); i = best
    idx = [o % n for o in out[:-1]]
    return [tuple(P[j]) for j in idx], out

def water_union(sp, water, infra, box_win, simp=None):
    """Woda w oknie `box_win` (m względem środka portu) jako lista wielokątów (komponentów): suma wielokątów OSM, odjęte falochrony i pirsy,
    ręczne poprawki, wygładzenie i otwarcie 6 m (wąskie rowy znikają). `simp` = tolerancja uproszczenia konturu przed końcowym przycięciem do okna
    (dla obszaru poza oknem gry; przycięcie po uproszczeniu daje krawędzie leżące dokładnie na brzegu okna)."""
    big = box_win.buffer(400)
    W = unary_union([g.buffer(0) for g, s, c, nm in water if g.intersects(big)]).buffer(0)
    cuts = []
    for g, s, c, nm in infra:
        if not g.intersects(big): continue
        if c in ('breakwater', 'dam', 'weir', 'lock'):
            for l in lines_of(g): cuts.append(l.buffer(sp.get('mole_w', 11)))
            for p in polys_of(g): cuts.append(p.buffer(1))
        elif s == 'pier':
            for l in lines_of(g): cuts.append(l.buffer(4))
            for p in polys_of(g): cuts.append(p.buffer(1))
    if cuts: W = W.difference(unary_union(cuts))
    for extra in sp.get('add_water', []):    # ręczne dopełnienia wody [(x,y)...] w m względem środka (e,n)
        W = W.union(Polygon(extra))
    for extra in sp.get('add_land', []):
        W = W.difference(Polygon(extra))
    W = W.intersection(box_win.buffer(60))
    W = W.buffer(2.5).buffer(-2.5)
    W = W.buffer(-sp.get('open', 6)).buffer(sp.get('open', 6))
    if simp: W = W.simplify(simp, preserve_topology=True)
    W = W.intersection(box_win)
    return polys_of(W)

def build(pid):
    sp = SPECS[pid]
    lat0, lon0 = sp['center']; n0, n1, e0, e1 = sp['win']
    water, infra, fwd, inv = load_raw(pid, lat0, lon0)
    win = box(e0, n0, e1, n1)
    comps = water_union(sp, water, infra, win)
    ent = Point(sp['entry'])
    keep = None
    for c in comps:
        if c.buffer(120).contains(ent): keep = c; break
    if keep is None: raise SystemExit(f'{pid}: entry nie w wodzie; komponenty {len(comps)}')
    W = keep.simplify(1.4, preserve_topology=True)
    # drobne wyspy i kieszenie poniżej progu: usuń dziury < 1500 m2
    holes = [h for h in W.interiors if Polygon(h).area >= sp.get('min_hole', 1500)]
    W = Polygon(W.exterior, holes).buffer(0)
    W = polys_of(W)[0] if W.geom_type == 'MultiPolygon' else W
    # prostowanie nabrzeży
    rings = [('ext', list(W.exterior.coords)[:-1])] + [('int', list(h.coords)[:-1]) for h in W.interiors]
    new_rings = []; runs = []
    tol = sp.get('straight', 2.0)
    for kind, pts in rings:
        pts2, ch = straighten(pts, tol)
        new_rings.append(pts2)
        # serie: dla każdej krawędzi nowego pierścienia (pts2[i]->pts2[i+1])
        for i in range(len(pts2)):
            a = pts2[i]; b = pts2[(i + 1) % len(pts2)]
            runs.append((a, b))
    Wp = Polygon(new_rings[0], new_rings[1:])
    if not Wp.is_valid: Wp = Wp.buffer(0)
    if Wp.geom_type == 'MultiPolygon': Wp = max(Wp.geoms, key=lambda g: g.area)
    W = Wp
    return dict(W=W, runs=runs, water=water, infra=infra, fwd=fwd, inv=inv, spec=sp)

def to_game(p):    # (x=east, y=north) -> [north, east], 0.1 m
    return [round(p[1], 1), round(p[0], 1)]

def raster(W, win, res=RES):
    n0, n1, e0, e1 = win
    xs = np.arange(e0 + res / 2, e1, res); ys = np.arange(n0 + res / 2, n1, res)
    X, Y = np.meshgrid(xs, ys)
    shapely.prepare(W)
    mask = contains_xy(W, X, Y)
    return mask, xs, ys

def nearest_water_cell(mask, dist, xs, ys, pt, rad=800, mind=30):
    ix = int((pt[0] - xs[0]) / RES); iy = int((pt[1] - ys[0]) / RES)
    best = None
    r = int(rad / RES)
    for dy in range(-r, r + 1, 2):
        for dx in range(-r, r + 1, 2):
            jx, jy = ix + dx, iy + dy
            if 0 <= jx < mask.shape[1] and 0 <= jy < mask.shape[0] and mask[jy, jx] and dist[jy, jx] >= mind:
                d = math.hypot(dx, dy)
                if best is None or d < best[0]: best = (d, jx, jy)
    return best

def route(mask, dist, xs, ys, a, b):
    """Ścieżka o dużym prześwicie od punktu a do b (e,n) w metrach."""
    cost = 1.0 + (120.0 / np.maximum(dist, 8.0)) ** 2     # tor trzyma się środka akwenu
    cost[dist < 45] += 2e3                                # blisko brzegu tylko w ostateczności
    cost[~mask] = 1e6
    ia = nearest_water_cell(mask, dist, xs, ys, a, mind=230) or nearest_water_cell(mask, dist, xs, ys, a, mind=150) or nearest_water_cell(mask, dist, xs, ys, a, mind=60) or nearest_water_cell(mask, dist, xs, ys, a); ib = nearest_water_cell(mask, dist, xs, ys, b)
    if ia is None or ib is None: raise SystemExit('route: brak wody przy punkcie')
    path, c = route_through_array(cost, (ia[2], ia[1]), (ib[2], ib[1]), fully_connected=True, geometric=True)
    pts = np.array([(xs[x], ys[y]) for y, x in path])
    return pts

def smooth_path(pts, step=60.0, clear=None):
    """Wygładzanie: próbkowanie co `step` m i średnia krocząca; punkt, który po wygładzeniu miałby wyraźnie mniejszy prześwit od brzegu, zostaje na surowej ścieżce."""
    seg = np.hypot(*np.diff(pts, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)])
    n = max(2, int(s[-1] / step) + 1)
    t = np.linspace(0, s[-1], n)
    q0 = np.column_stack([np.interp(t, s, pts[:, 0]), np.interp(t, s, pts[:, 1])])
    q = q0
    if n > 4:
        k = q0.copy()
        for _ in range(2): k[1:-1] = 0.25 * k[:-2] + 0.5 * k[1:-1] + 0.25 * k[2:]
        q = k
        if clear is not None:
            for i in range(1, n - 1):
                if clear(q[i]) < 0.8 * clear(q0[i]): q[i] = q0[i]
    return q

def find_berths(W, rings_runs, sp, focus_poly, pid_names):
    """Z krawędzi pierścieni po prostowaniu wybiera odcinki nabrzeży."""
    out = []
    shapely.prepare(W)
    for a, b in rings_runs:
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 60: continue
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if not focus_poly.contains(Point(mid)): continue
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        nl = (-d[1], d[0])
        pin = W.contains(Point(mid[0] + nl[0] * 8, mid[1] + nl[1] * 8)); pout = W.contains(Point(mid[0] - nl[0] * 8, mid[1] - nl[1] * 8))
        if pin == pout: continue
        w = nl if pin else (-nl[0], -nl[1])
        ok = all(W.contains(Point(mid[0] + w[0] * k, mid[1] + w[1] * k)) for k in (15, 35, 60))
        # cienki ląd (falochron, grobla) nie jest nabrzeżem: za krawędzią nie może być wody bliżej niż 45 m
        thin = False
        for f in (0.2, 0.5, 0.8):
            px = a[0] + (b[0] - a[0]) * f; py = a[1] + (b[1] - a[1]) * f
            if any(W.contains(Point(px - w[0] * k, py - w[1] * k)) for k in (20, 45)): thin = True; break
        if thin: continue
        # krawędzie na granicy okna nie są nabrzeżami
        out.append(dict(a=a, b=b, L=L, w=w, mid=mid, clear=ok))
    return out

def heading_deg(dx, dy):   # dx = wschód, dy = północ -> kurs kompasowy
    return (math.degrees(math.atan2(dx, dy)) + 360) % 360

def finish(r):
    sp = r['spec']; W = r['W']; n0, n1, e0, e1 = sp['win']
    mask, xs, ys = raster(W, sp['win'])
    dist = ndi.distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1] * RES   # poza oknem jest ląd
    # --- nabrzeża
    rr = r['runs']
    focus_poly = box(e0 + 60, n0 + 60, e1 - 60, n1 - 60)
    cand = find_berths(W, rr, sp, focus_poly, None)
    quays = [c for c in cand if c['L'] >= sp.get('quay_min', 80)]
    # nazwy: najbliższa nazwana woda
    def ok_name(nm):
        return bool(nm) and all(ord(ch) < 0x250 or 0x370 <= ord(ch) <= 0x3FF for ch in nm) and len(nm) <= 30 and '(' not in nm
    named = [(g, nm) for g, s_, c_, nm in r['water'] if ok_name(nm) and s_ not in ('physical', 'ocean') and c_ not in ('sea', 'bay', 'strait', 'cape')]
    def name_at(pt):
        best = None
        for g, nm in named:
            d = g.distance(Point(pt))
            if d < 25 and (best is None or d < best[0]): best = (d, nm)
        return best[1] if best else None
    # --- ścieżka: wejście -> pierwszy cel
    ent = sp['entry']; tgts = sp['targets']
    # cel = najdłuższy odcinek z czystą wodą w promieniu 700 m od kotwicy
    def pick_near(anchor, rad=900, minlen=500):
        c = [q for q in cand if q['clear'] and q['L'] >= minlen and math.hypot(q['mid'][0] - anchor[0], q['mid'][1] - anchor[1]) <= rad]
        if not c: c = [q for q in cand if q['clear'] and q['L'] >= 150 and math.hypot(q['mid'][0] - anchor[0], q['mid'][1] - anchor[1]) <= rad * 1.6]
        if not c: raise SystemExit('brak nabrzeża przy kotwicy %s' % (anchor,))
        return max(c, key=lambda q: q['L'] - 0.35 * math.hypot(q['mid'][0] - anchor[0], q['mid'][1] - anchor[1]))
    chosen = [pick_near(a) for a in tgts]
    berths = []
    def add_berths(q, grp, anchor=None):
        L = q['L']
        d = ((q['b'][0] - q['a'][0]) / L, (q['b'][1] - q['a'][1]) / L)
        seglen = sp.get('berth_len', 380) if anchor is None else 440   # nabrzeże docelowe: każdy odcinek >= 400 m (ULCV)
        n = max(1, int(round(L / seglen))) if anchor is None else max(1, int(L // seglen))
        seg = L / n
        idxs = list(range(n))
        cap = 6 if anchor is not None else 3
        if n > cap:
            if anchor is not None:
                t = (anchor[0] - q['a'][0]) * d[0] + (anchor[1] - q['a'][1]) * d[1]
                c0 = min(max(int(t // seg) - cap // 2, 0), n - cap)
            else:
                c0 = (n - cap) // 2
            idxs = list(range(c0, c0 + cap))
        nm = name_at(q['mid'])
        for j, k in enumerate(idxs):
            a = (q['a'][0] + d[0] * seg * k, q['a'][1] + d[1] * seg * k); b = (q['a'][0] + d[0] * seg * (k + 1), q['a'][1] + d[1] * seg * (k + 1))
            if seg > 150:      # zapas od końców, żeby statek nie dobijał w narożnik
                a = (a[0] + d[0] * 15, a[1] + d[1] * 15); b = (b[0] - d[0] * 15, b[1] - d[1] * 15)
            suf = '' if len(idxs) == 1 else 'ABCDEF'[j]
            base = (nm + ', nabrzeże ' if nm else 'Nabrzeże ') + str(grp) + suf
            berths.append(dict(a=a, b=b, w=q['w'], name=base, run=q))
    for gi, q in enumerate(chosen): add_berths(q, gi + 1, anchor=tgts[gi])
    target_idx = 0
    # dodatkowe nabrzeża: najdłuższe czyste odcinki w obszarze, rozstawione
    extra = [q for q in cand if q['clear'] and q['L'] >= 200 and q not in chosen]
    extra.sort(key=lambda q: -q['L'])
    picked = []
    for q in extra:
        if len(picked) >= sp.get('n_extra', 7): break
        if all(math.hypot(q['mid'][0] - p['mid'][0], q['mid'][1] - p['mid'][1]) > 350 for p in picked + chosen):
            picked.append(q)
    for gi, q in enumerate(picked): add_berths(q, len(chosen) + gi + 1)
    # nazwy unikalne
    seen = {}
    for b in berths:
        base = b['name']
        # numeracja w obrębie nazwy wody
    # --- tor podejścia i start
    tb = berths[target_idx]
    front = (tb['a'][0] * 0.5 + tb['b'][0] * 0.5 + tb['w'][0] * 90, tb['a'][1] * 0.5 + tb['b'][1] * 0.5 + tb['w'][1] * 90)
    path = route(mask, dist, xs, ys, ent, front)
    def clear(p):
        ix = int((p[0] - xs[0]) / RES); iy = int((p[1] - ys[0]) / RES)
        return float(dist[iy, ix]) if 0 <= ix < dist.shape[1] and 0 <= iy < dist.shape[0] else 0.0
    sm = smooth_path(path, 60, clear)
    # start wejścia i kurs
    p0 = sm[0]; ahead = sm[min(len(sm) - 1, 6)]
    entry = dict(x=round(float(p0[1]), 1), y=round(float(p0[0]), 1), psi=round(heading_deg(ahead[0] - p0[0], ahead[1] - p0[1]), 1))
    # oś kończymy 250 m przed nabrzeżem
    keep = []
    tm = ((tb['a'][0] + tb['b'][0]) / 2, (tb['a'][1] + tb['b'][1]) / 2)
    for p in sm:
        keep.append(p)
        if math.hypot(p[0] - tm[0], p[1] - tm[1]) < 250: break
    axis = [to_game(p) for p in keep]
    # bramka wyjścia: prostopadle do kursu w punkcie startu, rozciągnięta po wodzie
    def gate_at(pt, hdg, half=1500, back=0):
        h = math.radians(hdg); dE, dN = math.sin(h), math.cos(h); pE, pN = dN, -dE   # prostopadła (prawa burta)
        ends = []
        for sgn in (-1, 1):
            last = 0
            for t in range(0, half, 20):
                q = (pt[0] + sgn * pE * t, pt[1] + sgn * pN * t)
                ix = int((q[0] - xs[0]) / RES); iy = int((q[1] - ys[0]) / RES)
                if not (0 <= ix < mask.shape[1] and 0 <= iy < mask.shape[0]) or not mask[iy, ix]: break
                last = t
            ends.append((pt[0] + sgn * pE * (last + 30), pt[1] + sgn * pN * (last + 30)))
        return ends
    gate_pt = (entry['y'], entry['x'])
    gate = gate_at(gate_pt, entry['psi'])
    out = dict(
        water=[[to_game(p) for p in W.exterior.coords][:-1]],
        land=[dict(kind='shore', poly=[to_game(p) for p in h.coords][:-1]) for h in W.interiors],
        berths=[dict(name=b['name'], a=to_game(b['a']), b=to_game(b['b']), w=[round(b['w'][1], 3), round(b['w'][0], 3)]) for b in berths],
        quays=[dict(a=to_game(q['a']), b=to_game(q['b'])) for q in quays],
        lights=[], axis=axis, labels=[], entry=entry, exitGate=[to_game(g) for g in gate], target=target_idx,
        bounds=[n0, n1, e0, e1], stats=dict(vertices=len(W.exterior.coords) + sum(len(h.coords) for h in W.interiors), area_km2=round(W.area / 1e6, 2)),
    )
    if sp.get('transit_end'):
        te = sp['transit_end']
        pth = smooth_path(route(mask, dist, xs, ys, ent, te), 60, clear)
        out['transitAxis'] = [to_game(p) for p in pth]
        # bramka końca toru: 350 m przed końcem ścieżki (dziób dużego statku musi jeszcze być na wodzie), prostopadle do toru
        acc = 0.0; gi = len(pth) - 1
        while gi > 1 and acc < 350: acc += float(np.hypot(*(pth[gi] - pth[gi - 1]))); gi -= 1
        q = pth[gi]; prev = pth[max(0, gi - 3)]; nxt = pth[min(len(pth) - 1, gi + 3)]
        hd = heading_deg(nxt[0] - prev[0], nxt[1] - prev[1])
        fg = gate_at((q[0], q[1]), hd, half=700)
        out['farGate'] = [to_game(g) for g in fg]
    # kierunek wyjścia: kadłub ma stać dziobem w stronę toru wyjściowego
    back = None
    acc = 0.0
    for i in range(len(sm) - 1, 0, -1):
        acc += float(np.hypot(*(sm[i] - sm[i - 1])))
        if acc >= 450: back = sm[i - 1]; break
    if back is None: back = sm[0]
    lv = (back[0] - front[0], back[1] - front[1])          # kierunek odejścia (e, n)
    hd = (tb['w'][0], tb['w'][1])
    # domyślny kurs startu z gry: psi = atan2(-w_n, w_e) w układzie (n, e): wersor kursu (n, e) = (-w_e... ) liczymy tak samo jak template
    wN, wE = tb['w'][1], tb['w'][0]
    psi0 = math.atan2(-wN, wE)
    hN, hE = math.cos(psi0), math.sin(psi0)
    out['exitFlip'] = bool(hE * lv[0] + hN * lv[1] < 0)
    # etykiety: największe nazwane akweny w obszarze
    byname = {}
    for g, s_, c_, nm in r['water']:
        if not ok_name(nm) or s_ == 'ocean': continue
        try: gi = g.intersection(W)
        except Exception: continue
        if gi.is_empty or gi.area < 40000: continue
        byname.setdefault(nm, []).append(gi)
    labs = []
    for nm, gl in byname.items():
        u = unary_union(gl); p = u.representative_point()
        if focus_poly.contains(p): labs.append((u.area, nm, p))
    labs.sort(key=lambda t: -t[0]); chosen_l = []
    for ar, nm, p in labs:
        if all(math.hypot(p.x - q.x, p.y - q.y) > 700 for _, _, q in chosen_l): chosen_l.append((ar, nm, p))
        if len(chosen_l) >= 5: break
    out['labels'] = [dict(text=nm, x=round(p.y, 1), y=round(p.x, 1)) for _, nm, p in chosen_l]
    # położenie portu na mapie świata: środek nabrzeża docelowego
    lon_, lat_ = r['inv'](tm[0], tm[1])
    out['lat'] = round(lat_, 4); out['lon'] = round(lon_, 4)
    # ognisko widoku
    allp = np.array(keep + [tm] + ([tuple(pth[-1])] if sp.get('transit_end') else []))
    fe0, fe1 = allp[:, 0].min() - 600, allp[:, 0].max() + 600; fn0, fn1 = allp[:, 1].min() - 600, allp[:, 1].max() + 600
    out['focus'] = [round(max(fn0, n0)), round(min(fn1, n1)), round(max(fe0, e0)), round(min(fe1, e1))]
    return out


# ---------------------------------------------------------------------------------------------------------------------
# Przedłużenie mapy poza okno gry (naturalne krawędzie)
# Rdzeń portu (okno `win`) zostaje dokładnie taki jak był: z niego liczone są nabrzeża, tor, wejście i bramki. Dookoła dochodzi pas o szerokości
# `ext_m` (EXT_M w windows.py) z prawdziwymi wodami i lądami z Overture, uproszczony grubiej (EXT_SIMPLIFY). Woda połączona z wejściem (z rdzeniem)
# jest wodą żeglowną: gra liczy w niej kontakt z brzegiem. Pozostała woda (jeziora, odcięte baseny, rzeki bez połączenia) to `decor`: tylko rysunek.
# Dalej niż `ext` gra przedłuża to, co dotyka krawędzi, do końca mapy (woda zostaje wodą, ląd lądem): krawędź wielokąta leżąca na brzegu `ext` jest
# „otwartą wodą” i w grze nie ma tam ściany.
EXT_SIMPLIFY = float(os.environ.get('EXT_SIMPLIFY', 8.0))
def extend(pid, r, out):
    from windows import ext_box
    sp = r['spec']; n0, n1, e0, e1 = sp['win']; X = ext_box(pid); xn0, xn1, xe0, xe1 = X
    # `win`: dawne `bounds` (obwiednia danych okna gry, zaokrąglona do 10 m), zanim woda wyszła poza okno. Potrzebują jej narzędzia pracujące na oknie gry (world/make-vessels.py).
    _a = [p for ring in out['water'] for p in ring] + [p for l in out['land'] for p in l['poly']]
    r10 = lambda v: int(math.floor(v / 10 + 0.5) * 10)
    out['win'] = [r10(min(p[0] for p in _a)), r10(max(p[0] for p in _a)), r10(min(p[1] for p in _a)), r10(max(p[1] for p in _a))]
    win = box(e0, n0, e1, n1); xbox = box(xe0, xn0, xe1, xn1)
    tol = sp.get('ext_simplify', EXT_SIMPLIFY)
    comps = water_union(sp, r['water'], r['infra'], xbox, simp=tol)
    ent = Point(sp['entry'])
    entry_comp = next((c for c in comps if c.buffer(120).contains(ent)), None)
    if entry_comp is None: raise SystemExit(f'{pid}: entry nie w wodzie rozszerzonej; komponenty {len(comps)}')
    near = win.buffer(40)
    def tg(p):    # dalej niż 40 m od okna gry współrzędne w pełnych metrach (mniejszy plik, wizualnie bez różnicy)
        return to_game(p) if near.contains(Point(p)) else [round(p[1]), round(p[0])]
    core = r['W']
    band = win.buffer(-30)                      # pas 30 m wewnątrz okna zakłada się z rdzeniem, więc szew znika po sumie
    outer = entry_comp.difference(band)
    P = unary_union([core, outer]).buffer(0)
    P = max(polys_of(P), key=lambda g: g.area) if P.geom_type != 'Polygon' else P
    # komponent z wejściem (suma mogła zostawić odłączone kawałki)
    for c in polys_of(unary_union([core, outer]).buffer(0)):
        if c.buffer(1).contains(ent): P = c; break
    mh = sp.get('min_hole', 1500)
    P = Polygon(P.exterior, [h for h in P.interiors if Polygon(h).area >= mh]).buffer(0)
    P = max(polys_of(P), key=lambda g: g.area) if P.geom_type != 'Polygon' else P
    # decor: reszta wód rozszerzonego okna, bez cienkich pasków przy brzegu wody żeglownej
    rest = [c for c in comps if c is not entry_comp]
    left = entry_comp.difference(P.buffer(8)).buffer(-3).buffer(3)
    dmin = sp.get('decor_min', 6000)
    decor = []
    for g in polys_of(unary_union(rest + [left])):
        if g.area < dmin: continue
        holes = [h for h in g.interiors if Polygon(h).area >= mh]
        decor.append(dict(p=[tg(p) for p in g.exterior.coords][:-1], h=[[tg(p) for p in h.coords][:-1] for h in holes]))
    out['water'] = [[tg(p) for p in P.exterior.coords][:-1]]
    out['land'] = [dict(kind='shore', poly=[tg(p) for p in h.coords][:-1]) for h in P.interiors]
    out['decor'] = decor
    out['ext'] = [xn0, xn1, xe0, xe1]
    out['bounds'] = [xn0, xn1, xe0, xe1]
    out['stats'] = dict(vertices=len(P.exterior.coords) + sum(len(h.coords) for h in P.interiors), area_km2=round(P.area / 1e6, 2),
                        decor=len(decor), decor_vertices=sum(len(d['p']) + sum(len(h) for h in d['h']) for d in decor))
    return out
