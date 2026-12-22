import sys,subprocess,numpy as np
v,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); W,H=108,192
raw=subprocess.run(['ffmpeg','-v','error','-i',v,'-an','-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
f=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.float32); m=np.r_[0,np.abs(np.diff(f,axis=0)).mean((1,2))]; print(v.split('/')[-1],'frames',len(f),np.round(m[a:b],2))
