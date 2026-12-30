"""Check the public demo without customer data, a model account or EPLAN."""
import json
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path

from PIL import Image
from openpyxl import load_workbook
from main import Api, ROOT, output, webview
from plate_image import render_plate


def check(window, api):
    for _ in range(100):
        if window.evaluate_js('typeof P!=="undefined" && !!P?.wires && !!document.querySelector("#render canvas")'):
            break
        time.sleep(.1)
    else:
        raise AssertionError('The demonstration failed to load')
    project = window.evaluate_js('jobData()')
    assert (len(project['items']), len(project['wires'])) == (118, 130)
    assert project['title']=='1200 PLC 柜' and project['plate']==[699,1696]
    assert window.evaluate_js('view===1 && face===0 && !P.items.some(d=>layoutError(d))')
    pins={d['id']+':'+p for d in project['items'] for p in d['ports']}
    pairs={frozenset((w['a'],w['b'])) for w in project['wires']}
    assert len(pairs)==130 and all(len(pair)==2 and pair<=pins for pair in pairs)
    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder)
        render_plate(project, dest / 'plate.png')
        with Image.open(dest / 'plate.png') as image:
            print('PNG', image.size)
            image.verify()
        result = output.generate(project, dest, True)
        assert (dest / '图纸.pdf').read_bytes().startswith(b'%PDF')
        book = load_workbook(dest / '工程清单.xlsx', read_only=True)
        print('PDF pages', result['count'], 'Excel sheets', len(book.sheetnames))
        book.close()
    window.evaluate_js('clearWire();prepareAssistant()')
    key = api.begin_wiring(window.evaluate_js('snapshot()'))
    command = [sys.executable, str(ROOT / 'wiring_cli.py')]
    wire = {k:project['links'][0][k] for k in ('a','b','fn','net','color','area')}
    for action in ('read', 'submit'):
        proc = subprocess.run([*command, action, '--session', key], input=json.dumps([wire]).encode(),
                              capture_output=True, timeout=30, check=True)
        response = json.loads(proc.stdout)
        if action == 'read':
            assert response['session'] == key
        else:
            assert response['received'] == 1
    assert api.wiring_batches(key, [])['wires'][0]['a'] == wire['a']
    assert window.evaluate_js('P.wires.length') == 0


if __name__ == '__main__':
    api = Api()
    window = webview.create_window('Community smoke test', (ROOT/'index.html').as_uri(), js_api=api, hidden=True)
    errors = []
    def test():
        try:
            check(window, api)
        except Exception:
            errors.append(traceback.format_exc())
        finally:
            api.end_wiring()
            window.destroy()
    webview.start(test)
    if errors:
        sys.exit(errors[0])
    print('PASS')
