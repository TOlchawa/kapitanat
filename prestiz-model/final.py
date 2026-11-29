import math
from model import *
R0=10; K=2; M0=0.5
OFF={'dock':0.0,'exit':-0.5}
theta=lambda m: 0 if m<=M0 else K*R0*100**m
def fC(C): return 0.25+0.75*C
names={'feeder':'Feeder','pctc':'PCTC','ulcv':'ULCV','vlcc':'VLCC'}
print('== statki ==')
for sh in SH:
    for ld in ('laden','ballast'):
        d,st,tp=SH[sh][ld]; s=s_of(sh,ld)
        print(sh,ld,d,st,tp,'s=%.2f'%s)
print('== porty p ==')
rows=[]
for pid,g in G.items():
    ps=[sum(p_of(pid,sh)) for sh in SH]
    comp=p_of(pid,'ulcv')
    rows.append((pid,g['name'],round(g['wmin']),round(g['turn']),g['wind'][1],g['diff'],[round(x,1) for x in ps],[round(x,1) for x in comp]))
for r in sorted(rows,key=lambda r:r[6][0]): print(r)
print('== przykłady ==')
ex=[('sin','feeder','ballast','exit'),('sin','feeder','laden','dock'),('gdy','pctc','laden','dock'),('ham','pctc','laden','dock'),('ham','pctc','laden','exit'),('rtm','ulcv','laden','dock'),('cpt','vlcc','laden','dock'),('alg','vlcc','laden','dock')]
for pid,sh,ld,ty in ex:
    s=s_of(sh,ld); p=sum(p_of(pid,sh)); m=s+p+OFF[ty]
    print(pid,sh,ld,ty,'s=%.2f p=%.2f m=%.2f'%(s,p,m),'R(C=1)=%.3g'%(R0*100**m),'R(C=.78)=%.3g'%(R0*100**m*fC(.78)),'prog=%.3g'%theta(m),'poziom m=%.2f'%m)
print('== otwarte od startu ==')
combos=[]
for pid,g in G.items():
    for sh in SH:
        for ld in ('laden','ballast'):
            for ty in OFF:
                combos.append((s_of(sh,ld)+sum(p_of(pid,sh))+OFF[ty],pid,sh,ld,ty))
combos.sort()
print([ (round(c[0],2),c[1:]) for c in combos if c[0]<=M0])
import collections
for C in (0.75,0.95):
    f=fC(C); P=0; runs=0; seen={}; first={}
    for c in combos:
        k=(c[2],c[3])
        if k not in first: first[k]=c
    while runs<3000:
        allowed=[c for c in combos if theta(c[0])<=P]
        best=max(allowed,key=lambda c:c[0]); P+=R0*100**best[0]*f; runs+=1
        for k,c in first.items():
            if k not in seen and theta(c[0])<=P: seen[k]=runs
        if best==combos[-1]: break
    print('C=',C,'szczyt po',runs,'zaliczeniach; P=%.3g'%P)
    for k,r in sorted(seen.items(), key=lambda x:x[1]): print('  ',k,'otwarty po',r,'próg %.3g'%theta(first[k][0]), 'najłatwiejszy', first[k][1:], 'm=%.2f'%first[k][0])
# poziomy
for lv in range(0,7): print('m',lv,'próg %.3g'%theta(lv), 'nagroda %.3g'%(R0*100**lv))
