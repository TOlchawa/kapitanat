import sys, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MP
from windows import WIN
from portlib import *
pid=sys.argv[1]; lat0=float(sys.argv[2]); lon0=float(sys.argv[3]); e0,e1,n0,n1=map(float,sys.argv[4:8]); step=float(sys.argv[8]) if len(sys.argv)>8 else 500
water,infra,fwd,inv=load_raw(pid,lat0,lon0)
W=e1-e0;H=n1-n0
fig,ax=plt.subplots(figsize=(12,12*H/W)); ax.set_facecolor('#e8dcc0')
for g,s,c,n in water:
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
        ax.add_patch(MP(list(p.exterior.coords),fc='#9ec7e8',ec='#357',lw=.3,zorder=1))
        for h in p.interiors: ax.add_patch(MP(list(h.coords),fc='#e8dcc0',ec='#a82',lw=.3,zorder=2))
cols={'pier':'#c33','quay':'#0a0','breakwater':'#a0a','dam':'#a0a','lock':'#00f','weir':'#00f','retaining_wall':'#888'}
for g,s,c,n in infra:
    col=cols.get(s if s in('pier','quay') else c,'#888')
    for gg in (g.geoms if hasattr(g,'geoms') else [g]):
        if gg.geom_type=='Polygon': ax.plot(*gg.exterior.xy,color=col,lw=.9,zorder=3)
        elif gg.geom_type=='LineString': ax.plot(*gg.xy,color=col,lw=.9,zorder=3)
import numpy as np
ax.set_xticks(np.arange(math.ceil(e0/step)*step,e1,step)); ax.set_yticks(np.arange(math.ceil(n0/step)*step,n1,step))
ax.tick_params(labelsize=7)
ax.set_xlim(e0,e1); ax.set_ylim(n0,n1); ax.set_aspect(1); ax.grid(True,lw=.4,alpha=.6)
# nazwy
seen=set()
for g,s,c,n in water:
    if n and n not in seen and g.centroid.x>e0 and g.centroid.x<e1 and g.centroid.y>n0 and g.centroid.y<n1:
        seen.add(n); p=g.representative_point(); ax.text(p.x,p.y,n,fontsize=6,color='#024')
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); fig.savefig(os.path.join(HERE, 'out', f'z_{pid}.png'),dpi=70,bbox_inches='tight')
