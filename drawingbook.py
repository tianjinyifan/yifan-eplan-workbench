"""从当前布局生成 A3 图册、可编辑的 EPLAN 图元和工作簿。坐标以 mm 计。"""
import math,json,io,base64,re
from pathlib import Path
from collections import defaultdict,Counter
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter
from datetime import date
INK='#172839';BLUE='#224ec1';RED='#d53335';TEAL='#2655b5';GREY='#8294a2'
faces=['','安装板','前柜门','左侧板','右侧板','背板','柜顶']
colors={'#2870b9':'蓝 BU','#b33831':'红 RD','#82512e':'棕 BN','#263239':'黑 BK','#49853a':'绿 GN'}
def estimate(p,w):
    path=w.get('path',[])
    if not path:return None
    length=sum(abs(x-u)+abs(y-v) if f==g else p['d']+p.get('hinge',250) for (x,y,f),(u,v,g) in zip(path,path[1:]))
    return math.ceil((length*(1+p.get('reserve',10)/100)+2*p.get('tail',60))/10)*10

def reports(p):
    parts=p['items'];devices={d['id']:d for d in parts};groups=defaultdict(list);bars=[];cuts=[];totals=defaultdict(list);signals=[];terms=[];notes=list(p.get('notes',[]))
    for d in parts:
        group=(d['name'],d.get('brand',''),d['model']);groups[group].append(d['id'])
        if d['k']>=17:
            bars.append([d['id'],d['name'],d['model'],faces[d['f']],'横向' if d['w']>=d['h'] else '纵向',min(d['w'],d['h']),max(d['w'],d['h']),d['x'],d['y']])
    def compact(tags):
        runs=[]
        for tag in tags:
            m=re.fullmatch(r'(.+?)([1-9]\d*)',tag)
            if m and runs and runs[-1][0]==m[1] and runs[-1][2] is not None and runs[-1][2]+1==int(m[2]):runs[-1][2]+=1
            else:runs.append([m[1],int(m[2]),int(m[2])] if m else [tag,None,None])
        return '、'.join(k if i is None else k+str(i)+(' 至 '+k+str(j) if i!=j else '') for k,i,j in runs)
    bom=[[i,*g,len(tags),compact(tags)] for i,(g,tags) in enumerate(groups.items(),1)]
    bom.append([len(bom)+1,'柜体','仿威图柜体' if p.get('cabinetReference') else 'Rittal' if p.get('cabinet') else '待选','800×1800×500' if p.get('cabinetReference') else p.get('cabinet') or '%s×%s×%s'%(p['w'],p['h'],p['d']),1,'U100 / 三维参考 RIT.8885000' if p.get('cabinetReference') else 'U100 / 柜体'])
    ports=defaultdict(list);nets=set()
    from drafting import lib
    for w in p['wires']:
        a,b=w['a'],w['b'];n=estimate(p,w);area=w['area'] or '待核';color=colors.get(w['color'],w['color']);cross=devices[a.split(':')[0]]['f']!=devices[b.split(':')[0]]['f'];net=w.get('net','');fn=w.get('fn','');nets.add(frozenset([a,b]));ports[a].append(b);ports[b].append(a)
        if w.get('article') in lib['wires']:color=lib['wires'][w['article']]['code']+' '+w['article']
        cuts.append([w['no'],net,a,b,fn,color,area,n or '待核','跨面' if cross else '柜内']);totals[color,area].append(n)
    for tag,addr,target,fn in p.get('io',[]):
        if tag in devices:signals.append([tag,addr,fn,target,'已关联' if frozenset([tag+':'+addr,target]) in nets else '待核'])
    for tag,a,b,net,fn in p.get('terminals',[]):
        if tag not in devices:continue
        def actual(q,key):
            v=ports.get(tag+':'+key);return ' / '.join(v) if v else ('待接' if q.split(':')[0] in devices else q or '—')
        terms.append([tag,actual(a,'1'),actual(b,'2'),net,fn,'地址待核' if tag in ['X7.3','X7.6','X7.9','X7.12'] else ''])
    known={r[0] for r in terms}
    for d in parts:
        if d['k']==3 and d['id'] not in known and d['name'] not in ('零排','地排','电流互感器'):
            tag=d['id']
            if p.get('station'):
                for pin in d.get('ports',[]):terms.append([tag+':'+pin,' / '.join(ports[tag+':'+pin]) or '待接','—','',d['name'],'端口示意'])
            else:terms.append([tag,' / '.join(ports[tag+':1']),' / '.join(ports[tag+':2']),'',d['name'],''])
    if not signals:
        for d in parts:
            if d['k'] in (4,5,6):
                for port,others in ports.items():
                    if port.startswith(d['id']+':') and re.fullmatch('[IQ][0-9.]+',port.split(':')[1]):signals.append([d['id'],port.split(':')[1],'',' / '.join(others),'已关联'])
    if any(not w['area'] for w in p['wires']):notes.append('未注明截面积的线缆标为待核。导线颜色为画面示意，预估长度不含柜外段。')
    notes.append('下线估算按路径加 %g%% 余量，每端加 %g mm，跨面段按柜深加 %g mm。向上取整至 10 mm。'%(p.get('reserve',10),p.get('tail',60),p.get('hinge',250)))
    tables={
    '部件汇总表':[['序号','名称','品牌','规格型号','数量','设备位号']]+bom,
    '导轨与线槽下料表':[['位号','种类','型号','安装面','方向','面宽 mm','下料 mm','X mm','Y mm']]+bars,
    '端子接线表':[['端子','上端目标','外部或下端目标','线号','功能文本','备注']]+terms,
    'PLC 地址分配':[['模块','地址','功能文本','关联目标','状态']]+signals,
    '导线下线表':[['编号','线号','起点','终点','用途','颜色','mm²','估长 mm','路径']]+cuts,
    '线材汇总':[['颜色','截面积 mm²','根数','估算总长 m']]+[[*k,len(v),round(sum(v)/1000,3) if all(v) else '待核'] for k,v in totals.items()],
    '安装定位索引':[['位号','安装面','名称','型号','X mm','Y mm','宽 mm','高 mm']]+[[d['id'],faces[d['f']],d['name'],d['model'],d['x'],d['y'],d['w'],d['h']] for d in parts],
    '柜门开孔复核':[['位号','名称','中心 X mm','中心 Y mm','开孔参考 mm','说明']]+[[d['id'],d['name'],round(d['x']+d['w']/2,2),round(d['y']+d['h']/2,2),d.get('hole','待确认'),'复核厂家模板'] for d in parts if d['f']==2],
    '设计复核':[['序号','说明']]+[[i+1,n] for i,n in enumerate(notes)]}
    direct=[['驱动器','电缆用途','起点','终点','连接方式','规格及长度']]
    for d in parts:
        if d.get('directMotor'):
            for fn,pin in [('动力电缆','U / V / W / PE'),('编码器电缆','编码器接口')]:
                direct.append([d['id'],fn,d['id']+' '+pin,d['directMotor'],'直连','按电机型号与现场距离复核'])
    if len(direct)>1:tables['伺服直连电缆']=direct
    return tables

