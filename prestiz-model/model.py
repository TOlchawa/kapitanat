import json, math
G=json.load(open('geom.json'))
L2=math.log2
# wskaźniki statków z sim (exp1.json): masa [kt], droga hamowania [km], T' ; B [m]
SH={
 'feeder':{'laden':(20.4,1.2,0.74),'ballast':(13.2,0.94,0.74),'B':23.0,'name':'Feeder'},
 'pctc':{'laden':(40,2.0,1.05),'ballast':(27,1.64,1.05),'B':35.0,'name':'PCTC'},
 'ulcv':{'laden':(266.2,4.8,1.57),'ballast':(171.9,3.7,1.54),'B':61.5,'name':'ULCV'},
 'vlcc':{'laden':(358.2,4.95,2.15),'ballast':(134.2,2.78,2.01),'B':58.0,'name':'VLCC'},
}
REF=SH['feeder']['ballast']
def s_of(ship,load):
    d,st,tp=SH[ship][load]
    return (L2(d/REF[0])+L2(st/REF[1])+L2(tp/REF[2]))/3
Q0=8; V0=5
def p_of(port,ship):
    g=G[port]; B=SH[ship]['B']
    q=g['wmin']/B
    ds=0 if q>=Q0 else L2((Q0-1)/max(q-1,0.25))
    ds=min(ds,3.5)
    db=L2(1+g['turn']/360)
    V=g['wind'][1]
    dw=max(0,2*L2(V/V0))
    return ds,db,dw
if __name__=='__main__':
    print('s:')
    for sh in SH:
        for ld in ('laden','ballast'): print(sh,ld,round(s_of(sh,ld),2), '100^s=%.3g'%(100**s_of(sh,ld)))
    print()
    print('port  name  wmin turn V | feeder p (sp,b,w,sum) | ulcv p')
    for pid,g in G.items():
        r=[]
        for sh in ('feeder','pctc','ulcv','vlcc'):
            a=p_of(pid,sh); r.append(round(sum(a),2))
        print(pid, g['name'][:18].ljust(18), round(g['wmin']), round(g['turn']), g['wind'][1], '|', r, '| diff',g['diff'])
