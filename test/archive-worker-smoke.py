"""Offline Chromium, actual Worker and isolated in-memory KV."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
day='2026-12-20'
now=day+'T06:00:00.000Z'
def doc(version):
    return dict(slug='archive-notes',title='分块恢复验收',body='记录 '+str(version),version=version,updated=now)
records=[['d:archive-notes',doc(2)],['h:archive-notes:000001',doc(1)]]
raw=json.dumps(dict(format='kata-forum-backup-part-v2',date=day,index=0,records=records),separators=(',',':'),ensure_ascii=False)
data=raw.encode()
m=dict(format='kata-forum-backup-manifest-v2',date=day,status='ready',records=2,bytes=len(data),startedAt=now,completedAt=now,
    chunks=[dict(index=0,records=2,bytes=len(data),sha256=hashlib.sha256(data).hexdigest())])
payload=(json.dumps(m)+'\n'+raw+'\n').encode()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('KATA_CHROMIUM'),args=['--no-sandbox'])
    server=subprocess.Popen(['node','test/ui-worker-fixture.mjs'],cwd=root,env={**os.environ,'KATA_ARCHIVE_FIXTURE':'isolated'},text=True,stdout=subprocess.PIPE)
    try:
        origin='http://127.0.0.1:'+server.stdout.readline().strip()
        page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,color_scheme='dark')
        page.set_default_timeout(12000)
        errors=[]
        page.on('dialog',lambda d:d.accept())
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.goto(origin+'/#/forum')
        page.get_by_label('密码',exact=True).fill('local-fixture-only')
        page.get_by_role('button',name='进入',exact=True).click()
        page.get_by_role('link',name='备份与回收站',exact=True).click()
        page.get_by_label('选择分段备份文件').set_input_files({'name':'test.katabak','mimeType':'application/x-ndjson','buffer':payload})
        page.get_by_role('button',name='准备文件恢复').click()
        expect(page.get_by_text('文件已逐段核对。',exact=False)).to_be_visible()
        assert page.evaluate("fetch('/api/forum/doc?slug=archive-notes').then(r=>r.status)")==404
        page.get_by_role('button',name='运行预检／重试').click()
        expect(page.get_by_role('button',name='确认预检结果并开始恢复',exact=True)).to_be_visible()
        assert page.evaluate("fetch('/api/forum/doc?slug=archive-notes').then(r=>r.status)")==404
        page.get_by_role('button',name='确认预检结果并开始恢复',exact=True).click()
        expect(page.get_by_text('恢复已完成，请回文档列表核对。')).to_be_visible(timeout=20000)
        expect(page.get_by_text('读回凭据：2 条，含 1 个历史版本。')).to_be_visible()
        assert page.evaluate("fetch('/api/forum/doc?slug=archive-notes').then(r=>r.json())")==doc(2)
        assert page.evaluate("fetch('/api/forum/version?slug=archive-notes&v=1').then(r=>r.json())")==doc(1)
        assert page.evaluate('document.documentElement.scrollWidth')==390 and not errors,errors
        print('PASS 390×844 real Worker: login, file stage, zero-data preflight, confirmation, exact old & current values, visible readback receipt, zero page errors')
    finally:
        server.terminate();server.wait(timeout=5);browser.close()