def workbook(tables,root):
    wb=Workbook();wb.properties.creator='天津益帆Eplan工作台';wb.remove(wb.active)
    for title,rows in tables.items():
        ws=wb.create_sheet(title);ws.freeze_panes='A2';ws.sheet_view.showGridLines=False
        for i,row in enumerate(rows):
            ws.append(row)
            for cell in ws[i+1]:
                if cell.data_type=='f':cell.data_type='s'
                cell.fill=PatternFill('solid',fgColor='1A3260' if i==0 else 'EEF3FC' if i%2 else 'FFFFFF');cell.font=Font(name='微软雅黑',size=10,bold=not i,color='FFFFFF' if not i else '1D3054');cell.alignment=Alignment(vertical='center',wrap_text=True)
            ws.row_dimensions[i+1].height=42 if title in ('部件汇总表','设计复核') else 23
        for j,col in enumerate(zip(*rows),1):ws.column_dimensions[get_column_letter(j)].width=min(100,max(13,max(len(str(v).encode('gb18030',errors='replace')) for v in col)+4))
        ws.auto_filter.ref=ws.dimensions;ws.sheet_properties.pageSetUpPr.fitToPage=True;ws.page_setup.orientation='landscape';ws.page_setup.fitToWidth=1;ws.page_setup.fitToHeight=0
    wb.save(root/'工程清单.xlsx')

