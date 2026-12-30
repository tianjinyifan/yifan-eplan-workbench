from pathlib import Path
import json,sys,subprocess,os,csv
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
faces=['','安装板','前柜门','左侧板','右侧板','背板','柜顶']
colors={'#2870b9':'蓝 BU','#b33831':'红 RD','#82512e':'棕 BN','#263239':'黑 BK','#49853a':'绿 GN'}
def generate(p,root,pdf_only=True):
    def dump(name,data): (root/name).write_text(json.dumps(data,ensure_ascii=False,indent=1),'utf8')
    dump('工作台项目.json',p)
    from rulebook import prepare
    p=prepare(p,root)
    devices=[['位号','安装面','名称','型号','X / mm','Y / mm','宽 / mm','高 / mm']]+[[d['id'],faces[d['f']],d['name'],d['model'],d['x'],d['y'],d['w'],d['h']] for d in p['items']]
    from drawingbook import reports
    wires=reports(p)['导线下线表']
    for name,rows in [('设备清单',devices),('接线表',wires)]:
        with (root/(name+'.csv')).open('w',newline='',encoding='utf-8-sig') as f:
            csv.writer(f).writerows([['\''+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v for v in row] for row in rows])
    pages=[]
    def text(x,y,s,h=3):ops.append([x,y,str(s) or '-',h])
    def line(x,y,u,v):ops.append([x,y,u,v])
    def rect(x,y,w,h):
        line(x,y,x+w,y);line(x+w,y,x+w,y+h);line(x+w,y+h,x,y+h);line(x,y+h,x,y)
    def page(n,name):
        nonlocal ops
        ops=[];pages.append([n,name,ops]);text(26,258,name,6);text(182,258,p['title'][:28],4);text(365,258,p.get('code','C01')+' / '+str(n),4);line(26,253,395,253);line(26,48,395,48);text(26,41,'天津益帆Eplan工作台    /    尺寸单位 mm    /    设计参考，施工前须复核',3)
    def table(x,y,widths,rows,step=7.6):
        for i,row in enumerate(rows):
            u=x;line(x,y-i*step,x+sum(widths),y-i*step)
            for v,w in zip(row,widths):
                text(u+2,y-i*step-step*.73,str(v)[:int((w-4)/2.8)],2.7);u+=w
        bot=y-step*len(rows);line(x,bot,x+sum(widths),bot);line(x,y,x,bot)
        for w in widths:x+=w;line(x,y,x,bot)
    ops=[]
    for f in range(1,7):
        parts=[d for d in p['items'] if d['f']==f]
        if f>2 and not parts:continue
        page(799+f,faces[f]+' 布置图');W=p['w']-50 if f==1 else p['d'] if f in (3,4) else p['w'];H=p['h']-(50 if f==1 else 0)
        if f==6:H=p['d']
        if f==1 and p.get('cabinet'):W,H=699,1696
        if f==1 and p.get('plate'):W,H=p['plate']
        s=min(140/W,172/H);x=102-W*s/2;y=236
        rect(x,y-H*s,W*s,H*s);text(63,241,f'{faces[f]}   {W} × {H} mm',3.5)
        for d in sorted(parts,key=lambda d:-d['k']):
            u=x+d['x']*s;v=y-d['y']*s;w=d['w']*s;h=d['h']*s;rect(u,v-h,w,h)
            if d['k']<17:
                if d['k'] in [0,11,12,13,14,15,16]:
                    import math
                    for j in range(16):
                        def pt(i):return u+w*(.5+.4*math.cos(i*math.pi/8)),v-h*(.5+.4*math.sin(i*math.pi/8))
                        line(*pt(j),*pt(j+1))
                elif w>5:rect(u+w*.14,v-h*.75,w*.72,h*.5)
                text(u,v+.7,d['id'],min(2.2,max(1,w/(len(d['id'])*.66))))
        line(x,59,x+W*s,59);line(x,57,x,62);line(x+W*s,57,x+W*s,62);text(94,53,str(W)+' mm');text(184,241,'设备清单   /   共 '+str(len(parts))+' 件',4)
        group={}
        for d in parts:group.setdefault((d['name'],d['model']),[]).append(d['id'])
        rows=[['位号首项','名称','型号','数量']]+[[ids[0],a,b,len(ids)] for (a,b),ids in group.items()];table(184,235,[38,50,90,30],rows[:23]);text(184,54,'完整位号及安装坐标见安装定位索引')
    for base,name,rows,widths in [(810,'安装定位索引',devices,[42,38,55,94,34,34,34,34])]:
        for i in range(1,max(2,len(rows)),24):
            n=base+(i-1)//24;page(n,name+'  '+str(n-base+1));table(26,245,widths,[rows[0]]+rows[i:i+24])
    from drawingbook import build
    build(p,root,pages)
    dump('pages.json',pages)
    if pdf_only:return {'count':len(pages),'path':str(root/'图纸.pdf')}
    r=subprocess.run([str(Path(sys.executable).with_name('python.exe')),str(Path(__file__).with_name('native.py')),str(root)],capture_output=True,encoding='utf8',errors='replace',env=dict(os.environ,PYTHONIOENCODING='utf8'),creationflags=subprocess.CREATE_NO_WINDOW,timeout=240)
    (root/'验证.log').write_text(r.stdout+r.stderr,'utf8')
    if 'DONE' not in r.stdout or not (root/'Control.elk').exists():return {'error':'PDF 与表格已保存。EPLAN 工程未通过验证，请检查授权和验证日志。\n'+str(root)+'\n'+r.stderr[-380:]}
    report=json.loads((root/'三维回读.json').read_text('utf8'))
    real=sum(v['real'] for v in report['items'].values())
    result={'count':len(pages),'path':str(root/'Control.elk'),'real':real,'routes':len(report.get('paths',[])),'proxy':len(p['items'])-real}
    return result
