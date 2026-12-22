# quick render check: cuts, joins between machines, flicker, frozen and black frames
import sys,subprocess,json,numpy as np
W,H=108,192; raw=subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-an','-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
f=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.float32); n=len(f); lum=f.mean((1,2)); mad=np.r_[0,np.abs(np.diff(f,axis=0)).mean((1,2))]
plan=[round(c['s']*30) for c in json.load(open('work/cuts.json'))[1:]]; seams=[int(i*2226/40) for i in range(1,40)]
near=lambda i:any(abs(p-i)<=1 for p in plan)
nb=lambda s:float(np.median(np.r_[mad[s-4:s],mad[s+1:s+5]]))
det=[i for i in range(1,n) if mad[i]>max(6,3*np.median(np.r_[mad[max(1,i-6):i],mad[i+1:i+7]]))]
print('frames',n,'| cuts missed',[p for p in plan if not any(abs(p-d)<=1 for d in det)],'| other jumps',[round(d/30,2) for d in det if not near(d)])
print('jumps at machine joins',[(s,round(s/30,2),round(float(mad[s]),2),round(nb(s),2)) for s in seams if mad[s]>2*nb(s)+.4 and not near(s)])
print('flicker',[round(i/30,2) for i in range(1,n-1) if abs(lum[i]-(lum[i-1]+lum[i+1])/2)>4 and not near(i)])
print('frozen',[round(i/30,2) for i in range(2,n) if mad[i]<.02],'| black',[round(i/30,2) for i in range(n) if lum[i]<8])
import math
late=[]
for c in json.load(open('work/cuts.json'))[1:]:
    p=math.floor(c['s']*30+.5); w=mad[p-1:p+3]; k=p-1+int(w.argmax())
    if k!=p and k!=math.floor(c['s']*30+.4999): late.append((c['id'],p,k))
print('cuts off by a frame',late)