def build(p,root,pages):
    from stdpages import render,add_reports
    tables=reports(p);add_reports(p,tables);title=p['title'];code=p.get('code','C01');num=p.get('number','WB-01');details=[];ink={};photos=[];parts=p['items'];wires=p['wires'];dev={d['id']:d for d in parts}
    import drafting
    count,matched=drafting.audit(p,root)
    custom=code in ('PLC','Powr') and bool(p.get('plate'))
    def new(n,name):
        nonlocal ops
        ops=[];details.append([n,name,ops])
    def pen(op,c):ops.append(op);ink[id(op)]=c
    def line(x,y,u,v,c=INK):pen([x,y,u,v],c)
    def text(x,y,s,h=3.1,c=INK):
        if str(s):pen([x,y,str(s),h],c)
    def box(x,y,w,h,c=INK):line(x,y,x+w,y,c);line(x+w,y,x+w,y+h,c);line(x+w,y+h,x,y+h,c);line(x,y+h,x,y,c)
    def circle(x,y,r,c=BLUE):
        for i in range(16):
            a=i*math.pi/8;b=a+math.pi/8;line(x+r*math.cos(a),y+r*math.sin(a),x+r*math.cos(b),y+r*math.sin(b),c)
    def table(rows,widths,x=26,y=239,step=8.2):
        widths=[w*368/sum(widths) for w in widths];bot=y-step*len(rows)
        for i,row in enumerate(rows):
            u=x;line(x,y-i*step,x+sum(widths),y-i*step,GREY)
            for v,w in zip(row,widths):
                s=str(v);units=sum(1 if ord(t)>127 else .59 for t in s);h=min(3.15,(w-3)/max(1,units));text(u+1.7,y-(i+.68)*step,s,max(1.25,h),BLUE if i==0 else INK);u+=w
        line(x,bot,u,bot);line(x,y,x,bot)
        for w in widths:x+=w;line(x,y,x,bot,GREY)
    ops=[]
    if custom:
        drafting.panel(p,new,line,text,box)
        if code=='PLC':
            new(79,'主回路端点复核');text(26,235,'作业 11 原工程的连接属性中，下列端点与接触器主触点、线圈定义存在冲突。',3.6,RED)
            rows=[['原工程起点','原工程终点','工作台对应连接','线号','状态']]
            for i in range(1,5):
                for a,b in [(f'QF{min(i,3)+4}:2',f'KM{i}:A1')]+([(f'FR{i}:1/L1',f'KM{i}:A2')] if i<4 else []):
                    target=b.replace(':A',':');src=a.split('/')[0] if i!=4 else 'KM3:1';wire=next((w for w in wires if {w['a'],w['b']}=={src,target}),None)
                    rows.append([a,b,src+' → '+target if wire else '未连接',wire.get('net','') if wire else '', '待核对'])
            table(rows,[50,50,110,40,55],y=222);text(26,140,'原工程连接记录仅供对照。请核对厂家接线图、主回路与控制电源，确认前不得据此施工。',3.5,RED)
    if any(w.get('path') for w in wires):
        dims=[None,p.get('plate',[699,1696] if p.get('cabinet') else [p['w']-50,p['h']-50]),[p['w'],p['h']]]
        new(790,'安装板与柜门走线');sc=min(192/p['h'],340/(dims[1][0]+dims[2][0]));ox=[0,114-dims[1][0]*sc/2,304-dims[2][0]*sc/2]
        def xy(x,y,f):return ox[f]+x*sc,145+(dims[f][1]*.5-y)*sc
        for f in (1,2):
            W,H=dims[f];box(*xy(0,H,f),W*sc,H*sc);text(ox[f],245,faces[f],3.5,BLUE)
            for d in sorted(parts,key=lambda d:-d['k']):
                if d['f']!=f:continue
                x,y=xy(d['x'],d['y']+d['h'],f);w,h=sc*d['w'],sc*d['h'];box(x,y,w,h,GREY if d['k']>=17 else BLUE)
                if d['k']<17:text(x+.25,y+h/2,d['id'],max(1,min(2.8,w/(len(d['id'])*.66))),BLUE)
        for i,w in enumerate(wires):
            path=w.get('path',[]);pts=[]
            if not path or any(z[2] not in (1,2,6) for z in path):continue
            if any(z[2]==6 for z in path):
                path=[z for z in path if z[2]!=6]
                if not path:continue
                tip=path[0] if path[0][1]==5 else path[-1]
                X,Y=xy(*tip);line(X,Y,X,Y+5,w['color']);text(X+1,Y+5,'柜顶',2.4,BLUE)
            for j,(x,y,f) in enumerate(path):
                lane=0 if w.get('manual') or (len(path)==4 and abs(path[0][1]-path[-1][1])<42) else (i%11-5)*2.2
                if 0<j<len(path)-1:
                    y+=lane
                    if 1<j<len(path)-2:x+=lane if f==1 else abs(lane)
                pts.append(xy(x,y,f))
            for j,(a,b) in enumerate(zip(pts,pts[1:])):
                if path[j][2]==path[j+1][2]:line(*a,*b,w['_print'])
                else:
                    for (x,y),z in [(a,j),(b,j+1)]:line(x,y,ox[path[z][2]]-3 if x<ox[path[z][2]]+dims[path[z][2]][0]*sc/2 else ox[path[z][2]]+dims[path[z][2]][0]*sc+3,y,w['color'])
        text(27,33,'安装板与柜门分开展示。跨面线束从侧边引出。线色与通道偏移为示意，端点详见导线下线表。',3.2,TEAL)
    import circuits
    circuits.draw(p,new,line,text,box,circle)
    signals=tables['PLC 地址分配'][1:];modules=list(dict.fromkeys(row[0] for row in signals));idx=100
    def point_info(endpoint):
        key,pin=endpoint.split(':',1);return drafting.binding(dev[key]).get('pins',{}).get(pin) if key in dev else None
    for mod in modules:
        ins=[r for r in signals if r[0]==mod and r[1].startswith('I')];outs=[r for r in signals if r[0]==mod and r[1].startswith('Q')]
        dc='#82512e' if p['rules']['palette']=='按 V1.2 电位色' else RED
        for start in range(0,max(len(ins),len(outs)),10):
            new(idx,mod+'  输入与输出接线  '+str(start//10+1));idx+=1;box(30,130,360,33,BLUE);text(36,144,mod+'    /    '+dev[mod]['model'],4,TEAL);text(268,144,'地址与关联端点    ·    逻辑示意',3.2);line(33,230,387,230,dc);text(33,234,'24V  /  信号侧',3,dc);line(33,60,387,60,BLUE);text(33,54,'0V  /  返回侧',3,BLUE)
            for upper,rows in [(True,ins),(False,outs)]:
                for j,(_,addr,fn,target,state) in enumerate(rows[start:start+10]):
                    x=49+35.6*j;y=163 if upper else 130;color=dc if state=='已关联' else GREY;circle(x,y,1.1);text(x-4,y+(-6 if upper else 3),addr,3,BLUE);text(x-13,243 if upper else 44,fn[:10],2.8,BLUE);text(x-12,184 if upper else 106,target[:18],2.6)
                    point=point_info(mod+':'+addr)
                    if point:text(x-5,y+(-10 if upper else 7),point['terminal'],2.45,TEAL)
                    if state!='已关联':text(x-5,193 if upper else 97,'待核',3,RED);continue
                    circuit=next((w for w in wires if {w['a'],w['b']}=={mod+':'+addr,target}),None)
                    if circuit:text(x+2,174 if upper else 118,circuit.get('net') or circuit['no'],2.5,RED)
                    if upper:
                        line(x,164,x,182,color);line(x,189,x,198,color);line(x,198,x-3,206,BLUE);line(x,207,x,230,color);circle(x,198,.7);circle(x,207,.7)
                    else:
                        line(x,129,x,111,color);line(x,104,x,89,color);line(x,81,x,60,BLUE)
                        if target.startswith('HL'):circle(x,85,4);line(x-3,82,x+3,88,BLUE);line(x+3,82,x-3,88,BLUE)
                        else:box(x-6,81,12,8,BLUE)
    for i in range(0,len(wires),8):
        new(300+i//8,'分路连接图  '+str(i//8+1));text(28,241,'连接关系按工作台端点生成，图中器件为端口框。',3.2,TEAL)
        for j,w in enumerate(wires[i:i+8]):
            x=48+j*46;col=w.get('_print',w['color']);a,b=w['a'],w['b'];text(x-18,228,w.get('fn') or w['no'],3,BLUE)
            for y,t in [(192,a),(68,b)]:
                box(x-19,y,38,24,BLUE);text(x-16,y+14,t.split(':')[0],3.6);text(x-16,y+5,t.split(':')[1],3,BLUE)
                if dev[t.split(':')[0]]['model']=='RXM2AB1BD':text(x-17,y+(-7 if y==192 else 29),'底座 XS'+t+' / 待核',2.6,TEAL)
                pin=point_info(t)
                if pin:
                    text(x-17,y+(-7 if y==192 else 29),pin['terminal']+'   Z '+str(pin['zpos'])+' mm',2.6,TEAL)
                    text(x-17,y+(-12 if y==192 else 34),f"{pin['mincrosssection']:g} - {pin['maxcrosssection']:g} mm²",2.4,TEAL)
            if w.get('article'):text(x-16,49,w['article'],2.6,BLUE)
            circle(x,192,1.2);circle(x,92,1.2);line(x,191,x,93,col);text(x+2,156,w['no'],3.2,col);text(x+2,148,w.get('net',''),3,col);text(x+2,128,str(estimate(p,w) or '—')+' mm',2.7);text(x-16,55,(drafting.lib['wires'][w['article']]['code'] if w.get('article') else colors.get(col,col))+' / '+str(w['area'] or '待核'),2.8)
    for n,name,objs in pages:
        if n>=810 or (custom and n in (800,801)):continue
        details.append([n,name,objs])
    render(p,root,pages,details,ink,tables,pictures,custom)
    workbook(tables,root)
raw=Path(__file__).with_name('sorting.js').read_text('utf8').split('const photos=')[-1].strip().rstrip(';')
pictures={k:ImageReader(io.BytesIO(base64.b64decode(v.split(',')[1]))) for k,v in json.loads(raw).items()}
