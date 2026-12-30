from pathlib import Path
import json,csv
from collections import Counter
lib={'stock':[],'meta':{},'wires':{}}
from part_library import extend
extend(lib)
spec={row['model']:row for row in lib['stock']}
def binding(d):
    s=spec.get(d['model']);k=d['k']
    if s and k==s['k'] and (max(abs(s[i]-d[i]) for i in 'wh')<.1 if k<17 else abs(s['h']-min(d['w'],d['h']))<.1):return lib['meta'][d['model']]
    return {}
def audit(p,root):
    rows=[['设备标识','工作台型号','EPLAN 部件号','接线点图样','图样点数','三维来源','EDP 校验码']];points=[['编号','线号','端点','实际端子','X mm','Y mm','Z mm','图样最小截面','图样最大截面','剥线 mm','检查结果']];devices={d['id']:d for d in p['items']};n=0
    for d in devices.values():
        a=binding(d);n+=bool(a)
        if d.get('manualPart') and not a:
            rows.append([d['id'],d['model'],'','',0,'说明书简模 · '+str(d.get('source','')),'']);continue
        rows.append([d['id'],d['model'],a.get('article'),a.get('pattern'),len(a.get('pins',{})),a.get('macro') or ('原厂尺寸 · 无三维宏' if a.get('outline') else 'EPLAN 型材' if a else '待匹配'),a.get('checksum')])
    vx=p.get('cabinet') in ('RIT.8886000','RIT.8885000');rows.append(['柜体','%s×%s×%s'%(p['w'],p['h'],p['d']),p.get('cabinet') if vx else '',None,None,'Rittal VX 同尺寸参考宏，原 BOM 仿威图' if p.get('cabinetReference') else 'Rittal VX' if vx else '待选型','']);
    for nr,quantity in Counter(w.get('article') for w in p['wires']).items():
        v=lib['wires'].get(nr);rows.append(['导线 × '+str(quantity),f"{v['area']} mm² {v['code']}" if v else None,nr,None,None,'外径 %g mm'%v['diameter'] if v else '未绑定线材部件',v['checksum'] if v else ''])
    counts=Counter(w[t] for w in p['wires'] for t in 'ab');matched=0
    for w in p['wires']:
        for t in 'ab':
            end=w[t];id,pin=end.split(':');a=binding(devices[id]).get('pins',{}).get(pin);row=[w['no'],w.get('net'),end]
            if devices[id]['model']=='RXM2AB1BD' and devices[id]['f']==1:
                coords={'12':[20,75,33],'8':[20,85,23],'13':[7,0,22],'14':[20,0,22],'1':[7,95,13],'4':[20,95,13],'5':[7,85,23],'9':[7,75,33]}
                points.append(row+['XS'+id+':'+pin]+coords.get(pin,['']*3)+['']*3+['RXZE2S108M 底座示意，型号及端位待核']);continue
            if not a:points.append(row+['']*7+['逻辑分支，需分配到 TB2' if devices[id]['model']=='WDR-480-24' else '底座待选' if devices[id]['model']=='RXM2AB1BD' else '定位待核']);continue
            matched+=1;warn=[]
            if not a['ydir'] and not a.get('zdir'):warn.append('出线方向待核')
            if not w['area']:warn.append('截面待核')
            elif w['area']<a['mincrosssection'] or 0<a['maxcrosssection']<w['area']:warn.append('截面超限')
            if 0<a['maxwirecount']<counts[end]:warn.append('接线数量超限')
            points.append(row+[a[k] or ('待核' if k=='strippinglength' else 0) for k in ['terminal','xpos','ypos','zpos','mincrosssection','maxcrosssection','strippinglength']]+['、'.join(warn) or ('已选线材' if w.get('article') else '线材待核')])
    missing=Counter()
    for r in rows[1:]:
        if r[5] not in ('待匹配','待选型'):continue
        reason='订货号、三维宏及接线点图样'
        if r[1]=='XVGB3SH':
            r[2]='SE.XVGB3SH';r[5]='已导入部件记录，无三维宏';r[6]='800b1f8b54964333843a398c265322b9';reason='已导入 SE.XVGB3SH，缺三维宏及接线点图样'
        missing[(r[1],reason)]+=1
    todo=[['型号或柜体尺寸','数量','待核内容']]+[[m,c,reason] for (m,reason),c in missing.items()]
    options=[['EPLAN部件号','系列','颜色','截面积 mm²','外径 mm','EDP校验码']]+[[nr,'Multi-Standard SC 2.2',v['code'],v['area'],v['diameter'],v['checksum']] for nr,v in lib['wires'].items()]
    for name,data in [('部件来源',rows),('接线点核验',points),('待补部件',todo),('EPLAN单芯线选型',options)]:
        with (root/(name+'.csv')).open('w',newline='',encoding='utf-8-sig') as f:csv.writer(f).writerows([['\''+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v for v in row] for row in data])
    return n,matched

