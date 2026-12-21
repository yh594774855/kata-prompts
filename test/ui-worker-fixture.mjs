// Local browser fixture only: real Worker, synthetic records and ephemeral in-memory KV.
import http from 'node:http';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import worker from '../worker/src/index.mjs';
const kv = () => {
  const m = new Map();
  return {
    get: async k => m.get(k) ?? null,
    put: async (k, v) => m.set(k, v),
    delete: async k => m.delete(k),
    list: async ({prefix = ''}={}) => ({keys: [...m.keys()].filter(x=>x.startsWith(prefix)).sort().map(name=>({name})), list_complete: true}),
  };
};
const pw = 'local-fixture-only';
const salt = randomBytes(16);
const env = {
  FORUM: kv(), INBOX: kv(), FORUM_SESSION_KEY: randomBytes(32).toString('hex'),
  FORUM_PW: 'pbkdf2$10000$'+salt.toString('base64')+'$'+pbkdf2Sync(pw,salt,10000,32,'sha256').toString('base64'),
};
if(process.env.KATA_ARCHIVE_FIXTURE==='isolated'){
  env.ARCHIVE_RESTORE_ISOLATED='yes';
  env.ARCHIVE_RESTORE_DAILY_ALLOWANCE='150';
}
const server=http.createServer(async (req,res)=>{
  try{
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers)) if(value!=null)headers.set(key,String(value));
    headers.set('CF-IPCountry','ZZ');
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const options={method:req.method,headers};
    if(!['GET','HEAD'].includes(req.method))options.body=Buffer.concat(chunks);
    const request=new Request('http://127.0.0.1:'+server.address().port+req.url,options);
    const out=await worker.fetch(request,env,{waitUntil: fn=>Promise.resolve(fn).catch(()=>{})});
    for(const [key,value] of out.headers) if(key!=='set-cookie')res.setHeader(key,value);
    const cookies=out.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
    res.statusCode=out.status;res.end(Buffer.from(await out.arrayBuffer()));
  }catch{res.statusCode=500;res.end('local fixture failure');}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
