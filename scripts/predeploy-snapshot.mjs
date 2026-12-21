// SPDX-License-Identifier: AGPL-3.0-or-later
// Release operator only. Tests inject an in-process fixture; no contact with production in CI.
import {open,lstat,realpath} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {downloadArchive} from './archive-download.mjs';
const ENDPOINT = 'https://prompts.5aos.com/api/kb/backup';
export async function snapshotBeforeDeploy(env,transport=fetch) {
  if(env.KATA_ARCHIVE_DATE||env.KATA_ARCHIVE_EXPECTED_MANIFEST_SHA256){
    if(!/^[a-f0-9]{64}$/.test(env.KATA_ARCHIVE_EXPECTED_MANIFEST_SHA256||''))throw Error('Recovery-tested archive fingerprint required.');
    if(env.KATA_ARCHIVE_DATE!==new Date().toISOString().slice(0,10))throw Error('Recovery-tested archive must be dated today in UTC.');
    return (await downloadArchive(env,transport)).file;
  }
  if(!env.KATA_PRIVATE_BACKUP_DIR || !env.ADMIN_TOKEN || env.ADMIN_TOKEN.length<32)throw Error('Private backup directory and administrator credential required.');
  const dir=resolve(env.KATA_PRIVATE_BACKUP_DIR);const st=await lstat(dir);
  if(!st.isDirectory()||await realpath(dir)!==dir||(st.mode&0o077)!==0||st.uid!==process.getuid())throw Error('Use an owned private directory without symlinks (0700).');
  const reply=await transport(ENDPOINT,{headers:{Authorization:'Bearer '+env.ADMIN_TOKEN},redirect:'error',signal:AbortSignal.timeout(45000)});
  if(!reply.ok)throw Error('Backup unavailable; release halted ('+reply.status+').');
  let bytes=0;const chunks=[];
  for await(const chunk of reply.body){bytes+=chunk.length;if(bytes>8*1024*1024)throw Error('Backup too large; release halted.');chunks.push(chunk);}
  const raw=Buffer.concat(chunks);const snap=JSON.parse(raw.toString('utf8'));
  if(snap?.format!=='kata-forum-backup-v1'||!snap.records||Array.isArray(snap.records)||typeof snap.records!=='object'||!Array.isArray(snap.audit)||!Number.isFinite(Date.parse(snap.createdAt)))throw Error('Invalid backup; release halted.');
  const filename='kata-predeploy-'+Date.now()+'-'+randomUUID()+'.json';
  const file=await open(join(dir,filename),'wx',0o600);
  try{await file.writeFile(raw);await file.sync();}finally{await file.close();}
  return filename;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  snapshotBeforeDeploy(process.env).then(f=>console.log('Pre-deploy backup saved: '+f)).catch(()=>{console.error('Pre-deploy backup failed. Release halted; see MIGRATION.md.');process.exitCode=1;});
}
