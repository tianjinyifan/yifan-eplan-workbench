"""JSON CLI for local tool-enabled AI clients without MCP."""
import sys,json,argparse
from bridge import available,fetch,submit

def run():
    ap=argparse.ArgumentParser(description='EPLAN wiring review bridge')
    ap.add_argument('action',choices=['list','read','submit','reply']);ap.add_argument('--session',default='');args=ap.parse_args()
    if args.action=='list':return {'projects':available()}
    if args.action=='read':return fetch(args.session)
    if not args.session:raise ValueError('submit 需使用 read 返回的 --session')
    if args.action=='reply':
        from bridge import reply
        data=json.loads(sys.stdin.buffer.read(100001).decode('utf-8-sig'));return reply(args.session,data['turn'],data['text'])
    from wiring_mcp import Wire
    payload=json.loads(sys.stdin.buffer.read(350001).decode('utf-8-sig'))
    wires=payload['wires'] if isinstance(payload,dict) else payload
    if not isinstance(wires,list):raise ValueError('需要导线数组')
    return submit(args.session,[Wire.model_validate(row).model_dump() for row in wires])
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8');status=0
    try:result=run()
    except (ValueError,KeyError,TypeError,OSError) as e:result={'error':str(e)};status=1
    print(json.dumps(result,ensure_ascii=False));sys.exit(status)
