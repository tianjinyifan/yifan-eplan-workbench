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
        import layout3d as l
        s=l.InstallationSpace();s.Create(project,'S1');s.Properties.INSTALLATIONSPACE_DESIGNATION=l.prop('S1')
        clr.AddReference('Eplan.EplApi.MasterDatau')
        from Eplan.EplApi.MasterData import MDPartsManagement,MDPartsDatabase
        from System import Enum
        db=MDPartsManagement().OpenDatabase();print(db.Name,db.Parts.Length,list(Enum.GetNames(MDPartsDatabase.DataFormat)),flush=True)
        fmt=next(x for x in Enum.GetValues(MDPartsDatabase.DataFormat) if 'xml' in str(x).lower())
        db.ExportPartsDatabaseItems(str(root/'master.xml'),fmt,True,True,True,True,True,True);db.Close()
        import xml.etree.ElementTree as ET
        db={d.get('P_ARTICLE_PARTNR'):d for d in ET.parse(root/'master.xml').findall('part')}
        if sys.argv[2]=='--list':print('DONE',flush=True);return
        catalog=[sys.argv[2]]
        for i,nr in enumerate(catalog):
            if nr not in db or not db[nr].get('P_ARTICLE_MACRO'):
                print('NO MACRO',nr,flush=True);continue
            c=l.Component();c.Create(project,nr,'1');c.SetParent(s,False);c.Name='+C01-K'+str(i+1);c.Move(500.*i,0.,0.);print(nr,l.bounds(c),[str(a.PartNr) for a in c.ArticleReferences],flush=True)
        l.Export3D().InstallationSpacesToVrml(l.Array[l.InstallationSpace]([s]),str(root))
        print('DONE',flush=True)
    except BaseException: traceback.print_exc()
    finally:
        if lock:lock.Dispose()
        if project:project.Close()
        if app:app.Exit()
t=Thread(ThreadStart(draw));t.SetApartmentState(ApartmentState.STA);t.Start();t.Join()
