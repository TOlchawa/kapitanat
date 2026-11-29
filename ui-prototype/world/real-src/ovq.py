import json, os, requests, time
import pyarrow.parquet as pq
import pyarrow as pa
from httpfile import HttpRangeFile
B='https://overturemaps-us-west-2.s3.amazonaws.com'
_idx={}
def idx(t):
    if t not in _idx: _idx[t]=json.load(open(os.path.join(os.path.dirname(__file__),'idx',t+'.json')))
    return _idx[t]
def query(t, bbox, cols=('id','geometry','subtype','class','names','bbox'), verbose=True):
    """bbox=(xmin,ymin,xmax,ymax) lon/lat. returns pyarrow table filtered by bbox overlap."""
    x0,y0,x1,y1=bbox
    out=[]
    nrg=0; nbytes=0
    for fe in idx(t):
        sel=[r for r in fe['rgs'] if r[3]>=x0 and r[2]<=x1 and r[5]>=y0 and r[4]<=y1]
        if not sel: continue
        f=HttpRangeFile(f"{B}/{fe['key']}")
        pf=pq.ParquetFile(f)
        avail=[c for c in dict.fromkeys(tuple(cols)+('bbox',)) if c in pf.schema_arrow.names]
        for r in sel:
            tb=pf.read_row_group(r[0],columns=avail)
            nrg+=1
            bb=tb.column('bbox').combine_chunks()
            import pyarrow.compute as pc
            m=pc.and_(pc.and_(pc.greater_equal(pc.struct_field(bb,'xmax'),x0),pc.less_equal(pc.struct_field(bb,'xmin'),x1)),
                      pc.and_(pc.greater_equal(pc.struct_field(bb,'ymax'),y0),pc.less_equal(pc.struct_field(bb,'ymin'),y1)))
            tb=tb.filter(m)
            if tb.num_rows: out.append(tb)
        nbytes+=f.bytes_fetched
    if verbose: print(f'  {t}: {nrg} row groups, {nbytes/1e6:.1f} MB fetched, rows {sum(t.num_rows for t in out)}')
    return pa.concat_tables(out) if out else None
