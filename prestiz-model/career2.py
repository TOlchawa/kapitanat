import math, sys
from model import *
R0=10; K=float(sys.argv[1]) if len(sys.argv)>1 else 2; C=float(sys.argv[2]) if len(sys.argv)>2 else 0.75
f=0.25+0.75*C
OFF={'dock':0.0,'exit':-0.5}
combos=[]
for pid,g in G.items():
    for sh in SH:
        for ld in ('laden','ballast'):
            for ty in OFF:
                m=s_of(sh,ld)+sum(p_of(pid,sh))+OFF[ty]
                combos.append((m,pid,sh,ld,ty))
combos.sort()
theta=lambda m: K*R0*100**m
P=0; runs=0; seen={}; log=[]
firstopen={}
for c in combos:
    k=(c[2],c[3])
    if k not in firstopen: firstopen[k]=c
print('K',K,'C',C,'f',round(f,3))
for k,c in firstopen.items(): print('najłatwiejszy manewr', k, 'm=%.2f'%c[0], c[1], c[4], 'próg=%.3g'%theta(c[0]))
hist=[]
while runs<2000:
    allowed=[c for c in combos if theta(c[0])<=P or c[0]<=0.0+1e-9 and False]
    if not allowed:
        # start: the only way is the easiest manoeuvre (tutorial): open threshold zero for the very first
        allowed=[combos[0]]
    best=max(allowed,key=lambda c:c[0])
    P+=R0*100**best[0]*f; runs+=1
    hist.append((runs,P,best))
    for k,c in firstopen.items():
        if k not in seen and theta(c[0])<=P: seen[k]=runs
    if best==combos[-1]: break
for k,r in sorted(seen.items(), key=lambda x:x[1]): print('po',r,'zaliczeniach otwarty',k)
print('runs do szczytu',runs,'P=%.3g'%P, 'najtrudniejszy', combos[-1])
for r,P_,b in hist[:: max(1,len(hist)//15)]: print(r,'P=%.3g'%P_,'gra m=%.2f'%b[0],b[1:])
