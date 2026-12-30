"""作业11电机页。每段按当前端点对生成，保留断口。"""
def motors(p,new,line,text,box,circle):
    blue='#173bdf';red='#e01c30';grey='#394045';green='#548538';cols=('#cc6e0b','#16a65d','#ee2030')
    if p.get('rules',{}).get('palette')=='按 V1.2 电位色':cols=('#263239',)*3
    devices={d['id']:d for d in p['items']};pairs={frozenset((w['a'],w['b'])):w for w in p['wires']}
    def tag(x,y,name):
        text(x-15,y,'-'+name,3,blue);text(x-22,y-4,devices[name]['model'],2.1,grey)
    def wire(a,b,path,c,offset=0):
        w=pairs.get(frozenset((a,b)));x,y=path[0];u,v=path[-1]
        if not w:text(u+1,v+3,'待接',2.3,red);return
        for start,end in zip(path,path[1:]):
            if start!=end:line(*start,*end,c)
        if len(path)>2:x,y=path[1];u,v=path[2]
        label=w.get('net') or w['no']
        if x==u and 244<=x<=260 and y in (228,166):y+=16
        text((x+u)/2+1+offset,(y+v)/2+.8,label,2.4,red)
    def contact(x,y,a,b,breaker=False,nc=False):
        line(x,y-7,x if nc else x-3,y,blue);line(x,y,x,y-1.2,blue)
        if nc:line(x-2,y-1,x+1,y-1,blue)
        if breaker:
            line(x-3.4,y-1.5,x-.4,y,blue);line(x-2.7,y-3.4,x-.2,y-2.1,blue);line(x-.2,y-2.1,x+.6,y-3.7,blue)
        text(x+.8,y+.4,a,2.1,grey);text(x+.8,y-9,b,2.1,grey)
    def feed(y,label,c):
        text(19,y-1,label,2.6,blue);line(31,y,34,y,c);line(31,y+1.1,34,y,c);line(31,y-1.1,34,y,c)
    new(80,'电机主回路')
    for j,c in enumerate(cols):
        y=276-8*j;feed(y,'L'+str(j+1),c);line(34,y,244+j*8,y,c)
    for k,x0 in enumerate([76,160,244],1):
        q,m,r,t=f'QF{k+4}',f'KM{k}',f'FR{k}',f'X{k+3}'
        for y,n in [(230,q),(167,m),(108,r)]:tag(x0-2,y,n)
        text(x0-11,67,'-'+t,3,blue);text(x0-14,163-5,'/81.'+str([2,3,6][k-1]),2.2,green)
        for j,c in enumerate(cols):
            x=x0+j*8;a=str(2*j+1);b=str(2*j+2);y=276-j*8
            wire('QF1:'+b,q+':'+a,[(x,y),(x,235)],c);contact(x,235,a,b,True)
            wire(q+':'+b,m+':'+a,[(x,228),(x,173)],c);contact(x,173,a,b)
            if devices[r].get('plugInto')==m:
                line(x,166,x,111,c);line(x-1.6,130,x,128,blue);line(x,128,x+1.6,130,blue)
                if j==0:text(x-19,127,'直插',2.7,blue)
            else:wire(m+':'+b,r+':'+a,[(x,166),(x,111)],c)
            box(x-3.8,106,7.6,5,blue);line(x,111,x,109,blue);line(x,109,x+1.5,109,blue);line(x+1.5,109,x+1.5,106,blue)
            text(x-2.5,112,a+'/L'+str(j+1),1.9,grey);text(x-2.5,103,b+'/T'+str(j+1),1.9,grey)
            wire(r+':'+b,t+'.'+str(j+1)+':1',[(x,106),(x,69)],c);circle(x,68,1,blue);text(x+1.6,66,j+1,2.1,grey)
            line(x,67,x,37,c);line(x,37,x0+8+6*(j-1),32+2*(1-abs(j-1)),c);text(x+1,38,['U1','V1','W1'][j],2,grey)
            if k==3:
                z=x+60;h=201-j*7;v=151-j*6;u=x0+(2-j)*8
                wire(m+':'+a,'KM4:'+a,[(x,h+2),(x+2,h),(z,h),(z,173)],c);contact(z,173,a,b)
                wire('KM4:'+b,'KM3:'+str(6-2*j),[(z,166),(z,v),(u,v),(u,166)],cols[2-j])
        for y in (231,169):
            for i in range(9):line(x0+i*2-2,y,x0+i*2-1,y,blue)
        circle(x0+8,27,7,blue);text(x0+6,28,'M',3.6,blue);text(x0+6,23,'3~',2.6,blue)
        text(x0-15,31,'-M'+str(k),3,blue);text(x0-19,25,['上料皮带','送料皮带','称重皮带'][k-1],2.6,grey)
    tag(302,167,'KM4');text(287,158,'/81.7',2.2,green)
    text(330,32,'柜外电机仅示意',2.8,grey);text(330,26,'PE、互锁及端子定义待核',2.8,red)
    new(81,'电机控制回路');feed(272,'L3.1',red);feed(52,'N1',grey)
    for i,x in enumerate((92,152,244,301),1):
        r='FR'+str(min(i,3));a='KA'+str(i);m='KM'+str(i)
        if i<=3:
            wire('QF3:2',r+':95',[(34,272),(x,272),(x,229)],red);contact(x,229,'95','96',nc=True);tag(x-1,224,r)
        common,no=('11','14') if devices[a]['model']=='CHT.525385' else ('12','8')
        if i==4:wire('FR3:96','KA4:'+common,[(244,222),(244,203),(301,203),(301,172)],red)
        else:wire(r+':96',a+':'+common,[(x,222),(x,172)],red)
        contact(x,172,common,no);tag(x-1,167,a);wire(a+':'+no,m+':A1',[(x,165),(x,111)],red)
        box(x-4,106,8,5,blue);tag(x-4,108,m);text(x+1,112,'A1',2.2,grey);text(x+1,103,'A2',2.2,grey)
        wire(m+':A2','QF3:4',[(x,106),(x,52),(34,52)],grey);text(x-6,32,['上料皮带','送料皮带','称重正转','称重反转'][i-1],3.2,blue)
    text(327,26,'控制逻辑及安全链待核',2.8,red)
