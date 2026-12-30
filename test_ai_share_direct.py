from main import Api,ROOT as BASE,webview
import sys,time,traceback
class Test(Api):
 def copy_ai_prompt(self,text):self.prompt=text;return True
api=Test();errors=[]
w=webview.create_window('AI 共享与直接接线验证',(BASE/'index.html').as_uri()+'#projects',js_api=api,hidden=True)
def run():
 try:
  js=w.evaluate_js;time.sleep(2)
  js('addSample(0);clearWire();$("aiLink").click()');time.sleep(.5)
  assert js('$("heading").textContent.startsWith("AI 共享")&&!$("adviser")&&!$("equipment")&&!$("provider")&&!!$("shareBtn")&&document.querySelectorAll(".chatGrip").length===8')
  assert js('!$("advancedShare").open&&Array.from($("advancedShare").querySelectorAll("details")).length===4')
  js('$("shareBtn").click()')
  for _ in range(100):
   if js('!!assistant.key&&!assistant.starting'):break
   time.sleep(.1)
  assert api.prompt and js('!!assistant.key')
  assert str(BASE) not in api.prompt
  import subprocess,json
  assert len(api.prompt)<600
  line=next(x for x in api.prompt.splitlines() if x.startswith('Get-Content'))
  command='$connection='+line.partition('-LiteralPath ')[2].partition(' -Raw')[0]+'; '+line
  proc=subprocess.run(['powershell.exe','-NoProfile','-Command',command],capture_output=True,encoding='utf8',timeout=25)
  assert proc.returncode==0,proc.stderr
  config=json.loads(proc.stdout);assert config['session']==js('assistant.key')
  proc=subprocess.run(['powershell.exe','-NoProfile','-Command',command+'; '+config['powershell_read']],capture_output=True,encoding='utf8',timeout=25)
  assert proc.returncode==0,proc.stderr
  assert '"devices"' in proc.stdout
  js('$("dialog").close();$("aiBtn").click()');assert js('!$("dialog").open&&!wiringJob&&$("status").textContent.includes("等待")')
  js('checkedRows([{...P.links[0],area:1.5}],"AI");renderRows();chooseReview(true);shareLabel();$("aiBtn").click()')
  assert js('!$("dialog").open&&wiringJob.batch.length===1&&P.wires.length===0&&$("playTitle").textContent.includes("已选建议")')
  js('cancelAnimationFrame(wiringJob.frame);wiringJob.fraction=1;advanceWire(1)');assert js('!wiringJob&&P.wires.length===1');js('undo()');assert js('P.wires.length===0')
  js('$("aiBtn").click()');assert js('!$("dialog").open&&!!wiringJob&&$("playTitle").textContent.includes("参考表")');js('finishWires()');assert js('P.wires.length===0')
  js('prepareAssistant();checkedRows([{...P.links[0],area:0}],"AI");$("aiBtn").click()');assert js('!wiringJob&&!$("dialog").open&&$("status").textContent.includes("勾选")')
  js('$("aiLink").click();chooseReview(true);$("dialog").close();$("aiBtn").click()');assert js('!!wiringJob&&!$("dialog").open');js('finishWires();endAssistant();P.links=[];$("aiBtn").click()');assert js('!wiringJob&&!$("dialog").open')
  js('openConnection();$("dialog").close();info("普通窗口","test")');assert js('$("dialog").offsetWidth===440');print('PASS')
 except Exception:errors.append(traceback.format_exc())
 finally:api.end_wiring();w.destroy()
webview.start(run)
if errors:sys.exit(errors[0])
