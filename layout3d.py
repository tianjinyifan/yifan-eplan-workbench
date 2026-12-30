import json
from pathlib import Path
import clr
clr.AddReference('WindowsBase');clr.AddReference('PresentationCore');clr.AddReference('Eplan.EplApi.HEServicesu')
from System import String,Array
from System.Windows.Media.Media3D import Quaternion,Vector3D
from Eplan.EplApi.DataModel import PropertyValue
from Eplan.EplApi.DataModel.E3D import InstallationSpace,MountingPanel,Component,MountingRail,Duct
from Eplan.EplApi.HEServices import Export3D
stock={}
library={'stock':[],'meta':{},'wires':{}}
from part_library import extend
extend(library)
stock.update({p['model']:p for p in library['stock']})
def prop(t):return PropertyValue.op_Implicit(String(t))
def bounds(c):
    b=c.GetBoundingBox(True)
    return [round(v,3) for v in (b.X,b.Y,b.Z,b.SizeX,b.SizeY,b.SizeZ)]
def walk(o):
    for c in o.Children:
        yield c
        if c.Children.Length:yield from walk(c)
def create(project,root):
    p=json.loads((root/'工作台项目.json').read_text('utf8'))
    s=InstallationSpace();s.Create(project,'S1');s.Properties.INSTALLATIONSPACE_DESIGNATION=prop('S1')
    from rulebook import resolve
    cfg=resolve(p)
    W,H,D=p['w'],p['h'],p['d'];expected={}
    # 所有尺寸预设通过安装面构建，不读取柜体宏。
    pw,ph=p.get('plate',[W-50,H-50])
    left,top,back=(W-pw)/2,(H+ph)/2,D-25.
    front=0.;doorTop=H
    mp=MountingPanel();mp.Create(project,float(ph),float(pw),3.)
    mp.SetParent(s,False);mp.Move(left,back+3,H-top);mp.Name='+C01-MP100'
    door=MountingPanel();door.Create(project,float(H),float(W),2.)
    door.SetParent(s,False);door.Move(0.,2.,0.);door.Name='+C01-MP101'
    sockets={}
    for d in p['items']:
        tag=d['id'];model=d['model'];k=d['k'];w,h,f=d['w'],d['h'],d['f'];real=p.get('useNativeParts',False) and model in stock and stock[model]['k']==k;vertical=k>=17 and w<h
        if k<17 and real and (abs(w-stock[model]['w'])>=.1 or abs(h-stock[model]['h'])>=.1):real=False
        if k>=17 and real and abs(min(w,h)-stock[model]['h'])>=.1:real=False
        if real:
            c={17:MountingRail,18:Duct}.get(k,Component)()
            if k>=17:c.Create(project,model,'1',float(max(w,h)))
            else:c.Create(project,library['meta'][model]['article'],'1')
        else:
            c=MountingPanel();c.Create(project,float(h),float(w),float(max(3,min(5000 if f==6 else 150,d.get('depth',35)))))
        c.SetParent(mp if f==1 else door if f==2 else s,False)
        mat=c.AbsoluteTransformation
        if real and abs(bounds(c)[4]-(w if vertical else h)) < abs(bounds(c)[5]-(w if vertical else h)):mat.Rotate(Quaternion(Vector3D(1.,0.,0.),90.))
        if vertical and real:mat.Rotate(Quaternion(Vector3D(0.,1.,0.),-90.))
        if f in (3,4,5):mat.Rotate(Quaternion(Vector3D(0.,0.,1.),{3:-90.,4:90.,5:180.}[f]))
        if f==6:mat.Rotate(Quaternion(Vector3D(1.,0.,0.),-90.))
        c.AbsoluteTransformation=mat
        x,y,z,sx,sy,sz=bounds(c);u=d['x']+w/2;v=d['y']+h/2
        rail=any(r['k']==17 and r['f']==f and r['x']<=u<=r['x']+r['w'] and r['y']<=v<=r['y']+r['h'] for r in p['items']) and k<17
        X=left+u if f==1 else u;Z=(top if f==1 else doorTop)-v;Y=(back-(15 if rail else 0)-sy/2) if f==1 else front+sy/2-min({'NP2-BD21':27.,'NP2-BS542':32.}.get(model,16.),sy*.5)
        if f in (3,4):X=(-sx/2 if f==3 else W+sx/2);Y=front+(D-u if f==3 else u)
        if f==5:X=W-u;Y=front+D+sy/2
        if f==6:Y=front+D-v;Z=doorTop+sz/2
        if model=='RXM2AB1BD' and f==1:
            socket=MountingPanel();socket.Create(project,95.,27.,33.);socket.SetParent(mp,False)
            mat=socket.AbsoluteTransformation;mat.Rotate(Quaternion(Vector3D(1.,0.,0.),90.));socket.AbsoluteTransformation=mat
            a,b,h0,sw,sd,sh=bounds(socket)
            if max(abs(sw-27),abs(sh-95),abs(sd-33))>.1:raise ValueError('底座尺寸异常 '+tag)
            cy=back-(15 if rail else 0)-sd/2
            socket.Move(X-a-sw/2,cy-b-sd/2,Z-h0-sh/2);socket.Name='='+cfg['function']+'+'+cfg['location']+'-XS'+tag
            socket.Properties.FUNC_TEXT=prop('继电器底座示意 / RXZE2S108M 待核');sockets[str(socket.Name)]=bounds(socket);Y-=sd
        c.Move(X-x-sx/2,Y-y-sy/2,Z-z-sz/2)
        c.Name='='+cfg['function']+'+'+(cfg['door'] if f==2 else cfg['location'])+'-'+tag;c.Properties.FUNC_TEXT=prop(('' if real else '占位 / ')+model)
        b=bounds(c);refs=[str(a.PartNr) for a in c.ArticleReferences];print(tag,c.GetType().Name,c.Name,b,refs,flush=True)
        expected[tag]=dict(name=str(c.Name),model=model,real=real,face=f,box=b,kind=c.GetType().Name,refs=refs,center=[X,Y,Z])
    paths=[]
    if p.get('route3d'):
        from Eplan.EplApi.DataModel.E3D import RoutingSpline
        from Eplan.EplApi.Base import PointD3D
        from math import dist
        for i,w in enumerate(p['wires']):
            pts=[];lane=(i%11-5)*2.2;depth=(i//11%6)*2
            if any(q[2] not in (1,2,6) for q in w['path']):continue
            for x,y,face,offset in w.get('space',[]):
                if face not in [1,2,6]:break
                point=[left+x,back-offset,top-y] if face==1 else [x,front-offset,doorTop-y]
                if face==6:point=[x,front+D-y,doorTop+offset]
                if not pts or dist(pts[-1],point)>.1:pts.append(point)
            for j,(x,y,face) in enumerate([] if pts else w['path']):
                if face not in [1,2,6]:break
                if 0<j<len(w['path'])-1:
                    y+=lane
                    if 1<j<len(w['path'])-2:x+=lane if face==1 else abs(lane)
                point=[left+x,back-52-depth,top-y] if face==1 else [x,front+62+depth,doorTop-y]
                if face==6:point=[x,front+D-y,doorTop-18]
                if not pts or dist(pts[-1],point)>.1:pts.append(point)
            else:
                if len(pts)<2:continue
                dense=[pts[0]]
                for a,b in zip(pts,pts[1:]):
                    if dist(a,b)>35:
                        for t in [12/dist(a,b),1-12/dist(a,b)]:dense.append([v+(u-v)*t for v,u in zip(a,b)])
                    dense.append(b)
                curve=RoutingSpline();curve.Create(s,Array[PointD3D]([PointD3D(*pt) for pt in dense]))
                paths.append(dict(no=w['no'],article=w.get('article'),diameter=library['wires'].get(w.get('article'),{}).get('diameter'),a=w['a'],b=w['b'],color=w['color'],coords=pts,length=curve.GeometricalLength))
        print('SPLINES',len(paths),flush=True)
    return dict(sockets=sockets,items=expected,paths=paths,cabinet=p.get('cabinet'),front=front)
def verify(project,root,report):
    s=next(o for o in project.InstallationSpaces if o.Properties.INSTALLATIONSPACE_DESIGNATION.ToString()=='S1')
    objects=list(walk(s));index={str(c.Name):c for c in objects if hasattr(c,'Name') and '-' in str(c.Name)}
    for tag,d in report['items'].items():
        c=index[d['name']];b=bounds(c)
        if not d['name'].endswith('-'+tag) or any(abs(b[i]+b[i+3]/2-d['center'][i])>.15 for i in range(3)):raise ValueError('坐标或位号异常 '+tag+str(b))
        if d['real'] and library['meta'][d['model']]['article'] not in [str(a.PartNr) for a in c.ArticleReferences]:raise ValueError('部件号异常 '+tag)
    for name,b in report['sockets'].items():
        if any(abs(u-v)>.15 for u,v in zip(bounds(index[name]),b)):raise ValueError('底座回读异常 '+name)
    print('VERIFIED SOCKETS',len(report['sockets']),flush=True)
    if report.get('paths'):
        checked=0
        for route in report['paths']:
            for key,j in [('a',0),('b',-1)]:
                tag=route[key].split(':')[0];box=next((box for name,box in report['sockets'].items() if name.endswith('-XS'+tag)),None)
                if box:
                    if not all(box[k]-.1<=v<=box[k]+box[k+3]+.1 for k,v in enumerate(route['coords'][j])):raise ValueError('接线未落到底座 '+route[key])
                    checked+=1
        print('VERIFIED SOCKET ENDS',checked,flush=True)
        actual=sorted(o.GeometricalLength for o in objects if o.GetType().Name=='RoutingSpline')
        expected=sorted(w['length'] for w in report['paths'])
        if len(actual)!=len(expected) or any(abs(a-b)>.1 for a,b in zip(actual,expected)):raise ValueError('三维路径回读不匹配 '+str(len(actual)))
        print('VERIFIED ROUTING SPLINES',len(actual),flush=True)
    report['objects']=len(objects);report['space']='S1'
    (root/'三维回读.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
    Export3D().InstallationSpacesToVrml(Array[InstallationSpace]([s]),str(root))
