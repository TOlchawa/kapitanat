import sys, json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MP
def plot(pid, path=None):
    o = json.load(open(path or os.path.join(HERE, '..', 'real', f'{pid}.json')))
    n0, n1, e0, e1 = o['bounds']
    fig, ax = plt.subplots(figsize=(13, 13 * (n1 - n0) / (e1 - e0))); ax.set_facecolor('#d9cfae')
    for d in o.get('decor', []):
        ax.add_patch(MP([(p[1], p[0]) for p in d['p']], fc='#c9dff0', ec='#68a', lw=.4))
        for h in d['h']: ax.add_patch(MP([(p[1], p[0]) for p in h], fc='#d9cfae', ec='#a82', lw=.4))
    for w in o['water']: ax.add_patch(MP([(p[1], p[0]) for p in w], fc='#9ec7e8', ec='#246', lw=.5))
    for l in o['land']: ax.add_patch(MP([(p[1], p[0]) for p in l['poly']], fc='#d9cfae', ec='#a82', lw=.5))
    for q in o['quays']: ax.plot([q['a'][1], q['b'][1]], [q['a'][0], q['b'][0]], color='#888', lw=1.6)
    for i, b in enumerate(o['berths']):
        ax.plot([b['a'][1], b['b'][1]], [b['a'][0], b['b'][0]], color='#c00' if i == o.get('target', 0) else '#e80', lw=3)
        mx, my = (b['a'][1] + b['b'][1]) / 2, (b['a'][0] + b['b'][0]) / 2
        ax.annotate('', xy=(mx + b['w'][1] * 70, my + b['w'][0] * 70), xytext=(mx, my), arrowprops=dict(arrowstyle='->', color='#c60', lw=.8))
        ax.text(mx, my, str(i), fontsize=6, color='#400')
    ax.plot([p[1] for p in o['axis']], [p[0] for p in o['axis']], 'k--', lw=1.2)
    if o.get('transitAxis'): ax.plot([p[1] for p in o['transitAxis']], [p[0] for p in o['transitAxis']], 'b:', lw=1)
    g = o['exitGate']; ax.plot([g[0][1], g[1][1]], [g[0][0], g[1][0]], 'g-', lw=2)
    if o.get('farGate'): g = o['farGate']; ax.plot([g[0][1], g[1][1]], [g[0][0], g[1][0]], 'g-', lw=2)
    e = o['entry']; ax.plot(e['y'], e['x'], 'r^', ms=9); ax.annotate('', xy=(e['y'] + 400 * math.sin(math.radians(e['psi'])), e['x'] + 400 * math.cos(math.radians(e['psi']))), xytext=(e['y'], e['x']), arrowprops=dict(arrowstyle='->', color='r', lw=2))
    f = o['focus']; ax.plot([f[2], f[3], f[3], f[2], f[2]], [f[0], f[0], f[1], f[1], f[0]], 'm:', lw=1)
    ax.set_xlim(e0, e1); ax.set_ylim(n0, n1); ax.set_aspect(1); ax.grid(True, lw=.3, alpha=.5)
    ax.set_title(f"{pid} {o['stats']}")
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); fig.savefig(os.path.join(HERE, 'out', f'res_{pid}.png'), dpi=60, bbox_inches='tight'); plt.close(fig)
if __name__ == '__main__': plot(sys.argv[1])
