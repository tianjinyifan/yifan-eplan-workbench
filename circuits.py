"""分拣样例的回路图。图线取自实际端点，缺线时保留断口。"""
def draw(p,new,line,text,box,circle):
    blue='#224ec1';red='#bb3039';dark='#263239';phases=('#b67916','#14855d',red)
    pairs={frozenset((w['a'],w['b'])):w for w in p['wires']};tags={d['id'] for d in p['items']}
    def run(a,b,points,c=red):
        w=pairs.get(frozenset((a,b)));x,y=points[0];u,v=points[1]
        if not w:text(x+2,y-5,'待接',2.6,red);return
        for q,r in zip(points,points[1:]):line(*q,*r,c)
        if len(points)==4 and a.startswith(('KM3:','KM4:')):x,y=points[1];u,v=points[2];x=u-23
        text((x+u)/2+1,(y+v)/2+1,w.get('net') or w['no'],2.5,c)
    def switch(x,y,a,b,closed=False):
        circle(x,y,.65);circle(x,y-9,.65);line(x,y-9,x if closed else x-4,y,blue);text(x+1.6,y+1,a,2.4,blue);text(x+1.6,y-11,b,2.4,blue)
    if p.get('station') and all(tag in tags for tag in ['CPU','XP','XM','SA1']+[f'{k}{i}' for k in ['KA','KM','SB','HL'] for i in range(1,5)]):
        new(80,'四工位启停与接触器反馈');text(28,242,'SA1 总使能接入 CPU I0.0    /    单键启停需另编程序，控制回路仅作逻辑示意，保护与安全链另核',3.4,red)
        for i in range(1,5):
            x=28+(i-1)*93;a=f'KA{i}';m=f'KM{i}';h=f'HL{i}';b=f'SB{i}';fb='I0.'+str(i+4) if i<4 else 'I1.0';out=f'Q0.{i-1}';addr=f'I0.{i}'
            text(x,227,'工位 0'+str(i),4,blue);line(x,222,x+85,222,red);text(x+61,225,'XP  24V',3,red)
            for u,t,pin,contact,ip in [(x+18,b,i+4,3,addr),(x+64,m,i+12,13,fb)]:
                run('XP:'+str(pin),t+':'+str(contact),[(u,222),(u,203)]);switch(u,203,str(contact),str(contact+1));text(u-14,197,t,3,blue);run(t+':'+str(contact+1),'CPU:'+ip,[(u,194),(u,168)])
                text(u-4,162,ip,3,blue)
            box(x+4,143,76,25,blue);text(x+34,154,'CPU',3.6);text(x+13,146,out,3,blue)
            run('CPU:'+out,a+':A1',[(x+18,143),(x+18,89)]);box(x+12,81,12,8,blue);text(x+4,84,a,3,blue);run(a+':A2','XM:'+str(i+2),[(x+18,81),(x+18,55)],blue)
            text(x+44,134,'XP 24V',3,red);run('XP:'+str(i+8),a+':11',[(x+50,132),(x+50,119)]);switch(x+50,119,'11','14');text(x+35,114,a,3,blue)
            run(a+':14',m+':A1',[(x+50,110),(x+50,89)]);box(x+44,81,12,8,blue);text(x+35,84,m,3,blue);run(m+':A2','XM:'+str(i+6),[(x+50,81),(x+50,55)],blue)
            run(a+':14',h+':+',[(x+50,110),(x+74,110),(x+74,89)]);circle(x+74,85,4);line(x+71,82,x+77,88,blue);line(x+71,88,x+77,82,blue);text(x+61,84,h,3,blue);run(h+':-','XM:'+str(i+10),[(x+74,81),(x+74,55)],blue);line(x,55,x+85,55,blue);text(x,49,'XM  0V',3,blue)
    if p.get('code')=='Powr' and {'QF1','QF2','QF3','QF4','V1','V2','V3','PA1','PA2','PA3'}<=tags:
        new(80,'母线测量与馈线分配');text(28,241,'互感器一次侧与二次测量回路    /    按端点关系示意，母排及保护配置另核',3.2,blue)
        for j,c in enumerate(phases):
            x=64+120*j;t=f'V{j+1}';m=f'PA{j+1}';b=str(j*2+2);a=str(j*2+1);text(x-6,222,'QF1:'+b,4,blue);run('QF1:'+b,t+':P1',[(x,220),(x,177)],c);circle(x,169,8);line(x,177,x,161,c);text(x-19,168,t,4,blue);text(x+2,178,'P1',2.5);text(x+2,156,'P2',2.5);circle(x+53,169,9);text(x+51,167,'A',5,blue);text(x+49,183,m,3.5)
            run(t+':S1',m+':1',[(x+7,173),(x+30,173),(x+30,180),(x+53,180),(x+53,178)],red);run(m+':2',t+':S2',[(x+53,160),(x+53,151),(x+30,151),(x+30,165),(x+7,165)],dark)
            for k in range(2,5):
                z=x+30*(k-3);run(t+':P2',f'QF{k}:'+a,[(x,161),(x,126+k*2),(z,126+k*2),(z,93)],c);switch(z,93,a,b);text(z-7,74,'QF'+str(k),3.4,blue)
        return
    if p.get('code')!='PLC':return
    if all(f'{s}{i}' in tags for s,n in [('KM',4),('FR',3),('KA',4),('QF',7)] for i in range(1,n+1)) and all(f'X{i}.{j}' in tags for i in range(4,7) for j in range(1,4)):
        from motor_pages import motors
        motors(p,new,line,text,box,circle)
    if any(f'QF{i+8}' in tags and f'U{i+1}' in tags for i in range(4)):
        new(83,'驱动器进线保护与电机出线')
        dev={d['id']:d for d in p['items']};earth='#218149'
        text(26,242,'单相 AC 220 V    /    QF1 下游分配    /    支路保护选型待核，N、PE 上游及导轨等电位待落实',3.4,red)
        for i in range(4):
            x=26+93*i;u=f'U{i+1}';q=f'QF{i+8}';strip=f'X{i+9}';phase=[1,2,3,2][i]
            if u not in dev or q not in dev:continue
            text(x,228,u+'    '+dev[u]['name'],3.8,blue);line(x,224,x+82,224,blue)
            for j,(src,pin,c) in enumerate([(f'QF1:{2*phase}','L1',dark),('N:'+'bcde'[i],'L2' if i else 'L2/N',blue)]):
                z=x+12+j*24;a=str(1+j*2);b=str(2+j*2);text(z-6,214,src,3,c)
                run(src,q+':'+a,[(z,212),(z,193)],c);switch(z,193,a,b);run(q+':'+b,u+':'+pin,[(z,184),(z,155)],c);text(z-3,149,pin,2.7,blue)
            for j in range(6):line(x+11+j*4,189,x+13+j*4,189,blue)
            text(x+45,191,q,3.4,blue);text(x+45,184,dev[q]['model'],2.8);text(x+45,177,'2P  C10' if i else '2P  C16',2.9,red)
            src=f'PE{i+2}:1';pin='PE1' if i else 'PE';text(x+66,214,src,2.8,earth);run(src,u+':'+pin,[(x+72,212),(x+72,155)],earth);text(x+69,149,pin,2.7,earth)
            box(x+3,116,78,39,blue);text(x+10,135,dev[u]['model'],3.2,dark)
            if dev[u].get('directMotor'):
                for delta,name,desc in [(20,'U / V / W / PE','动力电缆'),(61,'编码器接口','反馈电缆')]:
                    z=x+delta;text(z-10,120,name,2.8,blue);line(z,116,z,74,dark);text(z+2,95,desc,2.8);circle(z,74,1.1,blue)
                box(x+4,55,76,18,blue);text(x+17,62,dev[u]['directMotor']+'   /   电缆直连',3.1,blue)
                continue
            for j,pin in enumerate(['U','V','W','PE']):
                z=x+12+20*j;t=strip+'.'+str(j+1);c=earth if j==3 else dark;src=u+':'+pin
                if j==3:src=u+':PE2' if i else 'PE6:1'
                direct=src.startswith(u+':');text(z-4,119 if direct else 106,src.split(':')[1] if direct else src,2.7,c)
                run(src,t+':1',[(z,116 if direct else 103),(z,82)],c);box(z-2,78,4,4,blue);text(z-5,70,t,2.9,blue);text(z-3,63,pin,3,c)
            text(x+4,54,'至柜外电机  /  屏蔽层连续性待核',2.8,dark)
        text(26,39,'V20 经 X9 出线。V90 动力及编码器电缆直接至各轴电机，控制电源见直流分配页。制动、STO、通信及屏蔽另核。',3,red)
    if 'DC1' in tags:
        new(82,'24 V 控制电源与端子分配');text(28,241,'DC1 输出逻辑分配  /  X2.8 至 X2.10 为伺服控制电源，X3.8 至 X3.10 为回线，熔芯额定值待核',3.2,blue)
        for i,c in enumerate(['#82512e' if p.get('rules',{}).get('palette')=='按 V1.2 电位色' else red,blue]):
            x0=33+i*186;source=['DC1:+V','DC1:-V'][i];text(x0,221,source,4,c)
            for j in range(10):
                x=x0+10+j*17.7;t=f'X{2+i}.{j+1}'
                if t not in tags:continue
                run(source,t+':1',[(x0,215),(x,215),(x,158)],c);box(x-2,145,4,13,blue);line(x,158,x,145,c);text(x-5,136,t,3.1,blue);circle(x,158,.8);circle(x,145,.8)
                targets=[w['b'] if w['a']==t+':2' else w['a'] for w in p['wires'] if t+':2' in (w['a'],w['b'])]
                if targets:
                    line(x,144,x,139,c);line(x,134,x,74,c);circle(x,73,1)
                    for l,v in enumerate(targets):text(x-9,65-6*l,v,2.7)
                else:text(x-4,65,'开路',3,red)
