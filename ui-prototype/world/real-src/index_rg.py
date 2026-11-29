"""Build row-group bbox index for Overture base theme files (cached to json)."""
import json, re, sys, time, requests, os
HERE = os.path.dirname(os.path.abspath(__file__))
import pyarrow.parquet as pq
from concurrent.futures import ThreadPoolExecutor
from httpfile import HttpRangeFile
REL='release/2026-11-18.0'
B='https://overturemaps-us-west-2.s3.amazonaws.com'
TYPES=sys.argv[1:] or ['water','infrastructure','land_use','land']
def list_files(t):
    r=requests.get(f'{B}/?prefix={REL}/theme%3Dbase/type%3D{t}/',timeout=60).text
    return re.findall(r'<Key>(.*?)</Key>',r)
def index_file(key):
    f=HttpRangeFile(f'{B}/{key}')
    md=pq.ParquetFile(f).metadata
    # find column idx for bbox fields
    rgs=[]
    names=[md.row_group(0).column(j).path_in_schema for j in range(md.num_columns)]
    ix={n:names.index(n) for n in ('bbox.xmin','bbox.xmax','bbox.ymin','bbox.ymax')}
    for i in range(md.num_row_groups):
        rg=md.row_group(i)
        s={n:rg.column(j).statistics for n,j in ix.items()}
        rgs.append([i,rg.num_rows,s['bbox.xmin'].min,s['bbox.xmax'].max,s['bbox.ymin'].min,s['bbox.ymax'].max])
    return {'key':key,'size':f.size,'rgs':rgs}
os.makedirs(os.path.join(HERE,'idx'),exist_ok=True)
for t in TYPES:
    out=os.path.join(HERE,'idx',f'{t}.json')
    if os.path.exists(out): continue
    keys=[k for k in list_files(t) if k.endswith('.parquet')]
    t0=time.time()
    with ThreadPoolExecutor(8) as ex: res=list(ex.map(index_file,keys))
    json.dump(res,open(out,'w'))
    print(t,len(keys),'files',sum(len(r['rgs']) for r in res),'rowgroups',round(time.time()-t0),'s',flush=True)
