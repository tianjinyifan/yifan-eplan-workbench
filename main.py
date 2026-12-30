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
        return []

    def save(self, project):
        path = window.create_file_dialog(webview.FileDialog.SAVE, save_filename='project.json', file_types=('JSON (*.json)',))
        if path:
            target = Path(path).with_suffix('.json')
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
        self._folder = self._latest
        path = self._latest / '三维预览.png'
        path.write_bytes(base64.b64decode(data.split(',', 1)[1], validate=True))
        return str(path)

    def pdf(self, data):
        try:
            folder = Path(tempfile.mkdtemp(dir=OUT, prefix='job-'))
            result = output.generate(data, folder, True)
            self._latest = self._folder = folder
            return result
        except Exception as exc:
            return {'error': str(exc)}


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    api = Api()
    window = webview.create_window('天津益帆 EPLAN 工作台 · 社区版', (ROOT / 'index.html').as_uri(), js_api=api, width=1520, height=940)
    window.events.closed += api.end_wiring
    webview.start(gui='edgechromium')
