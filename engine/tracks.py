"""Read only subtitle responses supplied by the active player. Never replay requests."""
import os,sys,subprocess,json,re,asyncio,html,sqlite3,hashlib,time
from pathlib import Path
ROOT=Path(__file__).resolve().parent
TOOLS=Path(os.environ.get('VIETSUB_TOOLS',Path.home()/'Documents/Repos_and_tools'))
def decode(bodies):
    sys.path.insert(0,str(TOOLS/'reverse-api-engineer/src'))
    try:
        from reverse_api.browser.har import Exchange,_entry
    finally:
        sys.path.pop(0)
    entries=[]
    for i,body in enumerate(bodies):
        ex=Exchange('player','TextTrack',request={'url':f'https://player.invalid/{i}.vtt'},
             response={'status':200,'mimeType':'text/vtt'},body=body,wall=time.time())
        entries.append(_entry(ex))
    blob={'log':{'version':'1.2','creator':{'name':'reverse-api-engineer','version':'1'},'entries':entries}}
    module=TOOLS/'rea/dist/browser/history/HarCapture.js'
    code="""import {decodeHarCapture} from '%s';
    import {readFileSync} from 'node:fs';
    const har=decodeHarCapture(readFileSync(0,'utf8'),[]);
    console.log(JSON.stringify(har.records.map(r=>r.reported.response.content.text)));""" % module.as_uri()
    result=subprocess.run(['node','--input-type=module','-e',code],input=json.dumps(blob).encode(),
        capture_output=True,timeout=6,check=True,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    return json.loads(result.stdout)
def stamp(t):
    n=0
    for part in t.replace(',','.').split(':'):n=n*60+float(part)
    return round(n*1000)
def parse(body):
    if body.lstrip().startswith('{'):
        for e in json.loads(body).get('events',[]):
            if 'segs' in e and 'dDurationMs' in e:
                yield [e['tStartMs'],e['tStartMs']+e['dDurationMs'],''.join(s.get('utf8','') for s in e['segs'])]
        return
    for block in re.split(r'\n[ \t]*\n',body.replace('\r','')):
        match=re.search(r'(?m)^([\d:]+[.,]\d+)\s*-->\s*([\d:]+[.,]\d+).*\n',block)
        if match:
            yield [stamp(match[1]),stamp(match[2]),block[match.end():]]
def clean(rows):
    out=[]
    for a,b,t in rows:
        if not (0<=a<b<86400000):continue
        name=re.search(r'<v\s+([^>]{1,32})>',t) or re.match(r'^([A-Z][A-Z .-]{1,22}):\s+',t)
        label=name[1].strip().title() if name else ''
        if name and not name[0].startswith('<'):t=t[name.end():]
        t=html.unescape(re.sub('<[^>]+>','',t))
        parts=[p.strip(' -–') for p in re.split(r'\n\s*[-–]\s*|(?<=[.?!])\s+[-–](?=[A-Z])',t,maxsplit=1) if p.strip(' -–')]
        for i,p in enumerate(parts):
            p=' '.join(p.split())
            if not p or len(p)>500 or '♪' in p or '♫' in p:continue
            out.append([int(a),int(b),'',p,label or ('Lượt '+str(i+1) if len(parts)>1 else ''),0])
    return sorted(out,key=lambda r:r[0])[:8000]
def extract(msg):
    bodies=msg.get('bodies',[])[:4]
    source='VTT'
    if bodies:
        try:
            bodies=decode(bodies)
            source='RAE + REA'
        except Exception as e:print('Dùng trình đọc dự phòng',type(e).__name__)
    for body in bodies:
        try:rows=clean(parse(body))
        except (TypeError,ValueError,KeyError,AttributeError):continue
        if rows:return rows,source
    return clean(msg.get('native',[])),'TextTrack'
def translate(engine,rows):
    db=sqlite3.connect(ROOT/'data'/'translations.sqlite')
    try:
        db.execute('CREATE TABLE IF NOT EXISTS phrases (id TEXT PRIMARY KEY, vi TEXT)')
        for row in rows:
            key=hashlib.sha256(('opus1:'+row[3]).encode()).hexdigest()
            cached=db.execute('SELECT vi FROM phrases WHERE id=?',(key,)).fetchone()
            if cached:row[2]=cached[0]
            else:
                row[2]=engine.infer(row[3],True)['vi']
                db.execute('INSERT OR REPLACE INTO phrases VALUES (?,?)',(key,row[2]))
        db.commit()
    finally:db.close()
async def run(ws,engine):
    try:
        msg=json.loads(await asyncio.wait_for(ws.recv(),10))
        rows,source=await asyncio.to_thread(extract,msg)
        if not rows:return await ws.send('null')
        start=next((i for i,r in enumerate(rows) if r[1]>msg.get('at',0)),0)
        order=list(range(start,len(rows)))+list(range(start))
        for k in range(0,len(order),10):
            ids=order[k:k+10]
            await asyncio.to_thread(translate,engine,[rows[i] for i in ids])
            await ws.send(json.dumps(dict(count=len(rows),source=source,items=[[i,rows[i]] for i in ids]),ensure_ascii=False))
    except (ValueError,TypeError,KeyError,TimeoutError,IndexError):await ws.close(4002,'Invalid track')
