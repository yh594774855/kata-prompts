// SPDX-License-Identifier: AGPL-3.0-or-later
// Operator-only; no dependency or remote operation is used in tests.
import {open,lstat,realpath,link,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {validatedManifest} from '../worker/src/archive-restore.mjs';
const base='https://prompts.5aos.com/api/kb/archive/';
const hash=x=>createHash('sha256').update(x).digest('hex');
async function bounded(res,max){
  if(!res.ok||!res.body)throw new Error('archive_download_unavailable');
  const parts=[];let size=0;
  for await(const part of res.body){
    size+=part.length;if(size>max)throw new Error('archive_download_size');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
export async function downloadArchive(env,transport=fetch){
  const date=env.KATA_ARCHIVE_DATE;
  if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||
     !env.KATA_PRIVATE_BACKUP_DIR||!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)throw new Error('archive_download_options');
  const dir=resolve(env.KATA_PRIVATE_BACKUP_DIR), st=await lstat(dir);
  if(!st.isDirectory()||await realpath(dir)!==dir||st.mode&0o077||st.uid!==process.getuid())throw new Error('archive_download_private_directory');
  async function get(q){
    for(let retries=0;;retries++){
      const r=await transport(base+q,{headers:{Authorization:'Bearer '+env.ADMIN_TOKEN},redirect:'error',signal:AbortSignal.timeout(45000)});
      if(r.status!==429||retries>=3)return r;
      await r.body?.cancel().catch(()=>{});
      const seconds=Math.max(2,Math.min(90,Number(r.headers.get('Retry-After'))||60));
      await new Promise(resolve=>setTimeout(resolve,seconds*1000));
    }
  }
  const manifestRaw=await bounded(await get('manifest?date='+date),2*1024*1024);
  const fingerprint=hash(manifestRaw);
  if(env.KATA_ARCHIVE_EXPECTED_MANIFEST_SHA256&&fingerprint!==env.KATA_ARCHIVE_EXPECTED_MANIFEST_SHA256)
    throw new Error('archive_download_manifest_mismatch');
  const manifest=validatedManifest(JSON.parse(manifestRaw));
  if(manifest.date!==date)throw new Error('archive_download_manifest_date');
  const out='kata-backup-'+date+'-'+randomUUID()+'.katabak';
  const part=join(dir,out+'.partial'), dest=join(dir,out);
  const handle=await open(part,'wx',0o600);
  try{
    await handle.writeFile(Buffer.concat([manifestRaw,Buffer.from('\n')]));
    for(const chunk of manifest.chunks){
      const raw=await bounded(await get('chunk?date='+date+'&index='+chunk.index),chunk.bytes);
      if(raw.length!==chunk.bytes||hash(raw)!==chunk.sha256)throw new Error('archive_download_hash_mismatch');
      await handle.writeFile(Buffer.concat([raw,Buffer.from('\n')]));
    }
    await handle.sync();
    await handle.close();
    await link(part,dest);
    return {file:out,fingerprint,chunks:manifest.chunks.length,records:manifest.records};
  }finally{
    await handle.close().catch(()=>{});
    await unlink(part).catch(()=>{});
  }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  downloadArchive(process.env).then(x=>console.log(JSON.stringify(x))).catch(()=>{console.error('Archive download failed; no complete file saved.');process.exitCode=1;});
