"""Local UI contract smoke. Requires Python Playwright and Chromium for development only.
Run: KATA_CHROMIUM=/path/to/chromium python3 test/ui-smoke.py
All network requests are intercepted. No production/KV claims are made.
"""
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
repo=Path(__file__).resolve().parents[1]
asset_cmd="import * as s from './worker/src/web.mjs';process.stdout.write(JSON.stringify(s))"
assets=json.loads(subprocess.check_output(['node','--input-type=module','-e',asset_cmd],cwd=repo))

XSS='<img src=x onerror=window.__xss=1>'
docs=[dict(slug='a-demo',space='kb',title='本地文档',version=2,author='admin',size=99,updated='Sun 2026-12-20 8:00 PM CST (UTC+08:00)',tags=['走查'],level='confirmed',source=XSS,supersedes=['x-old']),
  dict(slug='x-old',space='kb',title='旧的文档',version=3,author='admin',size=9,updated='Sun 2026-12-20 8:00 PM CST (UTC+08:00)',tags=[],level='report',stale=True,superseded_by='a-demo')]
body=dict(docs[0], body='# 见证标题\n新行\n相同行\n\n**粗体见证**')
old=dict(body,version=1,body='# 见证标题\n旧行\n相同行')
proposal=dict(key='p:demo',agentName='练习智能体',title='提议标题',slug='a-demo',space='kb',baseVersion=2,created=body['updated'],body='# 见证标题\n建议新增')
with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('KATA_CHROMIUM'), args=['--no-sandbox'])
  for viewport in [{'width':390,'height':844},{'width':1280,'height':900}]:
    page=b.new_page(viewport=viewport,color_scheme='dark' if viewport['width']==390 else 'light')
    errors=[]; state={'reauth':False,'import':0,'approval':None,'search':None,'save':None}
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
      url=urlsplit(r.request.url);path=url.path; qs=parse_qs(url.query)
      data=r.request.post_data_json if r.request.method=='POST' else {}
      headers={'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'"}
      def doc(v,status=200): return r.fulfill(status=status,json=v)
      if path=='/': return r.fulfill(status=200,body=assets['PAGE_HTML'],content_type='text/html',headers=headers)
      if path=='/app.js': return r.fulfill(status=200,body=assets['APP_JS'],content_type='application/javascript')
      if path=='/app.css': return r.fulfill(status=200,body=assets['APP_CSS'],content_type='text/css')
      if path=='/api/forum/docs':
        if qs: state['search']=qs
        return doc({'items':docs})
      if path=='/api/forum/dashboard': return doc(dict(pending=1,expiring=[{'name':'练习凭证'}],latestBackup='2026-12-20',unusualLogin={'country':'ZZ','at':'2026-12-20T12:00Z'}))
      if path=='/api/forum/doc': return doc(body)
      if path=='/api/forum/save':
        state['save']=data;return doc(dict(body,version=3,level=data.get('level','confirmed'),supersedes=data.get('supersedes',['x-old'])))
      if path=='/api/forum/history': return doc({'items':[old]})
      if path=='/api/forum/version': return doc(old if qs['v']==['1'] else body)
      if path=='/api/forum/proposals': return doc({'items':[proposal] if state['approval'] is None else []})
      if path=='/api/forum/proposals/approve':
        state['approval']=data['body'];return doc({'slug':'a-demo','version':3})
      if path=='/api/forum/backup/snapshots': return doc({'items':[{'date':'2026-12-20','bytes':300}]})
      if path=='/api/forum/trash': return doc({'items':[dict(old,deletedAt='2026-12-20')]})
      if path=='/api/forum/backup/preview':
        assert data['mode']=='missing' and data['date']=='2026-12-20'
        return doc(dict(fingerprint='PreviewFixture',add=1,update=0,skip=1,conflicts=0,writes=2))
      if path=='/api/forum/backup/import':
        assert data['fingerprint']=='PreviewFixture'
        if not state['reauth']:return doc({'error':'reauth_required'},428)
        state['import']+=1;return doc({'add':1,'update':0,'skip':1})
      if path=='/api/forum/reauth':
        assert data['password']=='fixture-only'
        state['reauth']=True;return doc({'ok':True})
      if path=='/api/forum/agents':
        return doc({'items':[{'id':'fixture','name':'练习凭证','scopes':['read'],'spaces':['kb'],'created':'2026-12-20','lastUsed':'','expiresAt':'2026-12-26','expiring':True,'ipRanges':[],'usage':{'reads':1,'writes':2}}]})
      return doc({'error':'not_found'},404)
    page.route('https://kata.invalid/**',route)
    page.on('dialog',lambda dialog:dialog.accept())
    page.goto('https://kata.invalid/#/forum')
    expect(page.get_by_text('待审核 1 条')).to_be_visible()
    expect(page.get_by_text('14 天内到期凭证 1 把')).to_be_visible()
    expect(page.get_by_text('最近异常登录：2026-12-20 12:00 UTC · ZZ')).to_be_visible()
    page.get_by_role('searchbox',name='搜索文档').fill('正文关键字')
    page.get_by_role('button',name='搜索',exact=True).click()
    expect(page.get_by_text('本地文档')).to_be_visible()
    assert state['search']=={'q':['正文关键字']}
    expect(page.get_by_text('已被 a-demo 取代')).to_be_visible()
    if os.environ.get('KATA_SHOT'): page.screenshot(path=f"{os.environ['KATA_SHOT']}-list-{viewport['width']}.png",full_page=True)
    expect(page.get_by_text('已过时（报告超 14 天）')).to_be_visible()
    expect(page.get_by_text('出处：'+XSS)).to_be_visible()
    assert page.locator('img').count()==0 and not page.evaluate('window.__xss')
    page.get_by_text('本地文档').click()
    expect(page.get_by_role('combobox',name='证据等级')).to_have_value('confirmed')
    expect(page.get_by_role('textbox',name='出处（任务名/提交号/URL）')).to_have_value(XSS)
    expect(page.get_by_role('textbox',name='取代的文档地址，逗号分隔')).to_have_value('x-old')
    page.get_by_role('combobox',name='证据等级').select_option('report')
    page.get_by_role('textbox',name='取代的文档地址，逗号分隔').fill('x-old，y-older')
    page.get_by_role('button',name='保存',exact=True).click()
    expect(page.get_by_text('已保存为 v3')).to_be_visible()
    sv=state['save'];assert sv['level']=='report' and sv['supersedes']==['x-old','y-older'] and 'source' not in sv and 'superseded_by' not in sv and 'expires' not in sv,sv
    page.get_by_role('textbox',name='取代的文档地址，逗号分隔').fill('a-demo')
    page.get_by_role('button',name='保存',exact=True).click()
    expect(page.get_by_text('取代的文档：最多 5 个地址')).to_be_visible()
    if os.environ.get('KATA_SHOT'): page.screenshot(path=f"{os.environ['KATA_SHOT']}-doc-{viewport['width']}.png",full_page=False)
    page.goto('https://kata.invalid/#/forum/a-demo')
    page.get_by_role('button',name='预览',exact=True).click()
    expect(page.get_by_role('heading',name='见证标题')).to_be_visible()
    expect(page.locator('.preview strong')).to_have_text('粗体见证')
    page.get_by_role('button',name='对比',exact=True).click()
    expect(page.locator('.diff del')).to_have_text('- 旧行')
    expect(page.locator('.diff ins').first).to_have_text('+ 新行')
    page.goto('https://kata.invalid/#/forum/~review')
    page.get_by_role('button',name='查看差异／编辑').click()
    expect(page.locator('.diff ins')).to_have_text('+ 建议新增')
    page.get_by_role('textbox',name='编辑拟采纳内容：提议标题').fill('不同的采纳正文')
    page.get_by_role('button',name='采纳',exact=True).click()
    expect(page.get_by_text('已采纳，a-demo 现在是 v3')).to_be_visible()
    assert state['approval']=='不同的采纳正文'
    page.goto('https://kata.invalid/#/forum/~backup')
    page.get_by_role('button',name='用此快照预览').click()
    expect(page.get_by_text('预览差异（尚未写入）')).to_be_visible()
    assert state['import']==0
    page.get_by_role('button',name='确认导入').click()
    page.locator('dialog input').fill('fixture-only')
    page.get_by_role('button',name='验证并继续').click()
    expect(page.get_by_text('已完成。新增 1，更新 0，跳过 1。请回文档列表核对。')).to_be_visible()
    assert state['import']==1
    page.get_by_role('link',name='智能体凭证').click()
    expect(page.get_by_text('14 天内到期',exact=True)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth')==viewport['width']
    assert min(h['height'] for h in page.get_by_role('button').evaluate_all('(a)=>a.map(e=>({height:e.getBoundingClientRect().height})).filter(e=>e.height)'))>=48
    assert not errors,errors
    print('PASS',viewport,'kb level/source/supersedes marks+edit (escaped), dashboard, title/body search, Markdown, version diff, editable proposal, snapshot preview/step up, credential expiry, width/height/console')
