// SPDX-License-Identifier: AGPL-3.0-or-later
// Static web UI. No inline scripts or styles (strict CSP); all dynamic text goes through textContent.
export const PAGE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>招式库 · kata-prompts</title>
<meta name="description" content="个人提示词库：网页 + HTTP API + MCP。内容 CC BY-NC-SA 4.0，代码 AGPL-3.0，商用需授权。">
<link rel="stylesheet" href="/app.css">
<script src="/app.js" defer></script>
</head>
<body>
<header>
  <h1><a href="#/" id="home">招式库 <small>kata-prompts</small></a></h1>
  <p class="sub">提示词随复盘升级 · 版本与效果挂钩 · <a href="#/forum">论坛维护</a> · <a href="/source" rel="noopener">源码</a></p>
</header>
<main id="app" tabindex="-1"><p>加载中…</p></main>
<footer>
  <p>提示词内容 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans" rel="noopener license">CC BY-NC-SA 4.0</a>（署名-非商业-相同方式共享），代码 AGPL-3.0。商业使用需事先取得授权。</p>
  <p>MCP：<code>POST https://prompts.5aos.com/mcp</code> · API：<code>/api/prompts</code></p>
</footer>
</body>
</html>`;

export const APP_CSS = `
:root{--bg:#faf8f3;--fg:#1d1b16;--mut:#6b665a;--acc:#b4441f;--card:#fff;--line:#e4dfd2;--ok:#2f7d4a;--bad:#b42318;--noise:#8a8578}
*{box-sizing:border-box}
body{margin:0;font:18px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--fg)}
header,main,footer{max-width:960px;margin:0 auto;padding:16px 20px}
.gen{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:24px}
.gen textarea{width:100%;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px}
.ts{margin:10px 0;min-height:65px}
[hidden]{display:none!important}
h1{margin:8px 0 0;font-size:28px}h1 a{color:inherit;text-decoration:none}h1 small{font-size:16px;color:var(--mut);font-weight:400}
.sub{margin:4px 0 0;color:var(--mut)}
a{color:var(--acc)}
footer{color:var(--mut);font-size:15px;border-top:1px solid var(--line);margin-top:32px}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:15px}
.bar{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0}
input[type=search],input[type=text],textarea,select{font:inherit;padding:12px 14px;border:2px solid var(--line);border-radius:10px;background:#fff;min-height:52px}
input[type=search]{flex:1 1 280px}
textarea{width:100%;min-height:52px;resize:vertical}
button,.btn{font:inherit;font-weight:600;min-height:52px;padding:10px 20px;border-radius:10px;border:2px solid var(--acc);background:var(--acc);color:#fff;cursor:pointer}
button.ghost{background:#fff;color:var(--acc)}
button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #f0a020;outline-offset:2px}
.list{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.item a{display:block;padding:16px 18px;background:var(--card);border:2px solid var(--line);border-radius:12px;text-decoration:none;color:inherit}
.item a:hover{border-color:var(--acc)}
.item h3{margin:0 0 4px;font-size:20px}.item p{margin:0;color:var(--mut)}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tag{font-size:13px;padding:2px 8px;border-radius:99px;background:#efe9dc;color:#5a5446}
.pager{display:flex;gap:10px;align-items:center;margin:16px 0}
.vars{display:grid;gap:14px;margin:12px 0}.vars label{display:block;font-weight:600}.vars .hint{font-weight:400;color:var(--mut);font-size:15px}
.req{color:var(--bad)}
pre.out{white-space:pre-wrap;word-break:break-word;background:#fff;border:2px solid var(--line);border-radius:12px;padding:16px;max-height:70vh;overflow:auto}
.missing{color:var(--bad);font-weight:600}
.lessons{list-style:none;padding:0;display:grid;gap:8px}.lessons li{padding:10px 14px;border-left:6px solid var(--noise);background:#fff;border-radius:8px}
.lessons li.helped{border-color:var(--ok)}.lessons li.hurt{border-color:var(--bad)}
table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid var(--line);padding:8px;text-align:left}
.status{min-height:1.6em;color:var(--ok);font-weight:600}
.hint{color:var(--mut)}
input.wide{width:100%}
input[type=password]{font:inherit;padding:12px 14px;border:2px solid var(--line);border-radius:10px;background:#fff;min-height:52px;flex:1 1 240px}
textarea.ed{min-height:65vh;font:16px/1.65 ui-monospace,SFMono-Regular,Menlo,monospace}
`;

export const APP_JS = `'use strict';
(function(){
const app=document.getElementById('app');
const TYPE_ZH={'coding-task':'编码任务',review:'评审',
'blind-test':'盲测出题','fix-list':'修复清单',writing:'写作',scheduled:'定时任务','browser-op':'浏览器操作',research:'调研',partial:'片段'};
function el(tag,attrs,...kids){const e=document.createElement(tag);if(attrs)for(const[k,v]of Object.entries(attrs)){if(v==null)continue;if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);}for(const c of kids.flat()){if(c==null)continue;e.append(c instanceof Node?c:document.createTextNode(String(c)));}return e;}
async function api(path,opts){const r=await fetch(path,opts);const d=await r.json().catch(()=>({error:'bad_response'}));if(!r.ok)throw new Error(d.error||('http_'+r.status));return d;}
function setView(...nodes){app.replaceChildren(...nodes);app.focus();}
function safeIdPath(id){return id.split('/').map(encodeURIComponent).join('/');}

const ERR_ZH={paid_only:'一句话生成现在只对充值用户开放',human_check_failed:'人机验证没通过，请再点一次验证',daily_limit_reached:'今天这台设备的生成次数用完了，明天再来',daily_budget_exhausted:'今天全站的免费额度用完了，明天再来',rate_limited:'太快了，等一分钟再试',idea_length_4_to_2000:'想法写 4 到 2000 个字',model_unavailable:'模型暂时不可用，稍后再试',generate_not_configured:'生成功能还没开'};
let cfg=null,tsReady=null,tsId=null,tsToken='';
function loadTurnstile(){if(tsReady)return tsReady;tsReady=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';sc.async=true;sc.onload=()=>res();sc.onerror=()=>rej(new Error('turnstile_load_failed'));document.head.append(sc);});return tsReady;}
async function genPanel(){
  if(!cfg)cfg=await api('/config.json').catch(()=>({}));
  if(!cfg.generate)return null;
  const idea=el('textarea',{rows:'3',maxlength:'2000',placeholder:'说一句你想让 AI 做的事，例如：帮我写个脚本每天备份服务器数据库','aria-label':'你的想法'});
  const ts=el('div',{class:'ts'});
  const btn=el('button',{type:'button'},'生成提示词');
  const status=el('p',{class:'status',role:'status'});
  const meta=el('p',{class:'hint'});
  const out=el('pre',{class:'out','aria-live':'polite',hidden:''});
  const assum=el('ul',{class:'hint'});
  const copy=el('button',{type:'button',class:'ghost',hidden:'',onclick:async()=>{try{await navigator.clipboard.writeText(out.textContent);status.textContent='已复制';}catch{status.textContent='复制失败，请手动选择文本';}}},'一键复制');
  if(cfg.turnstileSiteKey){loadTurnstile().then(()=>{tsId=window.turnstile.render(ts,{sitekey:cfg.turnstileSiteKey,callback:t=>{tsToken=t;},'expired-callback':()=>{tsToken='';},language:'zh-cn'});}).catch(()=>{status.textContent='人机验证加载失败，刷新再试';});}
  btn.addEventListener('click',async()=>{
    const v=idea.value.trim();if(v.length<4){status.textContent='想法写 4 到 2000 个字';return;}
    if(cfg.turnstileSiteKey&&!tsToken){status.textContent='先完成上面的人机验证';return;}
    btn.disabled=true;status.textContent='生成中，约 30–60 秒…';
    try{const r=await api('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idea:v,turnstile:tsToken})});
      out.textContent=r.prompt;out.hidden=false;copy.hidden=false;
      meta.textContent=r.template?('套用模板：'+r.template.title+' v'+r.template.version+(r.why?'（'+r.why+'）':'')):'没有合适模板，按通用骨架写成';
      assum.replaceChildren(...(r.assumptions||[]).map(a=>el('li',null,'假设：'+a)));
      status.textContent=(r.missingVariables&&r.missingVariables.length)?'还有变量没填：'+r.missingVariables.join('、'):'好了';
    }catch(e){status.textContent='失败：'+(ERR_ZH[e.message]||e.message);}
    finally{btn.disabled=false;tsToken='';if(window.turnstile&&tsId!=null)window.turnstile.reset(tsId);}
  });
  return el('section',{class:'gen'},el('h2',null,'一句话生成提示词'),idea,ts,el('div',{class:'bar'},btn,copy),status,meta,assum,out);
}
const FH={'Content-Type':'application/json','X-Kata':'1'};
function fapi(path,body){return api('/api/forum'+path,body?{method:'POST',headers:FH,body:JSON.stringify(body),credentials:'same-origin'}:{credentials:'same-origin'});}
const FERR={wrong_password:'密码不对',locked_out:'错误次数太多，已暂时锁定，过一阵再试',rate_limited:'太快了，等一分钟再试',conflict:'别处已经保存过更新的版本，请刷新页面再改',login_required:'请先输入密码',bad_slug:'地址只能用小写字母、数字和短横线（2 到 60 个）',exists:'这个地址已经有文章了',bad_title:'请填写标题',bad_input:'标题不能为空',forbidden:'请求被拒绝，请刷新页面'};
const ferr=e=>FERR[e.message]||('出错了：'+e.message);
const ts=s=>s.slice(0,16).replace('T',' ')+' UTC';
const backHome=()=>el('p',null,el('a',{href:'#/'},'← 返回模板库'));
function forumLogin(next){
  const pw=el('input',{type:'password',autocomplete:'current-password','aria-label':'密码',maxlength:'200',placeholder:'密码'});
  const st=el('p',{class:'missing',role:'status'});
  const go=el('button',{type:'button',onclick:async()=>{if(!pw.value)return;go.disabled=true;st.textContent='';try{await fapi('/login',{password:pw.value});pw.value='';next();}catch(e){st.textContent=ferr(e);}finally{go.disabled=false;}}},'进入');
  pw.addEventListener('keydown',e=>{if(e.key==='Enter')go.click();});
  setView(backHome(),el('h2',null,'论坛维护'),el('p',null,'这个专栏需要密码才能进入。'),el('div',{class:'bar'},pw,go),st);
  pw.focus();
}
async function forumList(){
  let d;try{d=await fapi('/docs');}catch(e){if(e.message==='login_required')return forumLogin(forumList);setView(backHome(),el('p',{class:'missing'},ferr(e)));return;}
  const ul=el('ul',{class:'list'});
  for(const x of d.items)ul.append(el('li',{class:'item'},el('a',{href:'#/forum/'+encodeURIComponent(x.slug)},el('h3',null,x.title),el('p',null,'v'+x.version+' · 更新 '+ts(x.updated)+' · '+x.size+' 字'))));
  const t=el('input',{type:'text',placeholder:'新文章标题',maxlength:'120','aria-label':'新文章标题'});
  const s=el('input',{type:'text',placeholder:'地址，如 v2ex-agent',maxlength:'60','aria-label':'文章地址'});
  const st=el('p',{class:'missing',role:'status'});
  const mk=el('button',{type:'button',class:'ghost',onclick:async()=>{const slug=s.value.trim();try{await fapi('/create',{slug,title:t.value.trim(),body:''});location.hash='#/forum/'+encodeURIComponent(slug);}catch(e){st.textContent=ferr(e);}}},'新建');
  const out=el('button',{type:'button',class:'ghost',onclick:async()=>{await fapi('/logout',{}).catch(()=>{});forumLogin(forumList);}},'退出登录');
  setView(backHome(),el('h2',null,'论坛维护'),el('p',null,'论坛养号与维护经验提示词。可以直接在网页上改，每次保存都留版本，随时回滚。'),d.items.length?ul:el('p',null,'还没有文章。'),el('h3',null,'新建文章'),el('div',{class:'bar'},t,s,mk),st,el('div',{class:'bar'},out));
}
async function forumDoc(slug){
  let d;try{d=await fapi('/doc?slug='+encodeURIComponent(slug));}catch(e){if(e.message==='login_required')return forumLogin(()=>forumDoc(slug));setView(el('p',null,el('a',{href:'#/forum'},'← 返回专栏')),el('p',{class:'missing'},ferr(e)));return;}
  let base=d.version,dirty=false;
  const title=el('input',{type:'text',maxlength:'120','aria-label':'标题',class:'wide'});title.value=d.title;
  const ta=el('textarea',{class:'ed','aria-label':'正文',maxlength:'200000',spellcheck:'false'});ta.value=d.body;
  const ver=el('p',{class:'hint'});const showVer=m=>{ver.textContent='当前 v'+m.version+' · 更新 '+ts(m.updated);};showVer(d);
  const st=el('p',{class:'status',role:'status'});
  const mark=()=>{dirty=true;st.textContent='有未保存的修改';};ta.addEventListener('input',mark);title.addEventListener('input',mark);
  const hist=el('ul',{class:'lessons'});
  const prevT=el('h3',{hidden:''});const pre=el('pre',{class:'out',hidden:''});
  async function loadHist(){
    hist.replaceChildren();
    try{const h=await fapi('/history?slug='+encodeURIComponent(slug));
      for(const x of h.items){
        const view=el('button',{type:'button',class:'ghost',onclick:async()=>{try{const o=await fapi('/version?slug='+encodeURIComponent(slug)+'&v='+x.version);prevT.textContent='v'+x.version+' 的内容（只读）';pre.textContent=o.body;prevT.hidden=false;pre.hidden=false;prevT.scrollIntoView();}catch(e){st.textContent=ferr(e);}}},'查看');
        const rb=el('button',{type:'button',class:'ghost',onclick:async()=>{if(dirty&&!confirm('有未保存的修改，回滚会丢掉它们，继续吗？'))return;if(!confirm('回滚到 v'+x.version+'？回滚也会存成新版本，可以再撤回。'))return;try{await fapi('/rollback',{slug,version:x.version,baseVersion:base});forumDoc(slug);}catch(e){st.textContent=ferr(e);}}},'回滚到这版');
        hist.append(el('li',null,el('strong',null,'v'+x.version),' '+ts(x.updated)+' · '+x.size+' 字'+(x.note?' · '+x.note:''),el('div',{class:'bar'},view,rb)));}
      if(!h.items.length)hist.append(el('li',null,'还没有旧版本。'));
    }catch(e){hist.append(el('li',null,ferr(e)));}
  }
  async function doSave(){save.disabled=true;st.textContent='保存中…';try{const m=await fapi('/save',{slug,title:title.value,body:ta.value,baseVersion:base});base=m.version;dirty=false;showVer(m);st.textContent='已保存为 v'+m.version;loadHist();}catch(e){st.textContent=ferr(e);}finally{save.disabled=false;}}
  const save=el('button',{type:'button',onclick:doSave},'保存');
  const copy=el('button',{type:'button',class:'ghost',onclick:async()=>{try{await navigator.clipboard.writeText(ta.value);st.textContent='已复制';}catch{st.textContent='复制失败，请手动选择文本';}}},'一键复制');
  ta.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();doSave();}});
  setView(el('p',null,el('a',{href:'#/forum'},'← 返回专栏')),el('label',{class:'hint'},'标题'),title,ver,el('div',{class:'bar'},save,copy),st,ta,el('h3',null,'历史版本'),hist,prevT,pre);
  loadHist();
}
let state={q:'',type:'',page:1};
async function list(){
  const q=el('input',{type:'search',placeholder:'搜索标题、标签、正文…','aria-label':'搜索',value:state.q,maxlength:'100'});
  const sel=el('select',{'aria-label':'类型'},el('option',{value:''},'全部类型'));
  const types=await api('/api/types').catch(()=>({types:[]}));
  for(const t of types.types){const o=el('option',{value:t.type},(TYPE_ZH[t.type]||t.type)+' ('+t.count+')');if(t.type===state.type)o.selected=true;sel.append(o);}
  const go=el('button',{type:'button',onclick:()=>{state.q=q.value.trim();state.type=sel.value;state.page=1;list();}},'搜索');
  q.addEventListener('keydown',e=>{if(e.key==='Enter')go.click();});
  const params=new URLSearchParams({q:state.q,type:state.type,page:String(state.page)});
  let d;try{d=await api('/api/prompts?'+params);}catch(e){setView(el('p',{class:'missing'},'加载失败：'+e.message));return;}
  const ul=el('ul',{class:'list'});
  for(const p of d.items){ul.append(el('li',{class:'item'},el('a',{href:'#/p/'+safeIdPath(p.id)},el('h3',null,p.title),el('p',null,(TYPE_ZH[p.type]||p.type)+' · v'+p.version+(p.lessonCount?' · '+p.lessonCount+' 条教训':'')),p.description?el('p',null,p.description):null,el('div',{class:'tags'},p.tags.map(t=>el('span',{class:'tag'},t))))));}
  const pages=Math.max(1,Math.ceil(d.total/d.limit));
  const pager=el('div',{class:'pager'},
    el('button',{type:'button',class:'ghost',disabled:state.page<=1?'':null,onclick:()=>{state.page--;list();}},'上一页'),
    el('span',null,'第 '+state.page+' / '+pages+' 页，共 '+d.total+' 条'),
    el('button',{type:'button',class:'ghost',disabled:state.page>=pages?'':null,onclick:()=>{state.page++;list();}},'下一页'));
  const g=await genPanel().catch(()=>null);
  setView(...(g?[g]:[]),el('h2',null,'模板库'),el('div',{class:'bar'},q,sel,go),d.items.length?ul:el('p',null,'没有找到。'),pager);
}
async function detail(id){
  let p;try{p=await api('/api/prompts/'+safeIdPath(id));}catch(e){setView(el('p',{class:'missing'},'没有这条提示词。'),el('a',{href:'#/'},'返回列表'));return;}
  const inputs={};
  const form=el('div',{class:'vars'});
  for(const v of p.variables){
    const id='v_'+v.name;
    const long=(v.default||'').length>60||/TEXT|VERBATIM|RULES|PLAN|STUDY/.test(v.name);
    const inp=long?el('textarea',{id,rows:'3',maxlength:'20000'}):el('input',{type:'text',id,maxlength:'20000'});
    if(v.default!=null)inp.placeholder='默认：'+v.default;
    inputs[v.name]=inp;
    form.append(el('div',null,el('label',{for:id},v.name,v.required&&v.default==null?el('span',{class:'req'},' *'):null,v.desc?el('span',{class:'hint'},' — '+v.desc):null),inp));
  }
  const out=el('pre',{class:'out','aria-live':'polite'},p.content);
  const miss=el('p',{class:'missing'});
  const status=el('p',{class:'status',role:'status'});
  async function doRender(){
    const vars={};for(const[k,i]of Object.entries(inputs))if(i.value)vars[k]=i.value;
    try{const r=await api('/api/prompts/'+safeIdPath(p.id)+'/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({variables:vars})});
      out.textContent=r.content;miss.textContent=r.missingVariables.length?'还缺：'+r.missingVariables.join('、'):'';}
    catch(e){miss.textContent='渲染失败：'+e.message;}
  }
  let t;form.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(doRender,400);});
  const copy=el('button',{type:'button',onclick:async()=>{try{await navigator.clipboard.writeText(out.textContent);status.textContent='已复制';}catch{status.textContent='复制失败，请手动选择文本';}setTimeout(()=>status.textContent='',2500);}},'一键复制');
  const parts=[el('p',null,el('a',{href:'#/'},'← 返回列表')),el('h2',null,p.title),
    el('p',null,(TYPE_ZH[p.type]||p.type)+' · v'+p.version+' · '+p.label+(p.updated?' · 更新 '+p.updated:'')),
    p.description?el('p',null,p.description):null,
    el('div',{class:'tags'},p.tags.map(x=>el('span',{class:'tag'},x)))];
  if(p.variables.length)parts.push(el('h3',null,'填写变量'),form);
  parts.push(el('div',{class:'bar'},copy),status,miss,out);
  if(p.acceptance.length)parts.push(el('h3',null,'验收项'),el('ul',null,p.acceptance.map(a=>el('li',null,a))));
  if(p.lessons.length)parts.push(el('h3',null,'教训时间线'),el('ul',{class:'lessons'},p.lessons.map(l=>el('li',{class:['helped','hurt','noise'].includes(l.effect)?l.effect:''},el('strong',null,(l.date||'')+' '+(l.effect||'')),' ',l.lesson,l.from?el('div',{class:'hint'},'来自：'+l.from):null))));
  if(p.results.length){const tb=el('table',null,el('tr',null,el('th',null,'版本'),el('th',null,'指标'),el('th',null,'值'),el('th',null,'日期')));for(const r of p.results)tb.append(el('tr',null,el('td',null,r.version),el('td',null,r.metric),el('td',null,r.value),el('td',null,r.date)));parts.push(el('h3',null,'效果记录'),tb);}
  if(p.changelog)parts.push(el('h3',null,'变更记录'),el('pre',{class:'out'},p.changelog));
  setView(...parts);
  if(p.variables.length)doRender();
}
function route(){const h=location.hash||'#/';if(h==='#/forum'){forumList();}else if(h.startsWith('#/forum/')){forumDoc(decodeURIComponent(h.slice(8)));}else if(h.startsWith('#/p/')){detail(h.slice(4).split('/').map(decodeURIComponent).join('/'));}else list();}
window.addEventListener('hashchange',route);route();
})();
`;
