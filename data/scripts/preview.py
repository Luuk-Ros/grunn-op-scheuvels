import matplotlib,json;matplotlib.use('Agg');import matplotlib.pyplot as plt
from matplotlib.path import Path as P;from matplotlib.patches import PathPatch
import sys;O='data/out/';L=lambda n:json.load(open(O+n))
fig,ax=plt.subplots(figsize=(20,18))
def d(p,**k):
    v=[];c=[]
    for r in [p['outer']]+p.get('holes',[]):v+=r+[r[0]];c+=[1]+[2]*(len(r)-1)+[79]
    ax.add_patch(PathPatch(P([(x,-z) for x,z in v],c),**k))
import os
if os.path.exists(O+'surfaces.json'):
    col=dict(road='#888',cycle='#c66',pavement='#ddb',square='#fc8',grass='#8c8',quay='k',yard='#eee',rail='#a5a');col['ice-far']='#cdf';col['motorway']='#444'
    for s in L('surfaces.json'):d(s,fc=col[s['kind']],ec='none')
for w in L('water.json'):d(w,fc='#7bf',ec='b',lw=.5)
for b in L('buildings.json'):d(b,fc='#c55' if b.get('src') else '#777',ec='w',lw=.2)
for b in L('bridges.json'):
    d(b,fc='r',ec='k',alpha=.7);a=b['axis'];ax.plot([q[0] for q in a],[-q[1] for q in a],'y');ax.text(a[0][0],-a[0][1],b['name'],fontsize=9)
for n,c in(('trees','g'),('lamps','orange')):
    if os.path.exists(O+n+'.json'):
        t=L(n+'.json');ax.scatter([q['x'] for q in t],[-q['z'] for q in t],s=2,c=c,zorder=5)
ax.autoscale();ax.set_aspect('equal');plt.tight_layout();plt.savefig('raw/prev.png',dpi=100)
