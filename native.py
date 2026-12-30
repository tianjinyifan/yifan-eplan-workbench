import sys,os,json,traceback
from pathlib import Path
import clr
from System.Threading import Thread,ThreadStart,ApartmentState
from System.Reflection import Assembly
from System import Activator,Int32,String
binpath=r'C:\Program Files\EPLAN\Platform\2027.0.3\Bin'
p8=r'C:\Program Files\EPLAN\Electric P8\2027.0.3\Bin'
sys.path.extend([binpath,p8]); dlls=[os.add_dll_directory(p) for p in [binpath,p8]]
template=r'C:\ProgramData\EPLAN\O_Data\Electric P8 Data\2027.0.3\Templates\EPLAN\IEC_bas003.zw9'
def draw():
    app=lock=project=None
    try:
        asm=Assembly.LoadFrom(binpath+'\\Eplan.EplApi.Systemu.dll')
        app=Activator.CreateInstance(asm.GetType('Eplan.EplApi.System.EplApplication'))
        app.EplanBinFolder=p8
        app.Init('',False,True)
        for name in ['Base','DataModel']: clr.AddReference('Eplan.EplApi.'+name+'u')
        from Eplan.EplApi.DataModel import LockingStep,ProjectManager,Page,PagePropertyList,DocumentTypeManager,PropertyValue
        from Eplan.EplApi.Base import PointD
        from Eplan.EplApi.DataModel.Graphics import Text,Line
        lock=LockingStep()
        root=Path(sys.argv[1]).resolve()
        out=root/'Control.elk'
        if out.exists() or out.with_suffix('.edb').exists(): raise ValueError('目标已存在')
        project=ProjectManager().CreateProject(str(out),template)
        print('created',project.Pages.Length,flush=True)
        import layout3d
        report=layout3d.create(project,root)
        config=json.loads((root/'制图规则.json').read_text('utf8'));location=config['location']
        expected={}
        for n,title,ops in json.loads((root/'pages.json').read_text('utf8')):
            p=PagePropertyList()
            p.DESIGNATION_PLANT=PropertyValue.op_Implicit(String(config['function']))
            p.DESIGNATION_LOCATION=PropertyValue.op_Implicit(String(location))
            p.PAGE_COUNTER=PropertyValue.op_Implicit(Int32(n))
            page=Page()
            page.Create(project,DocumentTypeManager.DocumentType.Graphics,p)
            page.Properties.PAGE_NOMINATIOMN=PropertyValue.op_Implicit(String(title))
            for op in ops:
                x,y,a,b=op
                if isinstance(a,str):
                    text=Text();text.Create(page,a,float(b));text.Location=PointD(x,y)
                elif (x,y)!=(a,b): Line().Create(page,PointD(x,y),PointD(a,b))
            print(page.Name,page.AllPlacements.Length,flush=True)
            expected[str(page.Name)]=page.AllPlacements.Length
        lock.Dispose();lock=None
        project.Close();project=None
        lock=LockingStep()
        project=ProjectManager().OpenProject(str(out))
        layout3d.verify(project,root,report)
        actual={str(pg.Name):pg.AllPlacements.Length for pg in project.Pages}
        print(actual,flush=True)
        if not all(count>0 and actual.get(key)==count for key,count in expected.items()):
            raise ValueError('回读图元数量不匹配')
        project.Close();project=None
        lock.Dispose();lock=None
        print('DONE',flush=True)
    except BaseException: traceback.print_exc()
    finally:
        if lock:lock.Dispose()
        if project:project.Close()
        if app:app.Exit()
t=Thread(ThreadStart(draw));t.SetApartmentState(ApartmentState.STA);t.Start();t.Join()
