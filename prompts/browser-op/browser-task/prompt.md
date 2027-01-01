---
id: browser-op/browser-task
title: Browser agent task (session, entry URL, human pacing, hard stops)
description: A task for a browser-driving agent. It names the persistent session, the entry URL and route, numbered steps, what to read back, human-like pacing on anti-bot sites, and hard stops for captchas it cannot pass, identity checks, payments and repeated failures.
version: 1.0.0
label: production
type: browser-op
tags:
  - browser
  - automation
  - anti-bot
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: GOAL
    desc: What the task achieves, in one sentence
    required: true
  - name: SESSION_NAME
    desc: Persistent browser session to reuse (keeps cookies and sign-in)
    required: true
    private: true
  - name: ENTRY_URL
    desc: Where to start
    required: true
  - name: ROUTE
    desc: How to reach the target page by clicking (on sites that flag direct deep links)
    default: navigate by clicking links from the entry page; do not type deep URLs
  - name: SIGN_IN
    desc: How to sign in if the session lapsed (saved login reference or OAuth provider)
    private: true
  - name: STEPS
    desc: Numbered actions
    required: true
  - name: READ_BACK
    desc: Exact values to report, with units and time zone
    required: true
  - name: PACING
    default: one small action every 8–12 seconds (scroll 1/8–1/4 screen or move the pointer), single foreground tab, random 0–10 minute start delay
  - name: NOT_ALLOWED
    default: do not post, reply, like, bookmark, report, purchase, change settings or dismiss notices unless a step says so
  - name: TIME_BOX
    default: 40 minutes
  - name: ASK_LANG
    desc: Language for any question shown to the user
    default: English
acceptance:
  - Every step is observable and the read-back is explicit
  - Hard stops are listed and end the task with a report
  - No credentials in the body
use_when: 要把一件网页上的事交给浏览器自动化智能体去做时用。写清用哪个已登录会话、从哪个网址进、按编号走哪些步骤、要原样读回什么。反爬站点要放慢、像真人操作。遇到过不去的验证码、实名核验、付款或反复失败就硬停下来汇报。
keywords:
  - 浏览器
  - 浏览器自动化
  - 网页操作
  - 任务说明
  - 会话
  - 登录
  - 反爬
  - 验证码
  - browser agent
  - automation
  - web task
  - session
related:
  - scheduled/daily-checkin-general
license: CC-BY-NC-SA-4.0
---
Goal: {{GOAL}}

Session: use browser session "{{SESSION_NAME}}". Check you are signed in first. If not: {{SIGN_IN}}.
Start at {{ENTRY_URL}}. Route: {{ROUTE}}.

Steps:
{{STEPS}}

Read back (report exactly): {{READ_BACK}}. Times: say which time zone the page uses.

Pacing (anti-bot): {{PACING}}. Do not open parallel tabs, do not reload in tight loops, and wait out rate limits rather than retrying.

Never: {{NOT_ALLOWED}}.

Hard stops (stop at once and report what you saw: URL, message, screenshot):
- a captcha you fail twice, or any puzzle you cannot pass;
- a request for real-name, ID, face, or phone verification;
- any payment, card entry, subscription or paid upgrade;
- a ban, mute, rate-limit or "suspicious activity" notice;
- the same step failing or repeating more than twice.
Simple checkbox or Cloudflare checks you may pass yourself. Ask the user in {{ASK_LANG}}, as a plain question, only for something only they know.

Time box: finish within {{TIME_BOX}} and report immediately, even if partial.

Report format:
1. Done / partly done / stopped (one line, with the reason if stopped).
2. Read-back values.
3. Anything unexpected on the page (changed layout, new notices).
