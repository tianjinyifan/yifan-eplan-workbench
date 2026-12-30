"""工作台独立部件库。读取本机已授权的 EPLAN 部件。"""
from pathlib import Path
import re,json,sys,os,tempfile,subprocess,base64,gzip,unicodedata,hashlib,threading
import xml.etree.ElementTree as ET
BASE=Path(__file__).resolve().parent
LIB=BASE/'部件资源'/'我的部件'
MASTER=BASE/'部件资源'/'本机索引.xml'
LOCK=threading.RLock()
def read_rows():
    return [json.loads(f.read_text('utf8')) for f in LIB.glob('*.json')]
def extend(data):
    for row in read_rows():
        if row.get('official'):
            data['meta'][row['model']]=row['meta'];data['stock'].append({k:row[k] for k in ['model','k','w','h','depth']})
    return data
def save_row(row):
    LIB.mkdir(parents=True,exist_ok=True)
    key=hashlib.sha256(row['model'].casefold().encode()).hexdigest()[:24]
    target=LIB/(key+'.json')
    with LOCK:
        if target.exists():raise ValueError('型号已存在，请先在部件库中搜索')
        tmp=target.with_suffix('.tmp');tmp.write_text(json.dumps(row,ensure_ascii=False),'utf8');tmp.replace(target)
    return row
def classify(s):
    for k,pat in [(1,'断路器|breaker|MCB'),(9,'接触器|contactor'),(3,'接线端子|terminal block'),(8,'继电器|relay'),(2,'电源模块|power supply'),(4,'交换机|工业以太网|PLC|CPU|switching hub'),(10,'人机界面|触摸屏|HMI'),(14,'按钮|pushbutton'),(7,'变频器|inverter')]:
        if re.search(pat,s,re.I):return k
    return 4
def export(root,nr):
    res=subprocess.run([str(Path(sys.executable).with_name('python.exe')),str(BASE/'portal_export.py'),str(root),nr],creationflags=subprocess.CREATE_NO_WINDOW,env=dict(os.environ,PYTHONIOENCODING='utf8'),capture_output=True,encoding='utf8',errors='replace',timeout=180)
    if 'DONE' not in res.stdout:raise ValueError('EPLAN 无法回读，请检查本机授权、部件库和三维宏。'+res.stderr[-200:])
def options(refresh=False):
    MASTER.parent.mkdir(parents=True,exist_ok=True)
    if refresh or not MASTER.exists():
        with LOCK,tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
            root=Path(temp);export(root,'--list');tmp=MASTER.with_suffix('.tmp');tmp.write_bytes((root/'master.xml').read_bytes());tmp.replace(MASTER)
    result=[]
    for d in ET.parse(MASTER).findall('part'):
        def a(key):return d.get('P_ARTICLE_'+key,'')
        if not a('MACRO') or not a('EDP_CHECKSUM'):continue
        try:w,h,z=(float(a(s).replace(',','.')) for s in ['WIDTH','HEIGHT','DEPTH'])
        except ValueError:continue
        if min(w,h,z)<5 or max(w,h,z)>5000:continue
        desc=next((p.split('@')[-1] for lang in ('zh_CN','en_US','de_DE') for p in a('DESCR1').split(';') if p.startswith(lang)),'')
        result.append(dict(model=a('PARTNR'),name=desc[:80],brand=a('MANUFACTURER'),kind=a('TYPENR'),k=classify(desc),w=w,h=h,depth=z))
    return result
def logical_ports(d):
    names=[v.strip() for t in d.iter('functiontemplate') for v in t.get('connectionDesignation','').splitlines()]
    return list(dict.fromkeys(v for v in names if re.fullmatch(r'[\w.+/-]{1,30}',v)))

def native_row(root,nr,k):
    import numpy as np
    from views import load
    tree=ET.parse(root/'master.xml');d=next(x for x in tree.findall('part') if x.get('P_ARTICLE_PARTNR')==nr)
    key,tag,article,*_=next(t for line in next(root.glob('*.wri')).read_text('utf8').splitlines() if len(t:=line.split('\t'))>2 and t[2]==nr)
    if article!=nr or not d.get('P_ARTICLE_EDP_CHECKSUM'):raise ValueError('部件号或 EDP 来源未通过核对')
    groups=load(root);vs=[g for g in groups.values() if g[0]==key and g[2]]
    xyz=np.concatenate([p for g in vs for p in g[2]]);xyz-=(xyz.max(0)+xyz.min(0))/2;size=np.ptp(xyz,axis=0);dims=[float(d.get('P_ARTICLE_'+s).replace(',','.')) for s in ['WIDTH','HEIGHT','DEPTH']]
    # XB005 的原厂宏含突出于 100 mm 壳体的部分，防碰撞按宏外包尺寸。
    if nr=='SIE.6GK5005-0BA00-1AB2' and np.allclose(size,[45.302,122.91,87.126],atol=.15):dims=size.round(3).tolist()
    if np.any(abs(size-dims)>np.maximum(5,np.array(dims)*.12)):raise ValueError('宏与标称宽高深偏差过大，暂未入库')
    raw=np.column_stack((xyz,np.concatenate([c for g in vs for c in g[3]]))).astype('<f4').tobytes()
    ref=d.get('P_ARTICLE_REF_TERMINAL_NAME');pins={}
    for pattern in tree.findall('terminal'):
        if not ref or pattern.get('P_PART_TERMINAL_NAME')!=ref:continue
        for pin in pattern.findall('terminalPosition'):
            name='.'.join(filter(None,[pin.get('devicetag'),pin.get('name')]))
            if not re.fullmatch(r'[\w.+/-]{1,30}',name):continue
            v={s:float(pin.get(s,'0')) for s in ['xpos','ypos','zpos','ydir','zdir','mincrosssection','maxcrosssection','maxwirecount','strippinglength']}
            if 0<=v['xpos']<=dims[0] and 0<=v['ypos']<=dims[1]:pins[name]=dict(v,terminal=name)
    meta=dict(article=nr,mesh=size.tolist(),checksum=d.get('P_ARTICLE_EDP_CHECKSUM'),macro=d.get('P_ARTICLE_MACRO'),symbol=d.get('P_ARTICLE_GROUPSYMBOLMACRO'),outline=not d.get('P_ARTICLE_MACRO'),pattern=ref,pins=pins)
    pic=d.get('P_ARTICLE_PICTUREFILE','');image='';folder=Path(r'C:\Users\Public\Eplan\Data\图片\Company name');src=(folder/pic[10:]).resolve()
    if src.is_relative_to(folder) and src.is_file():
        from PIL import Image
        im=Image.open(src).convert('RGB');im.thumbnail((440,440));image='部件资源/'+hashlib.sha256(nr.encode()).hexdigest()[:16]+'.jpg';im.save(BASE/image,quality=93)
    return dict(model=nr,brand=d.get('P_ARTICLE_MANUFACTURER',''),name=d.get('P_ARTICLE_TYPENR',nr),w=dims[0],h=dims[1],depth=dims[2],k=int(k),official=True,meta=meta,ports=list(pins) or logical_ports(d),mesh64=base64.b64encode(gzip.compress(raw)).decode(),picture=image)
def add_official(nr,k):
    if int(k) not in range(17) or not any(row['model']==nr for row in options()):raise ValueError('请选择本机索引中的有效部件')
    if nr in [r['model'] for r in read_rows()]:raise ValueError('该部件已在库中')
    with LOCK,tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        root=Path(temp);export(root,nr);return save_row(native_row(root,nr,k))
