import re, math
import numpy as np

def load(root):
    f=next(root.glob('*.wrl'));info={r[0]:r[1] for r in (l.split('\t') for l in f.with_suffix('.wri').read_text('utf8',errors='replace').splitlines()) if len(r)>1};data=f.read_text('utf8',errors='ignore');groups={};stack=[]
    sections=re.split(r'(?m)^(\t*)DEF (ID\d+) Transform \{',data)[1:]
    for indent,key,block in zip(*[iter(sections)]*3):
        head,*shapes=block.split('Shape {');m=np.eye(4)
        for field in ['translation','rotation']:
            match=re.search(field+r' ([^\n]+)',head)
            if not match:continue
            v=np.fromstring(match[1],sep=' ')
            if field=='translation':m[:3,3]=v
            else:
                a,b,c,t=v;K=np.array([[0,-c,b],[c,0,-a],[-b,a,0]]);m[:3,:3]+=math.sin(t)*K+(1-math.cos(t))*(K@K)
        while stack and stack[-1][0]>=len(indent):stack.pop()
        if stack:m=stack[-1][1]@m
        stack.append((len(indent),m,key));top=stack[0][2];tag=info.get(key,'');groups[key]=[top,tag,[],[]]
        for shape in shapes:
            if 'geometry IndexedFaceSet' not in shape:continue
            pts=np.fromstring(shape.split('point [',1)[1].split(']',1)[0].replace(',',' '),sep=' ').reshape(-1,3)
            idx=np.fromstring(shape.split('coordIndex [',1)[1].split(']',1)[0].replace(',',' '),dtype=np.int32,sep=' ').reshape(-1,4)[:,:3]
            color=re.search(r'diffuseColor ([^\n]+)',shape);rgb=np.fromstring(color[1],sep=' ') if color else [.72]*3
            pts=pts@m[:3,:3].T+m[:3,3];groups[key][2].append(pts[idx].reshape(-1,3));groups[key][3].append(np.tile(rgb,(idx.size,1)))
    return groups
