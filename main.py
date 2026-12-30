from pathlib import Path
import base64, json, os, tempfile
import webview
import output, rulebook
from bridge import Session, CONFIG

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'output'


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf8')
    return str(path)


class Api:
    def __init__(self):
        self._latest = OUT
        self._folder = OUT
        self._session = Session()

    def begin_wiring(self,snapshot):return self._session.start(snapshot)
    def end_wiring(self):self._session.stop()
    def wiring_batches(self,key,seen):return self._session.poll(key,seen)
    def mcp_config(self):return json.dumps(CONFIG,ensure_ascii=False,indent=2)
    def copy_ai_prompt(self,text):
        import win32clipboard as cb,time
        if not isinstance(text,str) or len(text)>2000000:return False
        for _ in range(8):
            try:cb.OpenClipboard(webview.windows[0].native.Handle.ToInt64())
            except Exception:
                time.sleep(.04);continue
            try:
                cb.EmptyClipboard();cb.SetClipboardText(text,cb.CF_UNICODETEXT);return True
            finally:cb.CloseClipboard()
        return False

    def plate_png(self, project):
        from plate_image import render_plate
        path = window.create_file_dialog(webview.FileDialog.SAVE, save_filename='plate.png', file_types=('PNG (*.png)',))
        if not path:
            return None
        dest = Path(path if isinstance(path, str) else path[0]).with_suffix('.png')
        render_plate(project, dest)
        self._folder = dest.parent
        return str(dest)

    def library_parts(self):
        from part_library import read_rows
        return [r for r in read_rows() if r.get('official')]

    def official_parts(self,refresh=False):
        from part_library import options
        return options(refresh)

    def add_official(self,nr,k):
        import drafting
        from part_library import add_official
        row=add_official(nr,k)
        drafting.lib['meta'][nr]=row['meta']
        drafting.spec[nr]=row
        return row

    def eplan_available(self):
        from importlib.util import find_spec
        return bool(find_spec('pythonnet') and find_spec('numpy') and
                    Path(r'C:\Program Files\EPLAN\Platform\2027.0.3\Bin\Eplan.EplApi.Systemu.dll').is_file() and
                    Path(r'C:\Program Files\EPLAN\Electric P8\2027.0.3\Bin').is_dir())

    def export(self,data):
        if not self.eplan_available():return {'error':'请安装 EPLAN 2027 及可选依赖。'}
        return self._generate(data,False)

    def save(self, project):
        path = window.create_file_dialog(webview.FileDialog.SAVE, save_filename='project.json', file_types=('JSON (*.json)',))
        if path:
            target = Path(path if isinstance(path,str) else path[0]).with_suffix('.json')
            return '已保存 ' + write_json(target, project)

    def load(self):
        paths = window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=False, file_types=('JSON (*.json)',))
        if paths:
            try:
                data = json.loads(Path(paths[0]).read_text('utf-8-sig'))
                if data.get('format') != 'YF-project-1' or not isinstance(data.get('cabinets'), list):
                    raise ValueError('请打开由工作台保存的项目文件')
                return data
            except Exception as exc:
                return {'error': str(exc)}

    def rule_profiles(self):
        return rulebook.profiles()

    def store_profile(self, name, data):
        return rulebook.store(name, data)

    def folder(self):
        os.startfile(self._folder)

    def document(self, kind):
        os.startfile(self._latest / {'pdf': '图纸.pdf', 'xlsx': '工程清单.xlsx'}[kind])

    def export_ai_request(self, data):
        self._folder = self._latest
        return write_json(self._latest / '接线任务.json', data)

    def preview_png(self, data):
        choice = window.create_file_dialog(webview.FileDialog.SAVE, save_filename='三维预览.png', file_types=('PNG (*.png)',))
        if not choice:return None
        path = Path(choice if isinstance(choice,str) else choice[0]).with_suffix('.png')
        self._folder = path.parent
        path.write_bytes(base64.b64decode(data.split(',', 1)[1], validate=True))
        return str(path)

    def pdf(self, data):
        return self._generate(data,True)

    def _generate(self,data,pdf_only):
        try:
            path = window.create_file_dialog(webview.FileDialog.FOLDER, directory=str(self._folder))
            if not path:return {'cancelled': True}
            folder = Path(tempfile.mkdtemp(dir=path if isinstance(path,str) else path[0], prefix='job-'))
            result = output.generate(data, folder, pdf_only)
            self._latest = self._folder = folder
            return result
        except Exception as exc:
            return {'error': str(exc)}


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    api = Api()
    window = webview.create_window('天津益帆 EPLAN 工作台 · 社区版', (ROOT / 'index.html').as_uri(), js_api=api, width=1520, height=940, maximized=True)
    window.events.closed += api.end_wiring
    webview.start(gui='edgechromium')
