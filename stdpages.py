"""工程图册共用页面、页码与图框。所有坐标为毫米。"""
from datetime import date
from pathlib import Path
from collections import defaultdict
import re,math,json
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from rulebook import reference,BASE
INK='#162c40';BLUE='#205287';LIGHT='#8295a6';RED='#a63329';BROWN='#82512e'
CODES=[('A','PLC、控制器、仪表'),('B','传感器'),('C','电容器'),('D','分布式 IO'),('E','加热元件'),('FU','熔断器'),('G','开关电源'),('H','指示灯、蜂鸣器'),('KM','接触器'),('KD','中间继电器'),('KS','安全继电器'),('KF','安全门锁开关'),('M','电动机'),('P','电流表、电压表'),('QF','断路器'),('QM','隔离开关'),('S','按钮、选择开关、限位'),('T','变压器、互感器'),('U','变频器、伺服驱动器'),('V','电磁阀'),('W','电缆'),('X','端子'),('Y','制动器'),('Z','滤波器')]
def add_reports(p,tables):
    io=[['PLC 卡型号','I/O 地址','符号名','功能文本','端子号','电缆号','芯线号','数据类型','备注']];dev={d['id']:d for d in p['items']};seen=set()
    for tag,addr,fn,target,status in tables['PLC 地址分配'][1:]:
        if tag not in dev:continue
        seen.add((tag,addr));w=next((w for w in p['wires'] if tag+':'+addr in (w['a'],w['b'])),{})
        io.append([dev[tag]['model'],addr,w.get('symbol') or '待核',fn,target,w.get('cable') or '待核',w.get('core') or '待核','BOOL' if re.fullmatch('[IQ][0-9]+[.][0-7]',addr) else '待核','安全链待核' if '急停' in fn else status])
    for tag,d in dev.items():
        for pin in d.get('ports',[]):
            if not re.fullmatch('[IQ][0-9]+[.][0-7]',pin) or (tag,pin) in seen:continue
            wires=[w for w in p['wires'] if tag+':'+pin in (w['a'],w['b'])];w=wires[0] if wires else {};dest=w.get('b') if w.get('a')==tag+':'+pin else w.get('a')
            io.append([d['model'],pin,w.get('symbol') or ('待核' if w else 'NC'),w.get('fn') or ('待核' if w else '预留'),dest or '—',w.get('cable','—'),w.get('core','—'),'BOOL','待核' if w else 'NC'])
    io[1:]=sorted(io[1:],key=lambda t:(t[0],t[1][:1],[int(i) for i in re.findall(r'\d+',t[1])]))
    tables['IO 总览']=io;tables['制图自查']=p['_checks'];tables['线号与参照代号']=[['编号','原线号','图示线号','起点','终点','线材','原色','图示色']]+[[w['no'],w['_old'],w['net'],reference(p,w['a']),reference(p,w['b']),w.get('article','待核'),w['color'],w['_print']] for w in p['wires']]
    tables['电缆与接线索引']=[['电缆号','起点','终点','型号规格','芯数 × mm²','估长 mm','导线编号']]+[[w.get('cable','待核'),reference(p,w['a']),reference(p,w['b']),w.get('article') or '待核','1 × '+str(w['area'] or '待核'),v[7],w['no']] for w,v in zip(p['wires'],tables['导线下线表'][1:])]
    tables['端子图表']=[['端子号','元件代号','线号','电缆号','芯线号','去向','备注']]+[[t,a,net or '待核','待核','待核',b,' / '.join(filter(None,[fn,note]))] for t,a,b,net,fn,note in tables['端子接线表'][1:]]

def sheet_type(n):
    if n==1:return 'CA',1
    if n==83:return 'MC',5
    if n==80:return 'MC',5
    if n==81:return 'PD',20
    if n==82:return 'PD',21
    if 100<=n<300:return 'PD',22
    if 300<=n<790:return 'WD',60
    if 1500<=n<1600:return 'TD',40
    if 1600<=n<1700:return 'PD',90
    if 1100<=n<1200:return 'PL',100
    if n in (810,1700):return 'IL',80
    if n in (1200,1400):return 'PL',100
    if 790<=n<810:return 'IL',80
    if n==79:return 'EL',120
    return 'EL',121

