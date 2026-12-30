"""SD-EL-STD-001 V1.2 项目制图参数、导出副本与自查。"""
from pathlib import Path
from collections import Counter,defaultdict
import json,re,csv,copy,threading,math
BASE=Path(__file__).resolve().parent
STORE=BASE/'客户制图模板.json';lock=threading.RLock()
DEFAULT=dict.fromkeys('contact customer address manufacturer author checker review approval supply control power ip earth category cable gland notes'.split(),'')
DEFAULT.update({'frame':'V1.2','deviceForm':'带描述','terminalForm':'GUO三层','revision':'A','number':'WB-01','function':'EC','location':'CAB01','door':'DOOR','reportSize':'A4','palette':'按 V1.2 电位色','positive':'24V+','negative':'0V','lineMode':'保留项目线号','first':1,'spare':10})
def resolve(p):
    r={**DEFAULT,'location':p.get('location','CAB01'),'door':'DOOR'+p.get('location','')[3:],'number':p.get('number') or 'WB-01','function':'PLC' if p.get('code')=='PLC' else 'EC'}
    raw=p.get('rules',{})
    if not isinstance(raw,dict):raise ValueError('制图规则格式错误')
    for key in r:
        if key in raw:r[key]=raw[key]
        if key not in ['first','spare'] and (not isinstance(r[key],str) or len(r[key])>(420 if key=='notes' else 100)):raise ValueError('制图参数过长或格式错误')
    for k in ['function','location','door']:
        if not re.fullmatch('[A-Z0-9][A-Z0-9.]{0,11}',r[k]):raise ValueError('代号仅使用大写字母、数字或点')
    for key,values in [('frame',['Yifan','V1.2']),('deviceForm',['带描述','标准']),('terminalForm',['GUO三层','带颜色','无颜色','LFX 11','LFX 12']),('palette',['按 V1.2 电位色','按项目线色']),('reportSize',['A4','A3']),('positive',['24V+','P24']),('negative',['0V','N24']),('lineMode',['保留项目线号','控制线连续编号'])]:
        if r[key] not in values:raise ValueError('制图选项无效 '+key)
    for k,lo,hi in [('first',1,999999),('spare',10,90)]:
        if type(r[k])!=int or not lo<=r[k]<=hi:raise ValueError('编号或端子预留参数无效')
    return r
def profiles():
    return {'defaults':DEFAULT,'profiles':json.loads(STORE.read_text('utf8')) if STORE.exists() else []}
def store(name,data):
    if not isinstance(name,str) or not 0<len(name.strip())<=32:raise ValueError('模板名需为 1 到 32 个字符')
    with lock:
        rows=[v for v in profiles()['profiles'] if v['name']!=name];rows.append(dict(name=name,rules=resolve({'rules':data})))
        tmp=STORE.with_suffix('.tmp');tmp.write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf8');tmp.replace(STORE);return profiles()
def reference(p,tag):
    r=p['rules'];d=p['_faces'].get(tag.split(':')[0],1);loc=r['door'] if d==2 else r['location'];return '='+r['function']+'+'+loc+'-'+tag

