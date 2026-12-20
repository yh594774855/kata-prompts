// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTags,selectDocuments} from '../worker/src/catalog.mjs';
import {saveDoc} from '../worker/src/store.mjs';
test('owner catalog: old docs, Chinese body search, tag validation, history and defaults',async()=>{
 const m=new Map();const kv={get:async k=>m.get(k)??null,put:async(k,v)=>m.set(k,v)};
 const prev={slug:'demo',title:'One',body:'灯',version:1,author:'owner'};
 m.set('d:demo',JSON.stringify(prev));assert.equal(cleanTags(null),null);
 const r=await saveDoc(kv,{...prev,space:'forum',tags:cleanTags([' 新 ','新']),baseVersion:1});
 assert.equal(r.doc.version,2);assert.deepEqual(r.doc.tags,['新']);assert.equal(JSON.parse(m.get('h:demo:000001')).tags,undefined);
 assert.deepEqual(selectDocuments([prev,r.doc],new URLSearchParams('q=灯&space=forum')).length,2);
 assert.equal((await saveDoc(kv,{...prev,body:'next',baseVersion:2})).doc.tags[0],'新');
});
