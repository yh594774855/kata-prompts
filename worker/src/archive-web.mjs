// SPDX-License-Identifier: AGPL-3.0-or-later
// Plain browser helpers. The Worker serializes these functions into its same-origin app script.
export function archiveLines(file, limit = 1024 * 1024) {
  return (async function* () {
    if (!file || typeof file.stream !== 'function') throw new Error('archive_no_file_stream');
    const reader = file.stream().getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let rest = '';
    function* lines(text, done) {
      rest += text;
      let start = 0;
      for (let end; (end = rest.indexOf('\n', start)) !== -1; start = end + 1) {
        if (end - start > limit) throw new Error('archive_line_too_large');
        const line = rest.slice(start, end).replace(/\r$/, '');
        if (line.trim()) yield line;
      }
      rest = rest.slice(start);
      if (rest.length > limit) throw new Error('archive_line_too_large');
      if (done && rest.trim()) yield rest.replace(/\r$/, '');
    }
    try {
      for (;;) {
        const { done, value } = await reader.read();
        yield* lines(decoder.decode(value, { stream: !done }), done);
        if (done) break;
      }
    } finally {
      try { await reader.cancel(); } catch { /* Reader may already be done. */ }
      reader.releaseLock();
    }
  })();
}

export function archiveUi({ el, button, field, fapi, sensitive, ferr }) {
  const errors = {
    archive_bad_file:'备份不是可用的 .katabak 文件。',
    archive_no_file_stream:'此浏览器不支持分段读文件，请改用新版浏览器。',
    archive_line_too_large:'备份中的单个分段太大。',
    archive_download_memory:'手机浏览器无法一次保存这份大备份，请用支持按段写入文件的桌面浏览器。',
    archive_hash_mismatch:'分段校验失败。不要用这份不完整的备份恢复。',
    archive_conflict:'恢复进度已发生变化，请刷新后重试。',
    archive_wait:'写入需要间隔。请等两秒再继续，已完成的批次不会丢失。',
    archive_verification_pending:'部分记录尚未读到，核验没有完成。稍等后重试，不会重写资料。',
    archive_verification_conflict:'读回内容或索引不一致，已阻止完成。请保留隔离副本供核对，不要切换线上。',
    archive_quota_wait:'今天留给恢复的写入或目录查询额度用完了。进度已保留，请等 UTC 次日再继续。',
    archive_snapshot_quota_wait:'今天留给快照的额度用完了。进度已保留，请等 UTC 次日再继续。',
    archive_cron_only:'此环境由定时任务推进；请稍后刷新状态。没有确认的恢复不会自动开始。',
    archive_destination_read_only:'这是隔离恢复副本，不在这里创建快照。',
  };
  const msg = e => errors[e.message] || ferr(e);
  const api = (name, q) => fapi('/archive/' + name + (q ? '?' + new URLSearchParams(q) : ''));
  let lastWrite = -Infinity;
  async function write(name, value) {
    const wait = 1250 - (performance.now() - lastWrite);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    if (!panel.isConnected) throw new Error('cancelled');
    lastWrite = performance.now();
    return sensitive('/archive/' + name, value);
  }
  const note = el('p', { class:'status', role:'status', 'aria-live':'polite' });
  const snapshots = el('div', { 'aria-label':'分段快照' });
  const jobBox = el('div', { 'aria-label':'分段恢复任务' });
  const file = el('input', { type:'file', accept:'.katabak,application/x-ndjson', 'aria-label':'选择分段备份文件' });
  const stageBtn = button('准备文件恢复', () => perform(stageFile));
  const captureBtn = button('准备／续作今日快照', () => perform(capture));
  const controls = el('div', { class:'bar' }, captureBtn, button('刷新分段状态', () => perform(refresh)));
  const fileRow = el('div', { class:'bar', hidden:'' }, field('分段备份文件 ', file), stageBtn);
  const panel = el('section', { class:'panel', 'aria-label':'大备份与分段恢复' },
    el('h3', null, '大备份与分段恢复'),
    el('p', null, '分段快照可下载成一份 .katabak 文件。请保存到受保护的位置。仅设置为隔离副本的后台可以恢复。'),
    controls, snapshots, fileRow, jobBox, note);

  let days = [], job = null, enabled = false, autorun = false, busy = false, advancing = false, pauseWanted = false;
  const track = (text) => { note.textContent = text; };
  async function perform(action) {
    if (busy) return;
    busy = true;
    panel.setAttribute('aria-busy', 'true');
    try { await action(); }
    catch (e) { if (e.name !== 'AbortError') track(msg(e)); }
    finally { busy = false; panel.removeAttribute('aria-busy'); render(); }
  }
  function checkManifest(m) {
    if (m?.format !== 'kata-forum-backup-manifest-v2' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date) ||
      m.status !== 'ready' || !Array.isArray(m.chunks) || m.chunks.length > 4096 ||
      m.chunks.some((x,i) => x.index !== i || !Number.isSafeInteger(x.bytes) || x.bytes<1 || x.bytes>1024*1024 || !/^[0-9a-f]{64}$/.test(x.sha256)))
      throw new Error('archive_bad_file');
    return m;
  }
  async function verifiedPart(m, index, raw) {
    const bytes = new TextEncoder().encode(raw);
    if (bytes.length !== m.chunks[index]?.bytes) throw new Error('archive_hash_mismatch');
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
      .map(x => x.toString(16).padStart(2, '0')).join('');
    if (hex !== m.chunks[index]?.sha256) throw new Error('archive_hash_mismatch');
    const c = JSON.parse(raw);
    if (c?.format !== 'kata-forum-backup-part-v2' || c.date !== m.date || c.index !== index || !Array.isArray(c.records))
      throw new Error('archive_bad_file');
  }
  async function readPart(date, index) {
    const r = await fetch('/api/forum/archive/chunk?' + new URLSearchParams({ date, index }), { credentials:'same-origin' });
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      throw new Error(e.error || 'http_' + r.status);
    }
    return r.text();
  }
  async function download(date) {
    const name = 'kata-backup-' + date + '.katabak';
    const streamSupported = typeof window.showSaveFilePicker === 'function';
    let dest;
    if (streamSupported) {
      try {
        dest = await window.showSaveFilePicker({ suggestedName:name, types:[{ description:'招式库分段备份',
          accept:{'application/x-ndjson':['.katabak']} }] });
      } catch (e) { if (e.name !== 'SecurityError' && e.name !== 'NotSupportedError') throw e; }
    }
    const m = checkManifest(await api('manifest', {date}));
    if (!dest && m.bytes > 32 * 1024 * 1024) throw new Error('archive_download_memory');
    let written = 0;
    const blocks = [];
    const enc = new TextEncoder();
    const writer = dest ? await dest.createWritable() : null;
    async function send(line) {
      if (!panel.isConnected) throw new Error('cancelled');
      const data = enc.encode(line + '\n');
      written += data.length;
      if (writer) await writer.write(data);
      else {
        if (written > 32 * 1024 * 1024) throw new Error('archive_download_memory');
        blocks.push(data);
      }
    }
    try {
      await send(JSON.stringify(m));
      for (let i = 0; i < m.chunks.length; i++) {
        track('正在校验并下载：第 ' + (i + 1) + '/' + m.chunks.length + ' 段');
        const raw = await readPart(date, i);
        await verifiedPart(m, i, raw);
        await send(raw);
      }
      if (writer) await writer.close();
      else {
        const url = URL.createObjectURL(new Blob(blocks, {type:'application/x-ndjson'}));
        const anchor = el('a', { href:url, download:name });
        panel.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      track('已准备 ' + name + '，请确认已保存。');
    } catch (e) {
      if (writer) await writer.abort().catch(() => {});
      throw e;
    }
  }

  async function refresh() {
    const [d, j] = await Promise.all([api('days'), api('job')]);
    days = d.items || [];
    enabled = j.enabled === true;
    autorun = j.autorun === true;
    job = j.job || null;
    render();
  }
  async function capture() {
    const result=await write('snapshot', {});
    await refresh();
    if(result.snapshot?.status==='quota'){track(errors.archive_snapshot_quota_wait);return;}
    track('已运行一个快照步骤。完成后日期旁会显示「可下载」；未完成可再点一次。');
  }
  async function prepareDate(date) {
    if (!confirm('用此快照准备隔离恢复？现在不会写入文档。')) return;
    const r = await write('start', {date});
    job = r.job;
    track('已准备；请运行预检，确认内容后再恢复。');
  }
  async function stageFile() {
    const selected = file.files[0];
    if (!selected) throw new Error('archive_bad_file');
    if (!confirm('把文件分段放入隔离暂存区？此步骤不会写入知识库。')) return;
    let manifest = null, idx = 0;
    for await (const line of archiveLines(selected)) {
      if (!panel.isConnected) throw new Error('cancelled');
      if (!manifest) {
        manifest = checkManifest(JSON.parse(line));
        const r = await write('start', {manifest});
        job = r.job;
        continue;
      }
      if (idx >= manifest.chunks.length) throw new Error('archive_bad_file');
      await verifiedPart(manifest, idx, line);
      if (idx >= Number(job.uploaded || 0) && job.stage === 'upload') {
        const r = await write('upload', {id:job.id,index:idx,chunk:line});
        job = r.job;
        if (job.detail === 'archive_quota_wait') {
          track(errors.archive_quota_wait + ' 重新选择同一文件可以续传。');
          return;
        }
        if (job.uploaded <= idx) throw new Error('archive_conflict');
      }
      idx++;
      track('暂存：第 ' + idx + '/' + manifest.chunks.length + ' 段');
    }
    if (!manifest || idx !== manifest.chunks.length) throw new Error('archive_bad_file');
    track('文件已逐段核对。请运行预检，确认内容后再恢复。');
    render();
  }
  async function action(op) {
    const r = await write('action', {id:job.id,op});
    job = r.job;
    render();
  }
  async function runNext() {
    if (!job || job.paused || !['check','ready','apply','verify','inventory','unverified'].includes(job.stage)) return;
    if (job.stage === 'ready' &&
      !confirm('预检已完成。确认把这些批次写入隔离副本？')) return;
    pauseWanted = false;
    advancing = true;
    render();
    try {
      if (job.stage === 'ready') await action('begin');
      if (job.stage === 'unverified') await action('verify_again');
      if (autorun) {
        await refresh();
        track('已启用定时执行。可关闭页面，稍后回来查看进度。');
        return;
      }
      const stages = job.stage==='check'?['check']:['apply','verify','inventory'];
      const quotaDay = job.quotaDay;
      const progress = () => JSON.stringify([job.stage,job.batch,job.inventoryPages,job.detail]);
      while (panel.isConnected && stages.includes(job.stage) && !job.paused && !pauseWanted) {
        const before = progress();
        await action('next');
        if (['verify','inventory'].includes(job.stage)) track('正在读回资料并核对索引…');
        if (job.quotaDay !== quotaDay || job.detail || before === progress()) break;
      }
      if (pauseWanted && panel.isConnected && !['ready','complete'].includes(job.stage) && !job.paused) await action('pause');
      track(job.detail?(errors[job.detail]||job.detail):job.stage === 'complete'?'恢复已完成，请回文档列表核对。':
        job.paused?'已暂停；可在此页继续。':job.stage === 'ready'?'预检已完成；确认后才写入。':'状态已更新；可以继续下一阶段。');
    } catch (e) {
      track('此轮停止，已完成的进度留在服务端。' + msg(e));
      try { await refresh(); } catch { /* Keep last known progress if offline. */ }
    } finally { advancing = false; }
  }
  function render() {
    fileRow.hidden = !enabled;
    captureBtn.hidden = enabled;
    const pending = Boolean(job && !['complete','abandoned'].includes(job.stage));
    stageBtn.disabled = busy || (pending && (job.stage !== 'upload' || job.paused));
    captureBtn.disabled = busy;
    snapshots.replaceChildren(days.length ? el('ul', {class:'lessons'}, days.map(d => {
      const ready = d.status === 'ready';
      return el('li', null, el('strong', null, d.date), ' · ' + (ready ? '可下载' : d.status==='failed'?'生成失败，未发布':'生成中') + ' · ' + (d.chunks ?? 0) + ' 段',
        ready ? el('div', {class:'bar'}, button('下载 '+d.date, () => perform(() => download(d.date))),
          enabled && !pending ? button('用此快照准备恢复', () => perform(() => prepareDate(d.date))) : null) : null);
    })) : el('p',null,'还没有分段快照。'));
    if (!job) {
      jobBox.replaceChildren(el('p', null, enabled?'没有进行中的分段恢复。':'此环境未启用分段恢复。'));
      return;
    }
    const titles = {upload:'等待暂存',check:'预检',ready:'预检完成，等待确认',apply:'分段恢复',verify:'逐条读回核验',inventory:'核查全部索引与记录',unverified:'旧任务已写入，尚无读回凭据',complete:'已完成',abandoned:'已放弃（未写知识库）'};
    const next = button(job.stage === 'ready'?'确认预检结果并开始恢复':job.stage === 'apply'?'继续恢复／重试':job.stage==='unverified'?'补跑读回核验':['verify','inventory'].includes(job.stage)?'继续核验／重试':'运行预检／重试', () => perform(runNext),
      job.stage === 'ready'?'danger':'');
    next.disabled = busy || job.paused || job.stage === 'upload';
    const pause = button(job.paused?'取消暂停':'暂停', () => {
      if (advancing && !job.paused) { pauseWanted = true; track('当前批次结束后暂停…'); }
      else perform(async () => { await action(job.paused?'continue':'pause'); track(job.paused?(autorun?'已保存暂停请求；运行中的批次可能收尾。':'已暂停。'):'已取消暂停，可继续。'); });
    });
    pause.disabled = (busy&&!advancing)||!['upload','check','apply','verify','inventory'].includes(job.stage);
    const abandon = ['upload','check','ready'].includes(job.stage) ? button('放弃尚未还原的任务', () => perform(async () => {
      if (confirm('放弃这次暂存或预检？不删除原始文件，也不改知识库。')) await action('abandon');
    }), 'danger') : null;
    if (abandon) abandon.disabled=busy;
    const total = Number(job.batches)||0, done = Number(job.batch)||0;
    jobBox.replaceChildren(...[el('h3',null,'恢复进度'),el('p',null,(titles[job.stage] || job.stage)+(job.paused?' · 已暂停':'')),
      job.date ? el('p', {class:'hint'}, '备份日期 '+job.date+' · '+(job.records??0)+' 条记录 · '+(job.chunks??0)+' 段') : null,
      el('p',null,job.stage === 'upload' ? '已暂存 '+(job.uploaded??0)+'/'+(job.chunks??0)+' 段；重新选择同一文件可继续。' : total?'第 '+Math.min(done+1,total)+'/'+total+' 批 · 已完成 '+done+' 批':'等待生成批次'),
      ['verify','inventory'].includes(job.stage)?el('p',null,'已读回 '+(job.verified||0)+' / '+(job.records||0)+' 条'):null,
      job.receipt?el('p',null,'读回凭据：'+job.receipt.records+' 条，含 '+job.receipt.history+' 个历史版本。'):null,
      job.detail ? el('p', {class:'hint'}, typeof job.detail==='string'?(errors[job.detail]||job.detail):JSON.stringify(job.detail)) : null,
      enabled && pending?el('div',{class:'bar'},next,pause,abandon):null].filter(Boolean));
  }
  queueMicrotask(() => { if (panel.isConnected) perform(refresh); });
  return panel;
}

export const ARCHIVE_JS = archiveLines.toString() + '\n' + archiveUi.toString();