def frame(c,label,seg,border,page,total,n,name,code,title,num,date):
    border(4,12,412,280);border(4,0.5,412,11.5)
    for i in range(10):label(20+i*42,293.2,i,2.7);seg(42*i,292,42*i,297)
    for i in range(8):
        y=292-i*35;label(.8,y-19,chr(65+i),2.6);label(417,y-19,chr(65+i),2.6);seg(0,y,4,y);seg(416,y,420,y)
    for x in [21,44,66,98,172,246,316,337,377,399]:seg(x,.5,x,12)
    for y in (4.3,8.1):seg(4,y,98,y)
    seg(316,6,416,6)
    for x,values in [(6,['设计','校核','日期']),(23,['益帆','待核',str(date)]),(46,['图纸状态','单位','版本']),(69,['设计复核稿','mm','A'])]:
        for i,v in enumerate(values):label(x,9.1-i*3.8,v,2.28)
    for x,y,s,h in [(106,5,'天津益帆Eplan工作台',3.5),(178,5,name,3.15),(251,5,title[:19],3.1),(319,8,'项目编号',2.5),(319,2,'图号',2.5),(340,8,num,2.7),(340,2,n,2.7),(380,2,'+'+code,2.7),(401,8,f'第 {page} 页',2.5),(401,2,f'共 {total} 页',2.5)]:label(x,y,s,h)

def panel(p,new,line,text,box):
    params={}
    for f in [1,2]:
        label='安装板' if f==1 else '柜门';new(799+f,label+'布置图');W,H=p['plate'] if f==1 else (p['w'],p['h']);sc=min(90/W,206/H);left=30;top=254;bottom=top-H*sc;right=left+W*sc;b='#183ee4';g='#74909d';black='#232936'
        box(left,bottom,W*sc,H*sc,black);text(left,top+10,label+'   /   '+str(W)+' × '+str(H)+' mm',3.6,b)
        def dim(y,z,x,value):
            line(x,y,x,z,b)
            for v in (y,z):line(x-1.5,v,left,v,b);line(x-.8,v-.8,x+.8,v+.8,b)
            text(x-8,(y+z)/2,('%g'%value),2.5,b)
        dim(top,bottom,13,H);line(left,bottom-8,right,bottom-8,b);text((left+right)/2-5,bottom-12,str(W)+' mm',2.7,b)
        for x in [left,right]:line(x,bottom,x,bottom-10,b);line(x-1,bottom-9,x+1,bottom-7,b)
        parts=[d for d in p['items'] if d['f']==f];groups={}
        for d in parts:groups.setdefault((d['model'],d['brand'] if 'brand' in d else '',d['name']),[]).append(d['id'])
        ids={id:i for i,t in enumerate(groups.values(),1) for id in t};rails=sorted(set(d['y']+d['h']/2 for d in parts if d['k']==17 and d['w']>d['h']))
        for y,z in zip([0]+rails,rails+[H]):dim(top-y*sc,top-z*sc,24,z-y)
        last={}
        for d in sorted(parts,key=lambda d:(-d['k'],d['x'])):
            x=left+d['x']*sc;y=top-d['y']*sc;w=d['w']*sc;h=d['h']*sc;box(x,y-h,w,h,g)
            if d['model']=='RXM2AB1BD' and f==1:box(x+w/2-13.5*sc,y-h/2-47.5*sc,27*sc,95*sc,g)
            if d['k']==17:line(x,y-h/2,x+w,y-h/2,g)
            if d['k']>=17:continue
            i=ids[d['id']];key=(i,round(y,1));v=last.get(key,-100)
            if x-v>5:text(x,y+.8,i,2.35,b);last[key]=x
        text(134,261,'图例与设备明细',4,black);rows=[['图例','设备标识','规格型号','品牌','数量','设备名称','技术参数']]
        for i,((m,brand,name),tags) in enumerate(groups.items(),1):
            tag=tags[0] if len(tags)==1 else tags[0]+' … '+tags[-1] if len(tags)>3 else '、'.join(tags)
            rows.append([i,tag,m,brand,len(tags),name,params.get(m,'')])
        widths=[13,43,54,26,12,38,81];step=min(8.3,207/len(rows));box(134,255-step*len(rows),sum(widths),step*len(rows),black)
        for i,row in enumerate(rows):
            y=255-step*i;x=134;line(x,y,x+sum(widths),y,g)
            for v,w in zip(row,widths):
                v=str(v);size=min(3,(w-2)/max(1,sum(.59 if ord(a)<128 else 1 for a in v)));text(x+1.4,y-step*.67,v,size,b if not i else black);x+=w;line(x,y,x,y-step,g)
        text(134,32,'尺寸以安装面左上角为基准。导轨中心距与设备坐标按当前布局计算，孔径须核对厂家模板。',3,b)
