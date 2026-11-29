import sys, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MP
from windows import WIN
from portlib import *
def draw(pid):
    bb = WIN[pid]; lat0 = (bb[1]+bb[3])/2; lon0 = (bb[0]+bb[2])/2
    water, infra, fwd, inv = load_raw(pid, lat0, lon0)
    W = (bb[2]-bb[0]) * 111320*math.cos(math.radians(lat0)); H = (bb[3]-bb[1]) * M_LAT
    fig, ax = plt.subplots(figsize=(12, 12*H/W)); ax.set_facecolor('#e8dcc0')
    for g, s, c, n in water:
        for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
            ax.add_patch(MP(list(p.exterior.coords), fc='#9ec7e8', ec='#357', lw=.3, zorder=1))
            for h in p.interiors: ax.add_patch(MP(list(h.coords), fc='#e8dcc0', ec='#a82', lw=.3, zorder=2))
    cols = {'pier': '#c33', 'quay': '#0a0', 'breakwater': '#a0a', 'dam': '#a0a', 'lock': '#00f', 'weir': '#00f', 'retaining_wall': '#888'}
    for g, s, c, n in infra:
        col = cols.get(s if s in ('pier', 'quay') else c, '#888')
        for gg in (g.geoms if hasattr(g, 'geoms') else [g]):
            if gg.geom_type == 'Polygon': ax.plot(*gg.exterior.xy, color=col, lw=.8, zorder=3)
            elif gg.geom_type == 'LineString': ax.plot(*gg.xy, color=col, lw=.8, zorder=3)
    ax.set_xlim(-W/2, W/2); ax.set_ylim(-H/2, H/2); ax.set_aspect(1)
    ax.set_title(f'{pid}  lat0 {lat0:.4f} lon0 {lon0:.4f}  {W/1000:.1f}x{H/1000:.1f} km'); ax.grid(True, lw=.3, alpha=.5)
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); fig.savefig(os.path.join(HERE, 'out', f'ov_{pid}.png'), dpi=65, bbox_inches='tight'); plt.close(fig)
for pid in sys.argv[1:]: draw(pid)
