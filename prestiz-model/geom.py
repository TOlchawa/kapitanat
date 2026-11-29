import json, math, numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely import make_valid
P=json.load(open('../ui-prototype/world/ports.json'))
out={}
for x in P:
    if x['id']=='cw' or not x.get('axis'): continue
    W=unary_union([make_valid(Polygon(p)) for p in x['water']])
    L=unary_union([make_valid(Polygon(l['poly'])) for l in x['land']]) if x['land'] else Polygon()
    free=W.difference(L)
    ax=np.array(x['axis'],float)
    # resample every 25 m
    ls=LineString(ax); n=int(ls.length//25)
    pts=[ls.interpolate(i*25) for i in range(n+1)]
    widths=[]; 
    for i,pt in enumerate(pts):
        a=ls.interpolate(max(0,i*25-25)); b=ls.interpolate(min(ls.length,i*25+25))
        d=np.array([b.x-a.x,b.y-a.y]); nd=np.linalg.norm(d)
        if nd==0: continue
        d/=nd; nrm=np.array([-d[1],d[0]])
        seg=LineString([(pt.x-nrm[0]*3000,pt.y-nrm[1]*3000),(pt.x+nrm[0]*3000,pt.y+nrm[1]*3000)])
        inter=free.intersection(seg)
        parts=[inter] if inter.geom_type=='LineString' else [g for g in getattr(inter,'geoms',[]) if g.geom_type=='LineString']
        w=None
        for g in parts:
            if g.distance(pt)<1.0: w=g.length
        if w is None: w=0
        widths.append(w)
    widths=np.array(widths)
    # heading change
    hd=[]
    for i in range(0,len(ax)-1):
        hd.append(math.degrees(math.atan2(ax[i+1][1]-ax[i][1], ax[i+1][0]-ax[i][0])))
    hd=np.unwrap(np.radians(hd)); hd=np.degrees(hd)
    # smooth, total turn on 100 m
    turn=np.abs(np.diff(hd)).sum()
    out[x['id']]=dict(name=x['name'],diff=x['diff'],len=ls.length,wmin=float(np.percentile(widths,2)),wp10=float(np.percentile(widths,10)),wmed=float(np.median(widths)),turn=float(turn),wind=x['wind'],berths=len(x['berths']))
    print(x['id'],x['diff'],round(ls.length),'wmin(p2)',round(out[x['id']]['wmin']),'p10',round(out[x['id']]['wp10']),'med',round(out[x['id']]['wmed']),'turn',round(turn),'wind',x['wind'],'berths',len(x['berths']))
json.dump(out,open('geom.json','w'),indent=1)