def prepare(project,root):
    p=copy.deepcopy(project);r=p['rules']=resolve(p);p['number']=r['number'];p['_faces']={d['id']:d['f'] for d in p['items']}
    (root/'制图规则.json').write_text(json.dumps(r,ensure_ascii=False,indent=2),'utf8')
    nets={};n=r['first'];byEnd=defaultdict(set);byTag=defaultdict(set);connected=set();devices={d['id']:d for d in p['items']};maprows=[]
    colors={'24V+':'#82512e','0V':'#2870b9','PE':'#49853a','N':'#53aee4','N1':'#53aee4','L1':'#263239','L2':'#263239','L3':'#263239','L3.1':'#263239'}
    alias={'24V':'24V+','+24V':'24V+','P24':'24V+','N24':'0V'}
    def potential(v):return alias.get(str(v).strip().upper(),str(v).strip())
    def label(v):return {'24V+':r['positive'],'0V':r['negative']}.get(potential(v),nets.get(v,v))
    def power(w):return any(re.fullmatch(r'(KM\d+|FR\d+):[1-6]',w[t]) for t in 'ab') or w.get('fn') in ('动力母线','电源柜进线')
    reserved={w.get('net') for w in p['wires'] if power(w)};badcolor=[];missing=[]
    for w in p['wires']:
        old=w.get('net','');v=potential(old);w['_old']=old
        if '&' in old:raise ValueError('线号含 &，请检查 '+w['no'])
        if r['lineMode']=='控制线连续编号' and v not in colors and old not in reserved and not power(w):
            key=old or w['no']
            if key not in nets:
                while str(n) in reserved:n+=1
                nets[key]=str(n);n+=1
            w['net']=nets[key]
        else:w['net']=label(old)
        expected=colors.get(v,'#263239' if power(w) else None)
        if expected and expected.lower()!=w['color'].lower():badcolor.append(w['no'])
        if not w['net']:missing.append(w['no'])
        w['_print']=expected if expected and r['palette']=='按 V1.2 电位色' else w['color']
        for t in 'ab':
            connected.add(w[t].split(":")[0])
            if w['net']:byEnd[w[t]].add(w['net']);byTag[w[t].split(':')[0]].add(w['net'])
        maprows.append([w['no'],old,w['net'],reference(p,w['a']),reference(p,w['b']),w['color'],w['_print'],w.get('article') or '待选'])
    p['terminals']=[[a,b,c,label(v),fn] for a,b,c,v,fn in p.get('terminals',[])]
    conflicts=[t for t,v in byEnd.items() if len(v)>1];terms=[d['id'] for d in p['items'] if d['k']==3 and d['id'].startswith('X')];sides=[t for t in terms if len(byTag[t])>1];empty=[t for t in terms if t not in connected]
    emergency=[d['id'] for d in p['items'] if d['k']==16 or '急停' in d['name']];safety=any(d['id'].startswith('KS') or '安全继电器' in d['name'] for d in p['items']);pe=any(w.get('net')=='PE' for w in p['wires']);peMissing=[w['no'] for w in p['wires'] if w.get('net')=='PE' and not w.get('article')]
    def detail(a):return f'{len(a)} 项 · '+', '.join(a[:7])+(' …' if len(a)>7 else '') if a else '未检出'
    gaps=[s for k,s in zip('contact customer address manufacturer author checker review approval supply control'.split(),'客户 地址 制造商 设计 校对 审核 批准 电源 控制电压'.split()) if not r[k]]
    checks=[['序号','级别','自查项','结果或待核内容']]
    def check(key,value):checks.append([len(checks),'高' if len(checks)<10 else '中',key,value])
    check('参照代号分隔符','已限制 & 字符');check('急停与安全继电器','存在急停，未识别安全继电器，须核实安全链' if emergency and not safety else '按实际安全回路核对');check('直流正极及其他电位线色',detail(badcolor));check('急停黄色背景','按器件实物及面板复核' if emergency else '未识别急停');check('光栅接入','核对安全输入与控制器类型');check('SISTEMA 计算书','未导入，请按项目适用性核对');check('跨页同端点异号',detail(conflicts));check('同一端子两侧线号',detail(sides));check('重复导线编号 / 缺线号',detail([k for k,c in Counter(w['no'] for w in p['wires']).items() if c>1]+missing));check('屏蔽与接地','按通讯、动力和变频器线路分别复核');check('端子 / IO / BOM',f'{len(terms)} 端子，{len(p.get("io",[]))} 个项目 IO 定义，{len(devices)} 件');check('图形符号','图形页须按公司标准符号库复核');check('电缆型号与长度','柜内为下线估算，外部电缆待补');check('PLC 符号表','需与实际程序及导出符号表核对');check('PE 黄绿双色','未找到 PE 网络，需核实' if not pe else '检查实物双色线材，待选 '+str(len(peMissing))+' 根');check('封面与签审','待填 '+ '、'.join(gaps) if gaps else '字段已填，签审有效性另核');check('端子预留目标',f'目标 {r["spare"]}%（{math.ceil(len(terms)*r["spare"]/100)} 位），无接线记录 {len(empty)} 位，需确认实际空位');check('EPLAN 检查','未取得零错误零警告报告，仅供设计复核')
    if r["notes"]:check("客户补充要求", "详见 OV4，须人工逐项复核")
    for file,rows in [('出图自查',checks),('线号对照',[['编号','原线号','出图线号','完整起点','完整终点','原线色','图示线色','线材']]+maprows)]:
        with (root/(file+'.csv')).open('w',encoding='utf-8-sig',newline='') as out:csv.writer(out).writerows([['\''+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v for v in row] for row in rows])
    p['_checks']=checks
    return p
