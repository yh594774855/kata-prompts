#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// MCP over stdio for local agents: newline-delimited JSON-RPC, forwarded to the private HTTP server
// (via SSH tunnel or locally). Env: KATA_URL (default http://127.0.0.1:18420), KATA_READ_TOKEN.
import readline from 'node:readline';
const url = (process.env.KATA_URL || 'http://127.0.0.1:18420') + '/mcp';
const tok = process.env.KATA_READ_TOKEN || '';
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: line });
    if (r.status === 202) return;
    process.stdout.write((await r.text()).trim() + '\n');
  } catch (e) {
    let id = null; try { id = JSON.parse(line).id ?? null; } catch {}
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32603, message: 'upstream unavailable' } }) + '\n');
  }
});
