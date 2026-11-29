import sys, os, pickle, time
HERE = os.path.dirname(os.path.abspath(__file__))
import shapely.wkb as wkb
from ovq import query
from windows import WIN
os.makedirs(os.path.join(HERE,'raw'),exist_ok=True)
WATER_SKIP={'swimming_pool','stream','ditch','drain','pond','waterfall','cape'}
def fetch(pid):
    out=os.path.join(HERE,'raw',f'{pid}.pkl')
    if os.path.exists(out): return
    bb=WIN[pid]; t=time.time()
    res={'bbox':bb}
    tb=query('water',bb,cols=('id','geometry','subtype','class','names'),verbose=False)
    rows=[]
    for g,s,c,n in zip(tb['geometry'].to_pylist(),tb['subtype'].to_pylist(),tb['class'].to_pylist(),tb['names'].to_pylist()):
        if c in WATER_SKIP: continue
        rows.append((g,s,c,(n or {}).get('primary')))
    res['water']=rows
    tb=query('infrastructure',bb,cols=('id','geometry','subtype','class','names'),verbose=False)
    rows=[]
    for g,s,c,n in zip(tb['geometry'].to_pylist(),tb['subtype'].to_pylist(),tb['class'].to_pylist(),tb['names'].to_pylist()):
        if s in ('pier','quay') or (s=='water' and c in ('breakwater','dam','lock','weir')) or (s=='barrier' and c in ('retaining_wall',)):
            rows.append((g,s,c,(n or {}).get('primary')))
    res['infra']=rows
    pickle.dump(res,open(out,'wb'))
    print(pid,'water',len(res['water']),'infra',len(res['infra']),round(time.time()-t),'s',flush=True)
if __name__=='__main__':
    for pid in sys.argv[1:] or WIN: fetch(pid)
