// SPDX-License-Identifier: AGPL-3.0-or-later
// Static web UI. No inline scripts or styles (strict CSP); all dynamic text goes through textContent.
import { ARCHIVE_JS } from './archive-web.mjs';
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
  <p class="sub">提示词随复盘升级 · 版本与效果挂钩 · <a href="#/forum">知识库后台</a> · <a href="/source" rel="noopener">源码</a></p>
</header>
<main id="app" tabindex="-1"><p>加载中…</p></main>
<footer>
  <p>提示词内容 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans" rel="noopener license">CC BY-NC-SA 4.0</a>（署名-非商业-相同方式共享），代码 AGPL-3.0。商业使用需事先取得授权。</p>
  <p>MCP：<code>POST https://prompts.5aos.com/mcp</code> · API：<code>/api/prompts</code></p>
</footer>
</body>
</html>`;

export const APP_CSS = `
:root{--bg:#f6f3ec;--bg2:#efe8da;--fg:#1f1c17;--mut:#6d675b;--acc:#b4441f;--acc2:#d9653b;--accbg:#fbe9e1;--card:#fffdf9;--line:#e6dfd0;--ok:#2f7d4a;--bad:#b42318;--noise:#8a8578;--shadow:0 1px 2px rgba(60,40,20,.06),0 6px 20px rgba(60,40,20,.07);--r:16px}
@media (prefers-color-scheme:dark){:root{--bg:#17150f;--bg2:#1f1c15;--fg:#efe9dc;--mut:#a9a192;--acc:#ef8a5e;--acc2:#f2a47d;--accbg:#3a2419;--card:#221f18;--line:#3a352a;--ok:#6fc28a;--bad:#f07a6a;--noise:#9a9282;--shadow:0 1px 2px rgba(0,0,0,.3),0 8px 24px rgba(0,0,0,.35)}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:18px/1.65 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:linear-gradient(180deg,var(--bg2) 0,var(--bg) 280px) no-repeat,var(--bg);color:var(--fg)}
header,main,footer{max-width:980px;margin:0 auto;padding:16px 20px}
header{padding-top:28px}
h1{margin:0;font-size:30px;letter-spacing:.5px}h1 a{color:inherit;text-decoration:none;display:inline-flex;align-items:center;gap:12px}
h1 a::before{content:"式";display:inline-grid;place-items:center;width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;font-size:24px;box-shadow:var(--shadow)}
h1 small{font-size:15px;color:var(--mut);font-weight:500}
h2{font-size:24px;margin:20px 0 10px}h3{font-size:19px;margin:22px 0 8px}
.sub{margin:10px 0 0;color:var(--mut);display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;line-height:1.4}
.sub a{padding:6px 12px;border-radius:999px;background:var(--card);border:1px solid var(--line);text-decoration:none;font-weight:600}
a{color:var(--acc)}
footer{overflow-wrap:anywhere;color:var(--fg);opacity:.8;font-size:15px;border-top:1px solid var(--line);margin-top:40px;padding-bottom:40px}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:15px}
.gen{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:18px;margin-bottom:24px;box-shadow:var(--shadow)}
.gen textarea{width:100%}
.ts{margin:10px 0;min-height:65px}
[hidden]{display:none!important}
.bar{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;align-items:center}
input[type=search],input[type=text],input[type=password],textarea,select{font:inherit;color:var(--fg);padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--card);min-height:52px;transition:border-color .15s,box-shadow .15s}
input[type=search]{flex:1 1 280px}input[type=password]{flex:1 1 240px}
input:hover,textarea:hover,select:hover{border-color:#cfc5b2}
input:focus,textarea:focus,select:focus{outline:none;border-color:var(--acc);box-shadow:0 0 0 4px var(--accbg)}
input.wide{width:100%}
textarea{width:100%;min-height:52px;resize:vertical}
textarea.ed{min-height:65vh;font:16px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--card)}
button,.btn{font:inherit;font-weight:600;min-height:52px;padding:10px 22px;border-radius:12px;border:1.5px solid var(--acc);background:#9f3618;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(180,68,31,.25);transition:transform .08s,box-shadow .15s,background .15s}
button:hover{box-shadow:0 4px 14px rgba(180,68,31,.32)}button:active{transform:translateY(1px)}
button:disabled{opacity:.55;cursor:not-allowed;box-shadow:none}
button.ghost{background:var(--card);color:var(--acc);box-shadow:none;border-color:var(--line)}
button.ghost:hover{border-color:var(--acc);background:var(--accbg)}
button.danger{background:var(--card);color:var(--bad);border-color:var(--bad);box-shadow:none}button.danger:hover{background:rgba(180,35,24,.08)}
pre.cmd{white-space:pre;overflow-x:auto;word-break:normal}
button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #f0a020;outline-offset:2px}
.list{list-style:none;padding:0;margin:0;display:grid;gap:12px}
@media (min-width:760px){.list{grid-template-columns:1fr 1fr}}
.item a{display:block;height:100%;padding:16px 18px;background:var(--card);border:1px solid var(--line);border-radius:var(--r);text-decoration:none;color:inherit;box-shadow:var(--shadow);transition:transform .12s,border-color .12s}
.item a:hover{border-color:var(--acc);transform:translateY(-2px)}
.item h3{margin:0 0 4px;font-size:19px}.item p{margin:0;color:var(--mut);font-size:16px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.tag{font-size:13px;padding:2px 10px;border-radius:99px;background:var(--accbg);color:var(--acc)}.tag.lv-confirmed{background:rgba(30,120,60,.12);color:var(--ok)}.tag.lv-report{background:var(--bg2);color:var(--mut)}.tag.kb-warn{background:rgba(180,35,24,.1);color:var(--bad)}.item.gone a{opacity:.72;border-style:dashed}
.pager{display:flex;gap:10px;align-items:center;margin:18px 0;flex-wrap:wrap}
.vars{display:grid;gap:14px;margin:12px 0}.vars label{display:block;font-weight:600}.vars .hint{font-weight:400;color:var(--mut);font-size:15px}
.req{color:var(--bad)}
pre.out{white-space:pre-wrap;word-break:break-word;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:12px;padding:16px;max-height:70vh;overflow:auto;box-shadow:var(--shadow)}
.missing{color:var(--bad);font-weight:600}
.lessons{list-style:none;padding:0;display:grid;gap:10px}.lessons li{padding:12px 16px;border-left:6px solid var(--noise);background:var(--card);border-radius:12px;box-shadow:var(--shadow)}
.lessons li.helped{border-color:var(--ok)}.lessons li.hurt{border-color:var(--bad)}
table{border-collapse:separate;border-spacing:0;width:100%;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:var(--shadow)}
td,th{border-bottom:1px solid var(--line);padding:10px 12px;text-align:left;font-size:16px;vertical-align:top}th{background:var(--bg2)}tr:last-child td{border-bottom:0}tr:nth-child(even) td{background:rgba(180,160,120,.06)}
.status{min-height:1.6em;color:var(--ok);font-weight:600}
.hint{color:var(--mut)}
nav.tabs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 18px;padding:6px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow)}
nav.tabs a{flex:0 1 auto;justify-content:center;padding:10px 14px;border-radius:10px;text-decoration:none;color:var(--fg);min-height:48px;display:inline-flex;align-items:center;font-weight:600}
nav.tabs a:hover{background:var(--accbg)}nav.tabs a.on{background:#9f3618;color:#fff}
label.chk{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);cursor:pointer}label.chk input{width:22px;height:22px;accent-color:var(--acc)}
.tokenbox{margin:14px 0;padding:16px;border-radius:var(--r);border:2px dashed var(--acc);background:var(--accbg)}
nav.tabs a,header .sub a,.wide-target,input[type=date],input[type=file],input[type=number]{min-height:48px}
header .sub a,.wide-target{display:inline-flex;align-items:center}
input[type=date],input[type=file],input[type=number]{font:inherit;max-width:100%;color:var(--fg)}
input[type=date],input[type=number]{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px;color-scheme:light dark}
.bar>*{max-width:100%;min-width:0}
.panel{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px}
.diff{font-family:ui-monospace,monospace;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:42vh;overflow:auto}
.diff ins,.diff del,.diff span{display:block;text-decoration:none;padding:1px 6px}
.diff ins{background:rgba(47,125,74,.15);color:var(--ok)}
.diff del{background:rgba(180,35,24,.15);color:var(--bad)}
.warn{color:var(--fg);background:var(--accbg);border-left:4px solid #ce9221;padding:8px 12px}
.preview code{overflow-wrap:anywhere}
.scroll-table{overflow-x:auto}
dialog.panel{color:var(--fg);width:min(92vw,460px);max-width:94vw}
dialog::backdrop{background:#0008}
@media (max-width:560px){body{font-size:17px}h1{font-size:26px}header,main,footer{padding-left:14px;padding-right:14px}button{flex:1 1 auto}}
`;

export const APP_JS = `'use strict';
(function(){
const app=document.getElementById('app');
${ARCHIVE_JS}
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
const FERR={wrong_password:'密码不对',human_check_failed:'人机验证没通过，等它打勾后再点进入',locked_out:'错误次数太多，已暂时锁定，过一阵再试',rate_limited:'太快了，等一分钟再试',conflict:'别处（另一个页面或智能体）已经保存过更新的版本，请刷新再改',login_required:'请先输入密码',bad_slug:'地址只能用小写字母、数字和短横线（2 到 60 个）',bad_space:'空间名只能用小写字母、数字和短横线',exists:'这个地址已经有文章了',bad_title:'请填写标题',bad_input:'内容不完整，检查一下名字、权限和空间',forbidden:'请求被拒绝，请刷新页面',not_found:'没找到，可能已被处理',reauth_required:'请重新验证密码',too_large:'文件超出 8 MB 上限',body_too_large:'文件超出 8 MB 上限',backup_too_large:'备份超出 8 MB 安全上限',invalid_backup:'无法识别此备份',preview_required:'请先重新预览，再确认',backup_changed_retry:'自预览以来数据已改变，请重新预览',backup_write_limit:'这份备份超出单次恢复上限，未写入。请保留原备份，不要拆分；完成隔离恢复验证前不要上线。',cancelled:'已取消',bad_level:'等级只能是 已确认 / 未验证 / 一次性报告',bad_expires:'过期日期格式应为 YYYY-MM-DD',bad_source:'出处最多 300 字，不能有换行等控制字符',looks_like_secret:'内容像密钥/令牌，已拒收',bad_supersedes:'取代的文档：最多 5 个地址，用逗号分隔，不能写自己',supersedes_not_found:'要取代的文档不存在',bad_superseded_by:'「被取代」只能填另一篇文档的地址',superseded_by_not_found:'「被取代」填的文档不存在'};
const ferr=e=>FERR[e.message]||('出错了：'+e.message);
const LEVEL_ZH={confirmed:'已确认',unverified:'未验证',report:'一次性报告'};
function kbBadges(x){const b=[el('span',{class:'tag lv-'+(LEVEL_ZH[x.level]?x.level:'unverified')},LEVEL_ZH[x.level]||'未验证')];if(x.superseded_by)b.push(el('span',{class:'tag kb-warn'},'已被 '+x.superseded_by+' 取代'));if(x.stale)b.push(el('span',{class:'tag kb-warn'},x.level==='report'?'已过时（报告超 14 天）':'已过期'));if(x.expires&&!x.stale)b.push(el('span',{class:'tag'},'有效至 '+String(x.expires).slice(0,10)));return b;}
function slugList(v){return String(v||'').split(/[,，\\s]+/).map(x=>x.trim()).filter(Boolean);}
const ts=s=>s?s.slice(0,16).replace('T',' ')+' UTC':'从未';
const ACT_ZH={login:'登录',agent_create:'新建凭证',agent_update:'改权限',agent_revoke:'吊销',agent_restore:'恢复',agent_rotate:'换新凭证',agent_delete:'删除凭证',propose:'提议',approve:'采纳',reject:'拒绝',write:'智能体修改',create:'新建文章',save:'保存',rollback:'回滚',logout_all:'所有设备退出',oauth_approve:'OAuth 授权',oauth_token:'OAuth 发令牌',oauth_revoke:'OAuth 断开',oauth_code_replay:'OAuth 授权码重放(已撤销)'};
const SCOPE_ZH={read:'读',propose:'提议（需我审核）',write:'直接写'};
const backHome=()=>el('p',null,el('a',{href:'#/',class:'wide-target'},'← 返回模板库'));
function tabs(cur){const t=[['#/forum','文档'],['#/forum/~agents','智能体凭证'],['#/forum/~review','待审核'],['#/forum/~backup','备份与回收站'],['#/forum/~log','操作记录'],['#/forum/~help','接入说明']];return el('nav',{class:'tabs'},t.map(([h,n])=>el('a',{href:h,class:h===cur?'on':null,'aria-current':h===cur?'page':null},n)));}
function shell(cur,...kids){setView(backHome(),el('h2',null,'知识库后台'),tabs(cur),...kids);}
function button(label,on,klass='ghost'){return el('button',{type:'button',class:klass,onclick:on},label);}
function field(label,node){return el('label',{class:'hint'},label,node);}
function inlinePreview(line){
  const pattern=/([*][*][^*]+[*][*]|[*][^*]+[*]|[\\x60][^\\x60]+[\\x60])/g;
  return line.split(pattern).filter(Boolean).map(s=>s.startsWith('**')&&s.endsWith('**')?el('strong',null,s.slice(2,-2)):
    s.startsWith('*')&&s.endsWith('*')?el('em',null,s.slice(1,-1)):
    s.charCodeAt(0)===96&&s.charCodeAt(s.length-1)===96?el('code',null,s.slice(1,-1)):s);
}
function plainPreview(md){
  const out=el('div',{class:'panel preview'});
  let fence=null,list=null;
  for(const line of md.split('\\n')){
    if(line.startsWith(String.fromCharCode(96,96,96))){if(fence){fence=null;}else{fence=el('code');out.append(el('pre',{class:'out'},fence));}list=null;continue;}
    if(fence){fence.append(document.createTextNode(line+'\\n'));continue;}
    const h=/^(#{1,6}) (.*)$/.exec(line);
    const li=/^([-*]|[0-9]+[.]) (.*)$/.exec(line);
    if(li){const kind=li[1].endsWith('.')?'ol':'ul';if(!list||list.localName!==kind){list=el(kind);out.append(list);}list.append(el('li',null,inlinePreview(li[2])));continue;}
    list=null;
    if(h)out.append(el('h'+Math.max(3,h[1].length),null,inlinePreview(h[2])));
    else if(line.startsWith('> '))out.append(el('blockquote',null,inlinePreview(line.slice(2))));
    else if(line.trim())out.append(el('p',null,inlinePreview(line)));
  }
  return out;
}
function diffView(before,after){
  const a=before.split('\\n'),b=after.split('\\n');
  const out=el('div',{class:'panel diff',role:'region','aria-label':'行差异，减号删除，加号新增',tabindex:'0'});
  let start=0,tail=0;
  while(start<a.length&&start<b.length&&a[start]===b[start])start++;
  if(start===a.length&&start===b.length)return el('p',{role:'status'},'两版正文相同。');
  while(tail<a.length-start&&tail<b.length-start&&a[a.length-1-tail]===b[b.length-1-tail])tail++;
  const put=(op,row)=>out.append(el(op==='-'?'del':op==='+'?'ins':'span',null,op+' '+row));
  const x=a.slice(start,a.length-tail),y=b.slice(start,b.length-tail);
  if(start>3)put(' ','前 '+(start-3)+' 行相同');
  for(const row of a.slice(Math.max(0,start-3),start))put(' ',row);
  if((x.length+1)*(y.length+1)>300000||x.length+y.length>6000){
    const chunk=300;
    let offset=0;
    const explain=el('p',null,'变动段较大，以删除整段和新增整段的形式分批显示，不计算最短差异。');
    const more=button('显示下一批',()=>draw());
    function draw(){
      for(const row of x.slice(offset,offset+chunk))put('-',row);
      for(const row of y.slice(offset,offset+chunk))put('+',row);
      offset+=chunk;
      more.hidden=offset>=Math.max(x.length,y.length);
      if(more.hidden)out.focus();
    }
    draw();return el('div',null,explain,out,more);
  }else{
    const dp=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1));
    for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)dp[i][j]=x[i]===y[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
    let i=0,j=0;
    while(i<x.length||j<y.length){
      if(i<x.length&&j<y.length&&x[i]===y[j]){put(' ',x[i]);i++;j++;}
      else if(j===y.length||(i<x.length&&dp[i+1][j]>=dp[i][j+1]))put('-',x[i++]);
      else put('+',y[j++]);
    }
  }
  for(const row of a.slice(a.length-tail,a.length-tail+Math.min(tail,3)))put(' ',row);
  if(tail>3)put(' ','后 '+(tail-3)+' 行相同');
  return out;
}
function requestReauth(){
  return new Promise((resolve,reject)=>{
    const pw=el('input',{type:'password',autocomplete:'current-password','aria-label':'验证密码',maxlength:'200'});
    const st=el('p',{role:'status',class:'missing'});
    const cancel=button('取消',()=>dialog.close());
    const go=button('验证并继续',async()=>{
      if(!pw.value||go.disabled)return;
      go.disabled=true;
      try{await fapi('/reauth',{password:pw.value});pw.value='';dialog.close('ok');}
      catch(e){st.textContent=ferr(e);pw.focus();pw.select();}
      finally{go.disabled=false;}
    },'');
    const dialog=el('dialog',{class:'panel','aria-labelledby':'reauth-title'},el('h3',{id:'reauth-title'},'验证密码'),pw,st,el('div',{class:'bar'},go,cancel));
    const done=()=>{const ok=dialog.returnValue==='ok';pw.value='';dialog.remove();if(ok)resolve();else reject(new Error('cancelled'));};
    dialog.addEventListener('close',done,{once:true});
    pw.addEventListener('keydown',e=>{if(e.key==='Enter')go.click();});
    app.append(dialog);dialog.showModal();pw.focus();
  });
}
async function sensitive(path,body){
  try{return await fapi(path,body);}
  catch(e){if(e.message!=='reauth_required')throw e;}
  await requestReauth();return fapi(path,body);
}
const listValues=s=>s.split(/[,，]/).map(v=>v.trim()).filter(Boolean);
function needLogin(e,again){if(e.message==='login_required'){forumLogin(again);return true;}return false;}
async function forumLogin(next){
  const pw=el('input',{type:'password',autocomplete:'current-password','aria-label':'密码',maxlength:'200',placeholder:'密码'});
  const st=el('p',{class:'missing',role:'status'});
  const tsBox=el('div',{class:'ts'});let tsTok='',tsId=null;
  const go=el('button',{type:'button',onclick:async()=>{if(!pw.value)return;go.disabled=true;st.textContent='';try{await fapi('/login',{password:pw.value,turnstile:tsTok});pw.value='';next();}catch(e){st.textContent=ferr(e);if(window.turnstile&&tsId!=null){tsTok='';window.turnstile.reset(tsId);}}finally{go.disabled=false;}}},'进入');
  pw.addEventListener('keydown',e=>{if(e.key==='Enter')go.click();});
  setView(backHome(),el('h2',null,'知识库后台'),el('p',null,'论坛维护、共享知识库和智能体凭证都在这里。需要密码。'),el('div',{class:'bar'},pw,go),tsBox,st);
  pw.focus();
  const cfg=await api('/config.json').catch(()=>({}));
  if(cfg.turnstileSiteKey){loadTurnstile().then(()=>{tsId=window.turnstile.render(tsBox,{sitekey:cfg.turnstileSiteKey,callback:t=>{tsTok=t;},'expired-callback':()=>{tsTok='';},language:'zh-cn'});}).catch(()=>{st.textContent='人机验证加载失败，刷新再试';});}
}
async function todayCard(){
  try{
    const t=await fapi('/dashboard');
    return el('section',{class:'panel','aria-label':'今天要处理'},el('h3',null,'今天要处理'),
      el('ul',null,el('li',null,el('a',{href:'#/forum/~review',class:'wide-target'},'待审核 '+(t.pending??0)+' 条')),
        el('li',null,el('a',{href:'#/forum/~agents',class:'wide-target'},'14 天内到期凭证 '+(Array.isArray(t.expiring)?t.expiring.length:t.expiring??0)+' 把')),
        el('li',null,el('a',{href:'#/forum/~backup',class:'wide-target'},'最近快照：'+(t.latestBackup||'暂无'))),
        el('li',{class:t.unusualLogin?'missing':null},'最近异常登录：'+(t.unusualLogin?ts(t.unusualLogin.at||t.unusualLogin.t||'' )+(t.unusualLogin.country?' · '+t.unusualLogin.country:''):'暂无'))));
  }catch(e){return el('p',{role:'status'},'今天要处理：'+ferr(e));}
}
async function forumList(){
  let d;try{d=await fapi('/docs');}catch(e){if(needLogin(e,forumList))return;shell('#/forum',el('p',{class:'missing'},ferr(e)));return;}
  const groups=Object.create(null);
  const q=el('input',{type:'search',placeholder:'搜索标题、标签、正文','aria-label':'搜索文档',maxlength:'100'});
  const spFilter=el('select',{'aria-label':'筛选空间'},el('option',{value:''},'全部空间'));
  for(const sp of [...new Set(d.items.map(x=>x.space))].sort())spFilter.append(el('option',{value:sp},sp));
  const rows=el('div',{role:'region','aria-label':'文档列表'});
  function render(items){
    for(const k of Object.keys(groups))delete groups[k];
    for(const x of items)(groups[x.space]=groups[x.space]||[]).push(x);
    rows.replaceChildren(...groupParts());
  }
  async function searchDocs(){
    try{
      const params=new URLSearchParams({q:q.value.trim(),space:spFilter.value});
      const x=q.value.trim()?await fapi('/docs?'+params):d;
      render(x.items.filter(v=>!spFilter.value||v.space===spFilter.value));
    }catch(e){rows.replaceChildren(el('p',{class:'missing',role:'status'},ferr(e)));}
  }
  q.addEventListener('keydown',e=>{if(e.key==='Enter')searchDocs();});
  spFilter.addEventListener('change',searchDocs);
  const go=button('搜索',searchDocs);
  function groupParts(){
  const parts=[];
  for(const sp of Object.keys(groups).sort()){const ul=el('ul',{class:'list'});for(const x of groups[sp])ul.append(el('li',{class:'item'+(x.superseded_by||x.stale?' gone':'')},el('a',{href:'#/forum/'+encodeURIComponent(x.slug)},el('h3',null,x.title),el('p',null,'v'+x.version+' · '+ts(x.updated)+' · '+x.size+' 字 · 最后由 '+x.author),x.source?el('p',null,'出处：'+(x.source.length>80?x.source.slice(0,79)+'…':x.source)):null,el('div',{class:'tags'},kbBadges(x),(x.tags||[]).map(t=>el('span',{class:'tag'},t))))));parts.push(el('h3',null,(sp==='forum'?'论坛维护':sp)+'（'+groups[sp].length+'）'),ul);}
  return parts.length?parts:[el('p',{role:'status'},'没有符合条件的文章。')];}
  render(d.items);
  const t=el('input',{type:'text',placeholder:'新文章标题',maxlength:'120','aria-label':'新文章标题'});
  const s=el('input',{type:'text',placeholder:'地址，如 v2ex-agent',maxlength:'60','aria-label':'文章地址'});
  const sp=el('input',{type:'text',placeholder:'空间，如 forum 或 kb',maxlength:'30','aria-label':'空间',value:'kb'});
  const st=el('p',{class:'missing',role:'status'});
  const mk=el('button',{type:'button',class:'ghost',onclick:async()=>{const slug=s.value.trim();try{await fapi('/create',{slug,title:t.value.trim(),space:sp.value.trim(),body:''});location.hash='#/forum/'+encodeURIComponent(slug);}catch(e){st.textContent=ferr(e);}}},'新建');
  const out=button('退出登录',async()=>{try{await fapi('/logout',{});forumLogin(forumList);}catch(e){st.textContent=ferr(e);}});
  const outAll=button('所有设备退出',async()=>{if(!confirm('让所有已登录的设备都退出？'))return;try{await fapi('/logout-all',{});forumLogin(forumList);}catch(e){st.textContent=ferr(e);}},'danger');
  shell('#/forum',await todayCard(),el('div',{class:'bar'},q,spFilter,go),rows,el('h3',null,'新建文章'),el('div',{class:'bar'},t,s,sp,mk),st,el('div',{class:'bar'},out,outAll));
}
function scopeBoxes(sel){const box=el('div',{class:'bar'});const cb={};for(const k of ['read','propose','write']){const c=el('input',{type:'checkbox',id:'sc_'+k+Math.random().toString(36).slice(2,6)});c.checked=(sel||['read']).includes(k);cb[k]=c;box.append(el('label',{class:'chk'},c,' '+SCOPE_ZH[k]));}return {box,get:()=>Object.keys(cb).filter(k=>cb[k].checked)};}
async function forumBackup(){
  let snapshots,trash;
  try{[snapshots,trash]=await Promise.all([fapi('/backup/snapshots'),fapi('/trash')]);}
  catch(e){if(needLogin(e,forumBackup))return;shell('#/forum/~backup',el('p',{class:'missing',role:'status'},ferr(e)));return;}
  const status=el('p',{role:'status',class:'status'});
  const output=el('div');
  const input=el('input',{type:'file',accept:'.json,application/json','aria-label':'选择备份 JSON'});
  const mode=el('select',{'aria-label':'导入方式'},el('option',{value:'missing'},'只补缺，不覆盖（推荐）'),el('option',{value:'restore'},'恢复正文为新版本'));
  let seq=0;
  function invalidate(){seq++;output.replaceChildren();}
  mode.addEventListener('change',invalidate);
  input.addEventListener('change',()=>{invalidate();status.textContent=input.files.length?'已选文件，请预览差异。':'';});
  async function preview(date){
    invalidate();const id=seq;
    status.textContent='正在检查备份…';
    try{
      let request={mode:mode.value};
      if(date){request.date=date;}
      else{
        const f=input.files[0];if(!f)throw new Error('请先选择 JSON 文件');
        if(f.size>=8*1024*1024)throw new Error('too_large');
        try{request.backup=JSON.parse(await f.text());}catch{throw new Error('invalid_backup');}
      }
      const x=await fapi('/backup/preview',request);if(seq!==id)return;
      const fmt=n=>Array.isArray(n)?n.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('、')||'无':String(n??0);
      const submit=button('确认'+(request.mode==='restore'?'恢复':'导入'),async()=>{
        if(seq!==id)return;
        if(!confirm('执行这次'+(request.mode==='restore'?'恢复':'导入')+'？请确认已核对差异。'))return;
        submit.disabled=true;status.textContent='处理中…';
        try{
          const fetched=await sensitive('/backup/import',{...request,fingerprint:x.fingerprint});
          invalidate();status.textContent='已完成。新增 '+fmt(fetched.add)+'，更新 '+fmt(fetched.update)+'，跳过 '+fmt(fetched.skip)+'。请回文档列表核对。';
        }catch(e){status.textContent=ferr(e);submit.disabled=false;}
      },request.mode==='restore'?'danger':'');
      output.replaceChildren(el('section',{class:'panel','aria-label':'导入预览'},
        el('h3',null,'预览差异（尚未写入）'),
        el('p',null,date?'来源：快照 '+date:'来源：'+input.files[0].name),
        el('ul',null,el('li',null,'新增 '+fmt(x.add)),el('li',null,'更新 '+fmt(x.update)),el('li',null,'跳过 '+fmt(x.skip)),el('li',null,'冲突 '+fmt(x.conflicts)),el('li',null,'计划写入 '+fmt(x.writes))),
        el('div',{class:'bar'},submit)));
      status.textContent='请核对差异，再确认。';
    }catch(e){if(seq===id)status.textContent=ferr(e);}
  }
  const dl=(url,label)=>el('a',{class:'btn wide-target',href:'/api/forum'+url,download:''},label);
  const snapshotRows=el('ul',{class:'lessons'},snapshots.items.map(x=>el('li',null,el('strong',null,x.date),x.bytes?' · '+Math.ceil(x.bytes/1024)+' KB':null,
    el('div',{class:'bar'},dl('/backup/snapshot?date='+encodeURIComponent(x.date),'下载'),button('用此快照预览',()=>{preview(x.date);output.scrollIntoView({block:'nearest'});})))));
  const trashRows=el('ul',{class:'lessons'},trash.items.map(x=>el('li',null,el('strong',null,x.title),' · 删除于 '+ts(x.deletedAt),
    el('div',{class:'bar'},button('还原文档',async()=>{
      if(!confirm('还原「'+x.title+'」为新版本？'))return;
      try{await fapi('/trash/restore',{slug:x.slug,baseVersion:x.version});location.hash='#/forum/'+encodeURIComponent(x.slug);}
      catch(e){status.textContent=ferr(e);}
    })))));
  shell('#/forum/~backup',
    archiveUi({el,button,field,fapi,sensitive,ferr}),
    el('section',{class:'panel'},el('h3',null,'导出知识库'),el('p',null,'备份含文档和历史等私密内容，请只保存到受保护的位置。'),dl('/backup/export','下载 JSON 备份')),
    el('h3',null,'导入或恢复'),mode,el('div',{class:'bar'},input,button('预览文件差异',()=>{preview();})),status,output,
    el('h3',null,'每日快照'),snapshots.items.length?snapshotRows:el('p',null,'暂无快照。'),
    el('h3',null,'回收站（30 天内可还原）'),trash.items.length?trashRows:el('p',null,'回收站为空。'));
}
async function forumAgents(){
  let d;try{d=await fapi('/agents');}catch(e){if(needLogin(e,forumAgents))return;shell('#/forum/~agents',el('p',{class:'missing'},ferr(e)));return;}
  const st=el('p',{class:'status',role:'status'});
  const tokenBox=el('div',{class:'tokenbox',hidden:''});
  function showToken(name,tok){const pre=el('pre',{class:'out'},tok);const cp=el('button',{type:'button',onclick:async()=>{try{await navigator.clipboard.writeText(tok);cp.textContent='已复制';}catch{cp.textContent='请手动选择复制';}}},'复制凭证');tokenBox.replaceChildren(el('h3',null,name+' 的凭证（只显示这一次）'),el('p',{class:'missing'},'关掉页面就再也看不到了。复制后交给这个智能体，别发在群里。'),pre,cp);tokenBox.hidden=false;tokenBox.scrollIntoView();}
  const name=el('input',{type:'text',placeholder:'智能体名字，如 codex-wangyue',maxlength:'40','aria-label':'智能体名字'});
  const sc=scopeBoxes(['read','propose']);
  const spaces=el('input',{type:'text',value:'kb',maxlength:'200','aria-label':'允许的空间','placeholder':'* 表示全部，或 kb,forum'});
  const wspaces=el('input',{type:'text',value:'',maxlength:'200','aria-label':'可写的空间','placeholder':'留空=同上；如 ag-codex 只写自己空间'});
  const expiry=el('input',{type:'date','aria-label':'到期日期 UTC，默认 180 天'});
  const ranges=el('input',{type:'text','aria-label':'允许的 CIDR IP 段，逗号分隔',maxlength:'240',placeholder:'留空则不限制 IP'});
  const mk=el('button',{type:'button',onclick:async()=>{mk.disabled=true;try{
    const r=await sensitive('/agents/create',{name:name.value.trim(),scopes:sc.get(),spaces:listValues(spaces.value),...(listValues(wspaces.value).length?{writeSpaces:listValues(wspaces.value)}:{}),...(expiry.value?{expiresAt:expiry.value}:{}),ipRanges:listValues(ranges.value)});
    name.value='';showToken(r.name,r.token);st.textContent='已生成，请复制一次性凭证。';await renderList();
  }catch(e){st.textContent=ferr(e);}finally{mk.disabled=false;}}},'生成凭证');
  const ul=el('ul',{class:'lessons'});
  async function renderList(){let x;try{x=await fapi('/agents');}catch(e){st.textContent=ferr(e);return;}ul.replaceChildren();
    for(const a of x.items){const s2=scopeBoxes(a.scopes);const sp2=el('input',{type:'text',value:a.spaces.join(','),maxlength:'200','aria-label':a.name+' 的空间'});
      const ws2=el('input',{type:'text',value:(a.writeSpaces||a.spaces).join(','),maxlength:'200','aria-label':a.name+' 可写的空间'});
      const ex2=el('input',{type:'date','aria-label':a.name+' 到期日期 UTC',value:a.expiresAt?.slice(0,10)||''});
      const ip2=el('input',{type:'text','aria-label':a.name+' CIDR IP 段',maxlength:'240',value:(a.ipRanges||[]).join(', ')});
      const save=button('保存权限',async()=>{save.disabled=true;try{
        const data={id:a.id,scopes:s2.get(),spaces:listValues(sp2.value),writeSpaces:listValues(ws2.value),ipRanges:listValues(ip2.value)};
        if(ex2.value)data.expiresAt=ex2.value;
        await sensitive('/agents/update',data);await renderList();st.textContent='已更新 '+a.name;
      }catch(e){st.textContent=ferr(e);}finally{save.disabled=false;}});
      const rev=el('button',{type:'button',class:'danger',onclick:async()=>{if(!a.revoked&&!confirm('吊销 '+a.name+'？它会立刻失去访问。'))return;try{await (a.revoked?sensitive:fapi)(a.revoked?'/agents/restore':'/agents/revoke',{id:a.id});renderList();}catch(e){st.textContent=ferr(e);}}},a.revoked?'恢复':'吊销');
      const rot=el('button',{type:'button',class:'ghost',onclick:async()=>{if(!confirm('给 '+a.name+' 换一把新凭证？旧的立刻失效。'))return;try{const r=await sensitive('/agents/rotate',{id:a.id});showToken(r.name,r.token);renderList();}catch(e){st.textContent=ferr(e);}}},'换新凭证');
      const del=el('button',{type:'button',class:'danger',onclick:async()=>{if(!confirm('删除 '+a.name+'？'))return;try{await sensitive('/agents/delete',{id:a.id});renderList();}catch(e){st.textContent=ferr(e);}}},'删除');
      ul.append(el('li',{class:a.revoked?'hurt':'helped'},el('strong',null,a.name+(a.revoked?'（已吊销）':'')),' · 最近使用 '+ts(a.lastUsed)+' · 创建 '+ts(a.created),a.expiring?el('p',{class:'warn'},'14 天内到期'):null,
       el('p',null,'到期 '+(a.expiresAt?ts(a.expiresAt):'未设置')+' · 最近 7 天读 '+(a.usage?.reads??0)+' 次 / 写 '+(a.usage?.writes??0)+' 次（近似）'),
       s2.box,field('可读的空间（* 表示全部）',sp2),field('可写的空间（留空=同可读）',ws2),field('到期日期（UTC）',ex2),field('允许的 CIDR IP 段',ip2),el('div',{class:'bar'},save,rot,rev,del)));}
    if(!x.items.length)ul.append(el('li',null,'还没有智能体。'));}
  shell('#/forum/~agents',el('p',null,'每个智能体一把独立凭证：只给需要的权限和空间，用不着了就吊销。凭证只保存哈希，丢了就换新的。'),el('h3',null,'新建智能体'),name,sc.box,el('label',{class:'hint'},'可读的空间'),spaces,el('label',{class:'hint'},'可写的空间（写/改只限这些；留空=同可读）'),wspaces,el('div',{class:'bar'},field('到期（默认 180 天）',expiry),field('限制 IP（可选）',ranges)),el('div',{class:'bar'},mk),st,tokenBox,el('h3',null,'已有智能体'),ul);
  await renderList();
}
async function forumReview(msg){
  let d;try{d=await fapi('/proposals');}catch(e){if(needLogin(e,()=>forumReview()))return;shell('#/forum/~review',el('p',{class:'missing'},ferr(e)));return;}
  const st=el('p',{class:'status',role:'status'},msg||'');const ul=el('ul',{class:'lessons'});
  for(const p of d.items){
    const editor=el('textarea',{class:'ed',hidden:'',maxlength:'200000','aria-label':'编辑拟采纳内容：'+p.title});editor.value=p.body;
    const current=el('div',{hidden:''});
    const template=p.kind==='lesson'||p.kind==='result';
    let source=null;
    async function diffNow(){
      try{
        if(template){current.replaceChildren(el('p',null,'此提议加入模板私有审核队列，以下 JSON 可在采纳前修订。'));return;}
        if(source===null){
          try{source=(await fapi('/doc?slug='+encodeURIComponent(p.slug))).body;}
          catch(e){if(e.message!=='not_found')throw e;source='';}
        }
        current.replaceChildren(diffView(source,editor.value));
      }catch(e){current.replaceChildren(el('p',{role:'status',class:'missing'},ferr(e)));}
    }
    const view=button('查看差异／编辑',async()=>{
      editor.hidden=!editor.hidden;current.hidden=editor.hidden;
      if(!editor.hidden){await diffNow();editor.focus();}
    });
    const recalc=button('更新差异',diffNow);recalc.hidden=true;
    view.addEventListener('click',()=>{recalc.hidden=editor.hidden||template;});
    const ap=button('采纳',async()=>{
      if(editor.hidden&&editor.value===p.body){await view.click();st.textContent='请核对拟采纳的内容后再点采纳。';return;}
      ap.disabled=true;st.textContent='处理中…';
      try{
        const m=await fapi('/proposals/approve',{key:p.key,body:editor.value});
        forumReview(m.queued?'已采纳，模板建议已加入私有队列。':'已采纳，'+m.slug+' 现在是 v'+m.version);
      }catch(e){st.textContent=ferr(e);}finally{ap.disabled=false;}
    },'');
    const rj=button('拒绝',async()=>{if(!confirm('拒绝这条提议？'))return;try{await fapi('/proposals/reject',{key:p.key});forumReview('已拒绝');}catch(e){st.textContent=ferr(e);}},'danger');
    ul.append(el('li',null,el('strong',null,p.agentName+' → '+p.title),' · '+p.slug+' · 空间 '+p.space+' · '+(p.baseVersion?'改 v'+p.baseVersion:'新增')+' · '+ts(p.created),p.reason?el('div',{class:'hint'},'理由：'+p.reason):null,el('div',{class:'bar'},view,ap,rj),current,editor,recalc));
  }
  shell('#/forum/~review',el('p',null,'智能体提的新增和修改，采纳后才会进知识库。'),st,d.items.length?ul:el('p',null,'没有待审核的。'));
}
async function forumLog(){
  let d;try{d=await fapi('/audit');}catch(e){if(needLogin(e,forumLog))return;shell('#/forum/~log',el('p',{class:'missing'},ferr(e)));return;}
  const tb=el('table',null,el('tr',null,el('th',null,'时间'),el('th',null,'谁'),el('th',null,'做了什么'),el('th',null,'详情')));
  for(const x of d.items)tb.append(el('tr',null,el('td',null,ts(x.t)),el('td',null,x.actor),el('td',null,ACT_ZH[x.action]||x.action),el('td',null,x.detail)));
  shell('#/forum/~log',el('p',null,'最近 100 条：登录、凭证变动、智能体写入和审核。'),d.items.length?el('div',{class:'scroll-table',role:'region','aria-label':'操作记录明细',tabindex:'0'},tb):el('p',null,'还没有记录。'));
}
function cb(t){const b=el('button',{type:'button',class:'ghost',onclick:async()=>{try{await navigator.clipboard.writeText(t);b.textContent='已复制';}catch{b.textContent='请手动选择复制';}setTimeout(()=>b.textContent='复制',2000);}},'复制');return el('div',null,el('pre',{class:'out cmd'},t),el('div',{class:'bar'},b));}
function forumHelp(){
  const mcp=location.origin+'/kb/mcp';
  const cfg='[mcp_servers.kata-kb]\\nurl = "'+mcp+'"\\nbearer_token_env_var = "KATA_KB_TOKEN"';
  const claude='claude mcp add --transport http kata-kb '+mcp+' --header "Authorization: Bearer $KATA_KB_TOKEN"';
  const curl='curl -G -H "Authorization: Bearer $KATA_KB_TOKEN" --data-urlencode "q=关键词" "'+location.origin+'/api/kb/search"';
  shell('#/forum/~help',el('p',null,'智能体用自己的凭证接入，只能看到你给它的空间，写入都记作者、留版本。凭证放环境变量 KATA_KB_TOKEN，不要写进代码或提示词。'),
    el('h3',null,'MCP 地址'),cb(mcp),el('h3',null,'Codex（~/.codex/config.toml）'),cb(cfg),el('h3',null,'Claude Code'),cb(claude),el('p',{class:'hint'},'该命令可能将展开后的凭证保存在客户端本地配置中。优先使用客户端的凭证存储；如只能保存到文件，权限设为 600，不要提交进仓库。'),el('h3',null,'通用 MCP 客户端（Streamable HTTP）'),
    cb('URL: '+mcp+'\\nAuthorization: Bearer <从环境变量 KATA_KB_TOKEN 读取>'),
    el('p',null,'优先用客户端的环境变量或凭证存储。如果客户端只能读本地文件，请限制文件权限：chmod 600。'),
    el('h3',null,'脚本 / curl'),cb(curl),
    el('h3',null,'工具'),el('ul',null,el('li',null,'kb_search / kb_list / kb_get：读文档；kb_history：查历史元数据'),el('li',null,'资源：resources/list 列文档、resources/read 读取 kb://文档地址'),el('li',null,'kb_propose：提议，等你审核'),el('li',null,'kb_write：直接写（带 baseVersion，防覆盖）')));
}
async function forumDoc(slug){
  let d;try{d=await fapi('/doc?slug='+encodeURIComponent(slug));}catch(e){if(needLogin(e,()=>forumDoc(slug)))return;setView(el('p',null,el('a',{href:'#/forum',class:'wide-target'},'← 返回知识库后台')),el('p',{class:'missing'},ferr(e)));return;}
  let base=d.version,dirty=false;
  const title=el('input',{type:'text',maxlength:'120','aria-label':'标题',class:'wide'});title.value=d.title;
  const space=el('input',{type:'text',maxlength:'30','aria-label':'空间'});space.value=d.space||'forum';
  const ta=el('textarea',{class:'ed','aria-label':'正文',maxlength:'200000',spellcheck:'false'});ta.value=d.body;
  const tags=el('input',{type:'text','aria-label':'标签，用逗号分隔',maxlength:'200',value:(d.tags||[]).join(', ')});
  const level=el('select',{'aria-label':'证据等级'},...['unverified','confirmed','report'].map(k=>el('option',{value:k},LEVEL_ZH[k])));level.value=LEVEL_ZH[d.level]?d.level:'unverified';
  const source=el('input',{type:'text',class:'wide',maxlength:'300','aria-label':'出处（任务名/提交号/URL）',placeholder:'任务名 / 提交号 / URL'});source.value=d.source||'';
  const expires=el('input',{type:'date','aria-label':'过期日期（可空）'});expires.value=/^\\d{4}-\\d{2}-\\d{2}/.test(d.expires||'')?String(d.expires).slice(0,10):'';
  const supersedes=el('input',{type:'text',maxlength:'320','aria-label':'取代的文档地址，逗号分隔',placeholder:'旧文档地址，逗号分隔（最多 5 个）'});supersedes.value=(d.supersedes||[]).join(', ');
  const supBy=el('input',{type:'text',maxlength:'60','aria-label':'被哪篇取代（清空=恢复）',placeholder:'空 = 未被取代'});supBy.value=d.superseded_by||'';
  const badges=el('div',{class:'tags'});const showBadges=m=>badges.replaceChildren(...kbBadges(m));showBadges(d);
  let orig={sup:(d.supersedes||[]).join(','),by:d.superseded_by||'',exp:expires.value,src:d.source||'',lv:level.value};
  const ver=el('p',{class:'hint'});const showVer=m=>{ver.textContent='当前 v'+m.version+' · 更新 '+ts(m.updated)+(m.author?' · 最后由 '+m.author:'');};showVer(d);
  const st=el('p',{class:'status',role:'status'});
  const mark=()=>{dirty=true;st.textContent='有未保存的修改';};for(const n of [ta,title,space,tags,source,expires,supersedes,supBy])n.addEventListener('input',mark);level.addEventListener('change',mark);
  const hist=el('ul',{class:'lessons'});
  const options=el('datalist',{id:'history-choices'});
  const left=el('input',{type:'number',min:'1',step:'1',list:options.id,'aria-label':'左侧版本'});
  const right=el('input',{type:'number',min:'1',step:'1',list:options.id,'aria-label':'右侧版本'});
  const compare=el('div');
  const preview=el('section',{hidden:'','aria-label':'Markdown 预览'});
  const toggle=button('预览',()=>{
    ta.hidden=!ta.hidden;preview.hidden=!ta.hidden;
    if(ta.hidden){preview.replaceChildren(plainPreview(ta.value));toggle.textContent='继续编辑';}
    else {toggle.textContent='预览';ta.focus();}
  });
  const diff=button('对比',async()=>{
    const get=async v=>{
      try{return await fapi('/version?slug='+encodeURIComponent(slug)+'&v='+encodeURIComponent(v));}
      catch(e){
        if(e.message!=='not_found'||Number(v)!==Number(base))throw e;
        const now=await fapi('/doc?slug='+encodeURIComponent(slug));if(Number(now.version)!==Number(v))throw new Error('conflict');return now;
      }
    };
    if(![left.value,right.value].every(v=>Number.isSafeInteger(Number(v))&&Number(v)>0)){compare.replaceChildren(el('p',{role:'status',class:'missing'},'请各填一个正整数版本号。'));return;}
    try{const [a,b]=await Promise.all([get(left.value),get(right.value)]);
      compare.replaceChildren(el('h3',null,'v'+left.value+' → v'+right.value),diffView(a.body,b.body));}
    catch(e){compare.replaceChildren(el('p',{role:'status',class:'missing'},ferr(e)));}
  });
  const prevT=el('h3',{hidden:''});const pre=el('pre',{class:'out',hidden:''});
  async function loadHist(){
    hist.replaceChildren();
    try{const h=await fapi('/history?slug='+encodeURIComponent(slug));
      const versions=[...new Set([base,...h.items.map(x=>x.version)])].sort((a,b)=>b-a);
      options.replaceChildren(...versions.map(v=>el('option',{value:v},'v'+v)));
      if(!left.value)left.value=versions[Math.min(1,versions.length-1)];
      if(!right.value)right.value=versions[0];
      for(const x of h.items){
        const view=el('button',{type:'button',class:'ghost',onclick:async()=>{try{const o=await fapi('/version?slug='+encodeURIComponent(slug)+'&v='+x.version);prevT.textContent='v'+x.version+' 的内容（只读）';pre.textContent=o.body;prevT.hidden=false;pre.hidden=false;prevT.scrollIntoView();}catch(e){st.textContent=ferr(e);}}},'查看');
        const rb=el('button',{type:'button',class:'ghost',onclick:async()=>{if(dirty&&!confirm('有未保存的修改，回滚会丢掉它们，继续吗？'))return;if(!confirm('回滚到 v'+x.version+'？回滚也会存成新版本，可以再撤回。'))return;try{await fapi('/rollback',{slug,version:x.version,baseVersion:base});forumDoc(slug);}catch(e){st.textContent=ferr(e);}}},'回滚到这版');
        hist.append(el('li',null,el('strong',null,'v'+x.version),' '+ts(x.updated)+' · '+x.size+' 字'+(x.author?' · '+x.author:'')+(x.note?' · '+x.note:''),el('div',{class:'bar'},view,rb)));}
      if(!h.items.length)hist.append(el('li',null,'还没有旧版本。'));
    }catch(e){hist.append(el('li',null,ferr(e)));}
  }
  async function doSave(){
    const sup=slugList(supersedes.value),src=source.value.trim(),by=supBy.value.trim();
    if(src.length>300){st.textContent=FERR.bad_source;return;}
    if(sup.length>5||sup.includes(slug)){st.textContent=FERR.bad_supersedes;return;}
    if(by===slug){st.textContent=FERR.bad_superseded_by;return;}
    const body={slug,title:title.value,space:space.value.trim(),tags:tags.value.split(/[,，]/).map(x=>x.trim()).filter(Boolean),body:ta.value,baseVersion:base};
    if(level.value!==orig.lv)body.level=level.value;
    if(src!==orig.src)body.source=src;
    if(expires.value!==orig.exp)body.expires=expires.value;
    if(sup.join(',')!==orig.sup)body.supersedes=sup;
    if(by!==orig.by)body.superseded_by=by;
    save.disabled=true;st.textContent='保存中…';
    try{const m=await fapi('/save',body);base=m.version;dirty=false;showVer(m);showBadges(m);
      orig={sup:(m.supersedes||[]).join(','),by:m.superseded_by||'',exp:expires.value,src:m.source||'',lv:m.level||'unverified'};
      st.textContent='已保存为 v'+m.version+(m.warning?'（部分旧文档没能标记为被取代，请打开它们检查）':'');loadHist();}
    catch(e){st.textContent=ferr(e);}finally{save.disabled=false;}}
  const save=el('button',{type:'button',onclick:doSave},'保存');
  const copy=el('button',{type:'button',class:'ghost',onclick:async()=>{try{await navigator.clipboard.writeText(ta.value);st.textContent='已复制';}catch{st.textContent='复制失败，请手动选择文本';}}},'一键复制');
  ta.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();doSave();}});
  setView(el('p',null,el('a',{href:'#/forum',class:'wide-target'},'← 返回知识库后台')),el('label',{class:'hint'},'标题'),title,el('label',{class:'hint'},'空间'),space,field('标签',tags),badges,el('div',{class:'bar'},field('证据等级 ',level),field('过期日期 ',expires)),el('label',{class:'hint'},'出处（最多 300 字）'),source,el('div',{class:'bar'},field('取代的旧文档 ',supersedes),field('被哪篇取代 ',supBy)),el('p',{class:'hint'},'填「取代的旧文档」后保存，旧文档会被标为已取代、不再出现在智能体的搜索和开场包里（历史保留）；要恢复某篇，打开它把「被哪篇取代」清空再保存。'),ver,el('div',{class:'bar'},save,toggle,copy,button('移入回收站',async()=>{
    if(!confirm('移入回收站？30 天内可以恢复。'))return;
    try{await fapi('/trash/delete',{slug,baseVersion:base});location.hash='#/forum/~backup';}
    catch(e){st.textContent=ferr(e);}
  },'danger')),st,ta,preview,el('h3',null,'历史版本'),el('p',{class:'hint'},'可输入任意版本号，不限于此页列出的记录。'),options,el('div',{class:'bar'},field('从 ',left),field('到 ',right),diff),compare,hist,prevT,pre);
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
function route(){const h=location.hash||'#/';if(h==='#/forum'){forumList();}else if(h==='#/forum/~agents'){forumAgents();}else if(h==='#/forum/~review'){forumReview();}else if(h==='#/forum/~backup'){forumBackup();}else if(h==='#/forum/~log'){forumLog();}else if(h==='#/forum/~help'){forumHelp();}else if(h.startsWith('#/forum/')){forumDoc(decodeURIComponent(h.slice(8)));}else if(h.startsWith('#/p/')){detail(h.slice(4).split('/').map(decodeURIComponent).join('/'));}else list();}
window.addEventListener('hashchange',route);route();
})();
`;