def render(p,root,pages,details,ink,tables,pictures,custom):
    fronts={}
    pdfmetrics.registerFont(TTFont('Deng',r'C:\Windows\Fonts\Deng.ttf'));pdfmetrics.registerFont(TTFont('Arial',r'C:\Windows\Fonts\arial.ttf'))
    r=p['rules'];today=date.today().isoformat();num=r['number'];prefix='='+r['function']+'+'+r['location'];title=p['title'];book=[];assigned={1,2,3,4};overflow=130
    def value(k):return r.get(k) or '待填'
    def insert(old,name,ops=None,rows=None,widths=None):
        nonlocal overflow
        kind,n=sheet_type(old)
        end={5:19,20:20,21:21,22:39,40:59,60:79,80:89,90:99,100:109,120:120,121:129}.get(n,n)
        while n in assigned and n<=end:n+=1
        if n>end:n=overflow;overflow+=1
        assigned.add(n);book.append(dict(n=n,key=kind+str(n),name=name,old=old,ops=ops or [],rows=rows,widths=widths))
    for n,name,ops in sorted(details,key=lambda t:t[0]):
        if n==1 or n>=810:continue
        insert(n,name,ops)

    branded=False
    if branded:
        w2,w18,termfile=yf.prepare_tables(p,tables,root)
        for old,table,widths,limit in [(1100,'GUO部件汇总表',w2,30),(1101,'箱柜设备清单',w18,27),(1500,'端子接线表',[],18)]:
            rows=tables[table];label=table if old!=1500 else '端子图表 · '+r['terminalForm']
            for j in range(1,len(rows),limit):insert(old,label+'  '+str(1+(j-1)//limit),rows=[rows[0]]+rows[j:j+limit],widths=widths)
    for old,table,widths in [(1500,'端子图表',[24,55,22,20,18,54,65]),(1600,'IO 总览',[45,19,23,40,43,18,18,18,27]),(1100,'部件汇总表',[10,32,23,53,12,115]),(1200,'导轨与线槽下料表',[20,24,44,27,24,23,25,22,22]),(1300,'电缆与接线索引',[20,62,62,42,27,25,22]),(1400,'线材汇总',[105,40,31,55]),(1700,'柜门开孔复核',[25,30,32,32,40,60]),(810,'安装定位索引',[25,24,35,60,24,24,23,23]),(1900,'制图自查',[14,14,62,157])]:
        if branded and old in (1100,1500):continue
        rows=tables[table];limit=24
        for j in range(1,len(rows),limit):
            insert(old,table+('  '+str(1+(j-1)//limit) if len(rows)>limit+1 else ''),rows=[rows[0]]+rows[j:j+limit],widths=widths)
    if '伺服直连电缆' in tables:insert(1300,'伺服直连电缆',rows=tables['伺服直连电缆'],widths=[24,36,56,42,24,90])
    for n,key,name in [(1,'CA1','封面'),(2,'CA2','图纸目录'),(3,'CA3','字母代码表'),(4,'OV4','项目概览与客户要求')]:book.append(dict(n=n,key=key,name=name,old=n,ops=[],rows=None))
    book.sort(key=lambda e:e['n']);pages.clear();pdf=canvas.Canvas(str(root/'图纸.pdf'),pagesize=(420*mm,297*mm));pdf.setAuthor('天津益帆Eplan工作台');pdf.setTitle(title);total=len(book)
    positions=defaultdict(list)
    cross=tables['接线交叉引用']=[['导线编号','端点','线号','本页位置','关联位置']]
    def zone(page,x,y):
        if branded:return page+':'+yf.grid(21+.94*x,18+.95*y)
        return f'{page}:{int((1+.94*x)/19.5)}.{1+int((287-18-.95*y)/(277/6))}'
    for e in book:
        if 300<=e['old']<790:
            for j,w in enumerate(p['wires'][(e['old']-300)*8:(e['old']-299)*8]):
                for t,y in [('a',206),('b',82)]:
                    positions[w[t],w['net'] or w['no']].append((zone(e['key'],48+j*46,y),w['no']))
    for (tag,net),points in positions.items():
        for loc,no in points:
            cross.append([no,reference(p,tag),net,loc,'、'.join(other for other,_ in points if other!=loc)])
    def line(x,y,u,v,color=INK,weight=.25):
        out.append([x,y,u,v]);pdf.setLineWidth(weight);pdf.setStrokeColor(color);pdf.line(x,y,u,v)
    def box(x,y,w,h,weight=.25):
        for a,b,c,d in [(x,y,x+w,y),(x+w,y,x+w,y+h),(x+w,y+h,x,y+h),(x,y+h,x,y)]:line(a,b,c,d,INK,weight)
    def text(x,y,s,h=2.5,color=INK,limit=None):
        s=str(s).replace('\n',' ').strip()
        if not s:return
        font='Arial' if s.isascii() else 'Deng';w=pdfmetrics.stringWidth(s,font,h);limit=min(W-11-x,limit) if limit is not None else W-11-x
        scale=min(1,max(.05,limit/max(.01,w)));out.append([x,y,s,h*scale]);pdf.saveState();pdf.translate(x,y);pdf.scale(scale,1);pdf.setFillColor(color);pdf.setFont(font,h);pdf.drawString(0,0,s);pdf.restoreState()
    def frame():
        if branded:return yf.plot(pdf,r,title,name,key,page,total)
        box(20,10,W-30,H-20,.5);line(20,29,W-10,29,INK,.5);pitch=(W-30)/20
        for i in range(20):
            x=20+i*pitch
            for y in (4,H-7):text(x+pitch/2-1.3,y,i,2.5)
            if i:line(x,7,x,10);line(x,H-10,x,H-7)
        for i,ch in enumerate('ABCDEF'):
            y=H-10-i*(H-20)/6
            if i:line(17,y,20,y);line(W-10,y,W-7,y)
            text(14,y-(H-20)/12-1,ch,2.5,INK,4)
            pdf.setFont('Arial',2.5);pdf.setFillColor(INK);pdf.drawString(W-6,y-(H-20)/12-1,ch);out.append([W-6,y-(H-20)/12-1,ch,2.5])
        xs=[20,79,W-178,W-75,W-10] if W==420 else [20,74,148,231,287]
        for x in xs[1:-1]:line(x,10,x,29)
        for y in [16.3,22.65]:line(20,y,xs[1],y);line(xs[2],y,W-10,y)
        for j,(k,label) in enumerate([('author','设计'),('checker','校对'),('review','审核')]):
            y=24.1-j*6.32;text(22,y,label+'  '+value(k),3.5,INK,xs[1]-45);text(xs[1]-22,y,today if j==0 else '__________',3.5,INK,20)
        pdf.drawImage(str(BASE/'yf.png'),xs[1]+2,13,13,13,mask='auto');text(xs[1]+17,21.4,(r['customer'] or '客户待填')+' · '+title,3.5,BLUE,xs[2]-xs[1]-19);text(xs[1]+17,14.3,value('manufacturer')+'   /   设计复核稿',3.5,INK,xs[2]-xs[1]-19)
        for j,s in enumerate([name,'项目编号  '+num,'版本  '+r['revision']+'    批准  '+value('approval')]):text(xs[2]+2,24.1-j*6.32,s,3.5,INK,xs[3]-xs[2]-4)
        for j,s in enumerate([prefix,key,f'第 {page} 页 / 共 {total} 页']):text(xs[3]+2,24.1-j*6.32,s,3.5,BLUE,W-14-xs[3])
    def table(rows,widths,left,top,width,height):
        step=height/len(rows);xx=[left];
        for w in widths:xx.append(xx[-1]+width*w/sum(widths))
        for i,row in enumerate(rows):
            y=top-step*i
            if i%2==0:pdf.setFillColor('#e6eef6' if not i else '#f5f8fa');pdf.rect(left,y-step,width,step,fill=1,stroke=0)
            line(left,y,left+width,y,LIGHT)
            for j,v in enumerate(row):text(xx[j]+1.3,y-step*.5-1,str(v) or '—',2.5 if W==297 else 3,BLUE if not i else INK,xx[j+1]-xx[j]-2.6)
        line(left,top-height,left+width,top-height,LIGHT)
        for x in xx:line(x,top-height,x,top,LIGHT)
    for page,e in enumerate(book,1):
        name,key,n,old=e['name'],e['key'],e['n'],e['old'];W,H=(297,210) if not branded and e['rows'] and r['reportSize']=='A4' else (420,297);out=[];pages.append([n,name,out]);pdf.setPageSize((W*mm,H*mm));pdf.scale(mm,mm);pdf.bookmarkPage(key);pdf.addOutlineEntry(key+'   '+name,key);frame()
        if branded and e['rows'] and old in (1100,1101,1500):
            text(12,277,key+'    '+name,5,BLUE);text(284,277,prefix+'   /   '+num+'   /   设计复核稿',3.4,INK,116)
            if old==1500:yf.terminal_diagram(pdf,e['rows'],termfile,line,text,box)
            else:
                rows=e['rows'];cols=2 if old==1101 and r['deviceForm']=='标准' else 1
                table(rows,e['widths'],12,272,396 if old==1100 else 229 if cols==1 else 192,len(rows)*(8 if old==1100 else 8.6))
                if old==1101:
                    text(263,252,'安装图例    /    '+r['deviceForm'],4,BLUE);text(263,240,'图例位置对应部件汇总表的序号。',3);text(263,231,'单位 mm    /    安装面左上角为原点',3)
                    table([['位号','安装面','X','Y']]+[[t[1],*next((v[1],v[4],v[5]) for v in tables['安装定位索引'][1:] if v[0]==t[1])] for t in rows[1:]],[36,35,22,22],263,220,132,len(rows)*6.7)
        elif e['rows']:
            text(26,H-23,key+'    '+name,5,BLUE);text(W-114,H-22,prefix+'   /   '+num,3.5,INK,98);rows=e['rows'];table(rows,e['widths'],26,H-29,W-42,min(H-71,len(rows)*(7 if W==297 else 9)));text(26,34,'按工作台数据生成，待核字段须结合原理图、物料与现场复核。导线估长不包含柜外段。',2.5,RED)
        elif n==1:
            text(33,255,'电 气 设 计 图 册',10,BLUE);text(34,234,title,8,INK,352);line(34,225,395,225,BLUE,.5);text(34,211,'SD-EL-STD-001    /    V1.2       '+prefix+'       '+num+'      REV. '+r['revision'],4.8,BLUE)
            for i,(k,lab) in enumerate([('customer','客户公司'),('address','客户地址'),('manufacturer','制造商'),('author','制图'),('checker','校对'),('review','审核'),('approval','批准'),('supply','电源电压'),('control','控制电压'),('power','功耗'),('ip','防护等级'),('earth','接地系统'),('category','过电压类别'),('revision','版本')]):
                x=34+(i//7)*192;y=186-i%7*16;text(x,y,lab,3.5,BLUE);text(x+38,y,value(k),4,INK if r[k] else RED,134);line(x,y-5,x+172,y-5,LIGHT)
            text(34,67,'出图日期    '+today+'        设计复核稿    /    未经批准不得施工或通电',4,RED);text(34,50,'本册为工作台设计稿。EPLAN 全部检查、签审及适用的安全评估须另行完成。',3.5)
        elif n==2:
            text(28,269,'图纸目录    /    INDEX',6,BLUE);cols=2 if total<=70 else 3;per=math.ceil(total/cols);pitch=min(10,225/per)
            for j,target in enumerate(book):
                x=28+(j//per)*375/cols;y=252-(j%per)*pitch;ww=375/cols-8;text(x,y,target['key'],3,BLUE);text(x+22,y,target['name'],3,INK,ww-37);text(x+ww-10,y,j+1,3,BLUE);line(x,y-1.5,x+ww,y-1.5,LIGHT);pdf.linkRect('',target['key'],(x,y-1.5,x+ww,y+pitch-1.5),relative=1,thickness=0)
        elif n==3:
            text(28,266,'元件字母代码表   /   SD-EL-STD-001  §6',6,BLUE)
            for j in range(2):table([['代号','用途']]+CODES[12*j:12*j+12],[30,145],28+j*190,250,175,178)
            text(28,56,'参照代号示例    '+prefix+'-QF1:1     /     原项目位号按来源保留，设备与回路关联须复核。',3.5);text(28,43,'Yifan 图框横向 0–9、纵向 A–H，数字行号从上到下为 1–8。' if branded else '分区按横向 0–19、纵向 A–F 排列。图号后的列.行用于查找图页位置。',3.5)
        elif n==4:
            text(30,265,'项目概览与客户要求',6,BLUE);text(30,248,f"{p['w']} × {p['h']} × {p['d']} mm    /    {len(p['items'])} 个部件    /    {len(p['wires'])} 根柜内接线",4)
            for j,s in enumerate([prefix+'    柜门 +'+r['door'],r['lineMode']+'    起号 '+str(r['first'])+'    正负电位 '+r['positive']+' / '+r['negative'],r['palette']+'    端子预留目标 '+str(r['spare'])+'%    报表 '+('A3' if branded else r['reportSize']),'面板电缆  '+value('cable')+'     管接头  '+value('gland')]):text(30,230-j*11,s,3.6)
            line(30,185,395,185);text(30,173,'客户补充条款  /  逐项人工核验',4,BLUE);note=' '.join(r['notes'].split()) or '无补充条款';y=160
            for s in note.splitlines():
                for off in range(0,max(1,len(s)),90):text(30,y,s[off:off+90],3.5,INK,360);y-=7
            text(30,97,'设计复核说明',4,BLUE)
            for j,s in enumerate(tables['设计复核'][1:7]):text(30,86-8*j,s[1],3,INK,360)
        else:
            if old not in (80,81) and old<800:text(28,271,key+'    '+name,5,BLUE);line(28,266,394,266,BLUE,.5)
            X=lambda x:21+.94*x;Y=lambda y:18+.95*y
            for op in e['ops']:
                x,y,a,b=op;color=ink.get(id(op),INK)
                if isinstance(a,str):
                    if a.startswith('/81.'):continue
                    if old==80 and a.startswith('-KM'):text(X(x-6),Y(y-10),'→ '+zone('PD20',[92,152,244,301][int(a[-1])-1],124),2.5,BLUE)
                    if old==81 and a.startswith('-KM'):text(X(x-6),Y(y-10),'→ '+zone('MC5',[76,160,244,304][int(a[-1])-1],166),2.5,BLUE)
                    if old in (80,81) and re.fullmatch(r'-[A-Z]+\d+',a):a=reference(p,a[1:]);x-=16;limit=27
                    elif 300<=old<790 and y in (206,82):a=reference(p,a);limit=32
                    else:limit=None
                    if a=='24V  /  信号侧':a=r['positive']+'  /  信号侧'
                    if a=='0V  /  返回侧':a=r['negative']+'  /  返回侧'
                    text(X(x),Y(y),a,max(2.5,b*.95),color,limit)
                else:line(X(x),Y(y),X(a),Y(b),color)
            if 300<=old<790:
                for j,w in enumerate(p['wires'][(old-300)*8:(old-299)*8]):
                    for tag,y in [(w['a'],219),(w['b'],60)]:
                        net=w['net'] or w['no']
                        others=[loc for loc,_ in positions[tag,net] if loc.split(':')[0]!=key]
                        if others:
                            x0,y0=X(31+46*j),Y(y)
                            text(x0,y0,'→ '+others[0]+(f' 等{len(others)}处' if len(others)>1 else '')+' / '+net,2.5,BLUE,34)
                            pdf.linkRect('',others[0].split(':')[0],(x0,y0-1,x0+34,y0+3),relative=1,thickness=0)
            if old in (800,801,802,803,804):
                f=old-799;ww,hh=p.get('plate',[699,1696] if p.get('cabinet') else [p['w']-50,p['h']-50]) if f==1 else [p['d'] if f in (3,4) else p['w'],p['h']];sc=min(140/ww,172/hh);ox=102-ww*sc/2;top=236
                if custom and f in (1,2):sc=min(90/ww,206/hh);ox=30;top=254
                for d in p['items']:
                    if d['f']!=f:continue
                    key=d['model'];src=BASE/fronts.get(key,'')
                    if src.is_file() and d['k']<17:
                        a,b=d['w'],d['h'];b=a if key.startswith('NP2-') else b
                        pdf.drawImage(str(src),X(ox+d['x']*sc),Y(top-(d['y']+(d['h']+b)/2)*sc),a*sc*.94,b*sc*.95,mask='auto')
                    elif d.get('art') in pictures:pdf.drawImage(pictures[d['art']],X(ox+d['x']*sc),Y(top-(d['y']+d['h'])*sc),d['w']*sc*.94,d['h']*sc*.95,mask='auto')
                if old==801:text(32,34,'面板电缆  '+value('cable')+'    /    管接头  '+value('gland'),2.7,BLUE,345)
        pdf.showPage()
    pdf.save();(root/'页码索引.json').write_text(json.dumps([{k:t[k] for k in ('key','name','n')} for t in book],ensure_ascii=False,indent=1),'utf8')
