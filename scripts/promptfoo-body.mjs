#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Writes prompt.body.txt next to each prompt that has `evals`, so promptfoo uses the exact built body ({{var}} syntax is shared).
import fs from 'node:fs';
import path from 'node:path';
import { loadLibrary } from '../src/library.mjs';
const dir = path.resolve(process.argv[2] || '.');
const { prompts } = loadLibrary(dir);
for (const p of prompts.filter((x) => x.meta.evals)) { fs.writeFileSync(path.join(p.dir, 'prompt.body.txt'), p.body); console.log('wrote', p.id); }
