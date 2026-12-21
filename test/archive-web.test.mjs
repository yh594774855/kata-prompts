import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCHIVE_JS, archiveLines } from '../worker/src/archive-web.mjs';

const read = async (file, limit) => {
  const out = [];
  for await (const line of archiveLines(file,limit)) out.push(line);
  return out;
};
test('archive stream parses UTF-8 across byte splits and preserves signed chunk text',async()=>{
  const bytes=new TextEncoder().encode('{"文":"字"}\r\n\n {"line":2}\n{"end":true}');
  const file={stream:()=>new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b)); c.close();}})};
  assert.deepEqual(await read(file,100),['{"文":"字"}',' {"line":2}','{"end":true}']);
});
test('archive stream refuses oversized lines and invalid byte sequences',async()=>{
  await assert.rejects(read(new Blob(['123','456']),5),/archive_line_too_large/);
  await assert.rejects(read(new Blob([Uint8Array.of(255)]),100),TypeError);
});
test('script can be concatenated into the strict bundled UI',()=>{
  assert.equal(typeof new Function('"use strict";\n'+ARCHIVE_JS+'\nreturn archiveUi;')(),'function');
});
