#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Private deployment: serves the same handler from a bundled private build, bound to 127.0.0.1 only.
// Env: KATA_PORT (default 18420), KATA_READ_TOKEN (required, >=32 chars), KATA_WORKER (bundle path).
import http from 'node:http';
import { pathToFileURL } from 'node:url';
const port = Number(process.env.KATA_PORT || 18420);
const READ_TOKEN = process.env.KATA_READ_TOKEN || '';
if (READ_TOKEN.length < 32) { console.error('KATA_READ_TOKEN missing or too short'); process.exit(1); }
const { default: worker } = await import(pathToFileURL(process.env.KATA_WORKER || new URL('./private-worker.js', import.meta.url).pathname).href);
const env = { READ_TOKEN };
const server = http.createServer(async (req, res) => {
  try {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 128 * 1024) { res.writeHead(413).end(); return; } chunks.push(c); }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    headers.set('CF-Connecting-IP', req.socket.remoteAddress || 'local');
    const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch { res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"internal_error"}'); }
});
server.listen(port, '127.0.0.1', () => console.log(`kata-prompts private on 127.0.0.1:${port}`));
