"""Offline Chromium contract test for archive controls (no cloud service).
KATA_CHROMIUM=/path/to/chromium python3 test/archive-ui-smoke.py
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
script="import {ARCHIVE_JS} from './worker/src/archive-web.mjs';process.stdout.write(ARCHIVE_JS)"
source=subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT,text=True)
helpers="""
const app=document.querySelector('main');
function el(tag,attrs,...kids){const e=document.createElement(tag); Object.entries(attrs||{}).forEach(([k,v])=>{if(v!=null)e.setAttribute(k,v);});
for(const c of kids.flat())if(c!=null)e.append(c instanceof Node?c:document.createTextNode(String(c))); return e;}
function button(label,fn,cls){const b=el('button',{class:cls},label);b.onclick=fn;return b;}
const field=(text,node)=>el('label',null,text,node);
async function fapi(path,body){const r=await fetch('/api/forum'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
const d=await r.json();if(!r.ok)throw Error(d.error);return d;}
app.append(archiveUi({el,button,field,fapi,sensitive:fapi,ferr:e=>e.message}));
"""
date='2026-12-21'
raw=json.dumps(dict(format='kata-forum-backup-part-v2',date=date,index=0,records=[['d:sample','虚构记录']]),separators=(',',':'),ensure_ascii=False)
part=dict(index=0,records=1,bytes=len(raw.encode()),sha256=hashlib.sha256(raw.encode()).hexdigest())
manifest=dict(format='kata-forum-backup-manifest-v2',date=date,status='ready',records=1,bytes=part['bytes'],chunks=[part])
document=(json.dumps(manifest,separators=(',',':'))+'\n'+raw+'\n').encode()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('KATA_CHROMIUM'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844},accept_downloads=True)
    page.set_default_timeout(10000)
    page.add_init_script("delete window.showSaveFilePicker;")
    page.on('dialog', lambda d:d.accept())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    state={'job':None,'writes':0,'log':[]}
    def route(r):
        q=urlsplit(r.request.url)
        path=q.path
        if path=='/':
            return r.fulfill(body='<!doctype html><meta charset=utf-8><main></main><script src="/main.js"></script>',content_type='text/html',
                headers={'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'"})
        if path=='/main.js':
            return r.fulfill(body=source+'\n'+helpers,content_type='application/javascript; charset=utf-8')
        name=path.rsplit('/',1)[-1]
        payload=r.request.post_data_json if r.request.method=='POST' else None
        state['log'].append((name,payload))
        if name=='days':return r.fulfill(json={'items':[dict(date=date,status='ready',records=1,chunks=1)]})
        if name=='job':return r.fulfill(json={'enabled':True,'job':state['job']})
        if name=='manifest':return r.fulfill(json=manifest)
        if name=='chunk':
            assert parse_qs(q.query)=={'date':[date],'index':['0']}
            return r.fulfill(body=raw,content_type='application/json')
        if name=='start':
            assert payload=={'manifest':manifest}
            state['job']=dict(id='fixture',stage='upload',batch=0,batches=2,uploaded=0,chunks=1,quotaDay=date,paused=False)
        elif name=='upload':
            assert payload=={'id':'fixture','index':0,'chunk':raw}
            state['job'].update(stage='check',uploaded=1)
        elif name=='action':
            j=state['job']
            if payload['op']=='next' and j['stage']=='check': j.update(stage='ready')
            elif payload['op']=='begin' and j['stage']=='ready':j.update(stage='apply')
            elif payload['op']=='next' and j['stage']=='apply':
                state['writes']+=1
                j['batch']+=1
                if j['batch']==2:j['stage']='complete'
            elif payload['op']=='pause':j['paused']=True
            elif payload['op']=='continue':j['paused']=False
            else:assert False,payload
        else:return r.fulfill(status=404,json={'error':'not_found'})
        return r.fulfill(json={'job':state['job']})
    page.route('https://archive.invalid/**',route)
    page.goto('https://archive.invalid/')
    with page.expect_download() as download:
        page.get_by_role('button',name='下载 '+date).click()
    assert download.value.path().read_bytes()==document
    page.get_by_label('选择分段备份文件').set_input_files({'name':'fiction.katabak','mimeType':'application/x-ndjson','buffer':document})
    page.get_by_role('button',name='准备文件恢复').click()
    expect(page.get_by_text('文件已逐段核对。',exact=False)).to_be_visible()
    assert state['writes']==0
    page.get_by_role('button',name='运行预检／重试').click()
    expect(page.get_by_role('button',name='确认预检结果并开始恢复')).to_be_visible()
    assert state['writes']==0
    page.get_by_role('button',name='确认预检结果并开始恢复').click()
    expect(page.get_by_role('button',name='暂停',exact=True)).to_be_enabled()
    page.get_by_role('button',name='暂停',exact=True).click()
    expect(page.get_by_text('已暂停；可在此页继续。')).to_be_visible()
    count=state['writes']
    assert count<=1
    page.reload()
    expect(page.get_by_role('button',name='取消暂停')).to_be_visible()
    page.get_by_role('button',name='取消暂停').click()
    expect(page.get_by_role('button',name='继续恢复／重试')).to_be_enabled()
    page.get_by_role('button',name='继续恢复／重试').click()
    expect(page.get_by_text('恢复已完成，请回文档列表核对。')).to_be_visible()
    assert state['writes']==2
    assert not errors,errors
    print('PASS archive 390px: one verified NDJSON download, streamed stage, separate preflight/consent, pause/reload/continue')
