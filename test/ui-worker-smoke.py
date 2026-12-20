"""Local browser integration, no external service.
Requires: npm test (to produce dist/data.mjs), Python Playwright, Chromium.
Run: KATA_CHROMIUM=/path/to/chromium python3 test/ui-worker-smoke.py
"""
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright, expect
repo=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('KATA_CHROMIUM'), args=['--no-sandbox'])
    for width,height in [(375,667),(390,844)]:
        server=subprocess.Popen(['node','test/ui-worker-fixture.mjs'],cwd=repo,text=True,stdout=subprocess.PIPE)
        page=None
        try:
            port=int(server.stdout.readline())
            origin=f'http://127.0.0.1:{port}'
            page=browser.new_page(viewport={'width':width,'height':height},color_scheme='dark',is_mobile=True,has_touch=True)
            page.set_default_timeout(7000)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('dialog',lambda d:d.accept())
            page.route('**/*',lambda r: r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.goto(origin+'/#/forum')
            page.get_by_label('密码',exact=True).fill('local-fixture-only')
            page.get_by_role('button',name='进入',exact=True).click()
            expect(page.get_by_role('region',name='今天要处理')).to_be_visible()
            page.get_by_label('新文章标题').fill('本地蔬菜笔记')
            page.get_by_label('文章地址').fill('veggies')
            page.get_by_role('button',name='新建',exact=True).click()
            page.get_by_label('正文',exact=True).fill('# 罗勒\n旧记录')
            page.get_by_label('标签，用逗号分隔').fill('阳台')
            page.get_by_role('button',name='保存',exact=True).click()
            expect(page.get_by_text('已保存为 v2')).to_be_visible()
            page.get_by_label('正文',exact=True).fill('# 罗勒\n本地检索关键字')
            page.get_by_role('button',name='保存',exact=True).click()
            expect(page.get_by_text('已保存为 v3')).to_be_visible()
            page.get_by_label('左侧版本').fill('2')
            page.get_by_label('右侧版本').fill('3')
            page.get_by_role('button',name='对比',exact=True).click()
            expect(page.locator('.diff del')).to_have_text('- 旧记录')
            expect(page.locator('.diff ins')).to_have_text('+ 本地检索关键字')
            page.get_by_role('link',name='返回知识库后台').click()
            page.get_by_role('searchbox',name='搜索文档').fill('本地检索关键字')
            page.get_by_role('button',name='搜索',exact=True).click()
            expect(page.get_by_role('heading',name='本地蔬菜笔记')).to_be_visible()
            page.get_by_role('link',name='智能体凭证',exact=True).click()
            page.get_by_label('智能体名字').fill('本地提议者')
            page.get_by_role('button',name='生成凭证',exact=True).click()
            page.locator('dialog[open],.tokenbox:not([hidden])').first.wait_for()
            if page.locator('dialog[open]').count():
                page.get_by_label('验证密码').fill('local-fixture-only')
                page.get_by_role('button',name='验证并继续').click()
            token=page.locator('.tokenbox pre').inner_text()
            response=page.request.post(origin+'/api/kb/propose',headers={'Authorization':'Bearer '+token},
                data={'slug':'veggies','title':'本地蔬菜笔记','body':'# 罗勒\n提议记录','baseVersion':3,'space':'kb'})
            assert response.ok,(response.status,response.text())
            page.get_by_role('link',name='待审核',exact=True).click()
            page.get_by_role('button',name='查看差异／编辑').click()
            expect(page.locator('.diff ins')).to_have_text('+ 提议记录')
            page.get_by_role('textbox',name='编辑拟采纳内容：本地蔬菜笔记').fill('# 罗勒\n审核后记录')
            page.get_by_role('button',name='采纳',exact=True).click()
            expect(page.get_by_text('已采纳，veggies 现在是 v4')).to_be_visible()
            page.get_by_role('link',name='备份与回收站').click()
            with page.expect_download() as dl:
                page.get_by_role('link',name='下载 JSON 备份').click()
            data=dl.value.path().read_bytes()
            page.locator('input[type=file]').set_input_files({'name':'local-backup.json','mimeType':'application/json','buffer':data})
            page.get_by_role('button',name='预览文件差异').click()
            expect(page.get_by_text('预览差异（尚未写入）')).to_be_visible()
            expect(page.get_by_text('计划写入 0')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth')==width, page.evaluate('document.documentElement.scrollWidth')
            assert not errors,errors
            print(f'PASS {width}x{height}: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview')
        finally:
            if page: page.close()
            server.terminate();server.wait(timeout=5)
    browser.close()
