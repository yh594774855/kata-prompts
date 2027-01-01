---
id: scheduled/daily-checkin-general
title: Scheduled task · daily check-in on a website (silent on success)
description: A daily scheduled agent task that signs in to a site in a persistent browser session, presses the daily check-in, reads the reward and balance, logs it, and only messages the user when something needs them.
version: 1.0.0
label: production
type: scheduled
tags:
  - scheduled
  - checkin
  - browser
  - automation
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: SITE
    desc: Site name as the user calls it
    required: true
  - name: WHY
    desc: What the check-in gives (daily credits, keeps a streak, extends a free server)
    required: true
  - name: CHECKIN_URL
    required: true
  - name: LOGIN_URL
    required: true
  - name: SESSION_NAME
    desc: Persistent browser session name, reused every day
    required: true
    private: true
  - name: LOGIN_METHOD
    desc: How to sign in if the session lapsed (saved login reference, or OAuth provider)
    required: true
    private: true
  - name: STEPS
    desc: Numbered check-in steps (which button, how to close pop-ups, what "already checked in" looks like)
    required: true
  - name: READ_BACK
    desc: Values to read after checking in (reward, streak, balance, next available time)
    required: true
  - name: JITTER_MIN
    desc: Random start delay upper bound in minutes
    default: "20"
  - name: NOT_ALLOWED
    desc: Site-specific things never to do
    default: do not create accounts, do not change or delete API keys, do not use paid streak savers
  - name: ALERT_WHEN
    desc: When to tell the user even if check-in worked
    default: the balance drops sharply or the site changes its rules
  - name: EXPIRY
    default: stop (cancel this task) if the site shuts down or the user says to stop
includes:
  - partials/zero-cost
  - partials/verify-yourself
  - partials/loop-report
  - partials/short-message
  - partials/daily-log
acceptance:
  - Success path sends no message
  - Failure message is one or two lines with numbered options
  - No credentials in the prompt body
use_when: 要设一个每天自动到某网站签到的定时任务时用。用已登录的浏览器会话，随机延迟后点签到，读出奖励和余额并记日志。成功时不打扰用户，只有需要人处理时才发消息。
keywords:
  - 每日签到
  - 签到
  - 定时任务
  - 自动化
  - 领额度
  - 浏览器
  - daily check-in
  - scheduled
  - automation
related:
  - browser-op/browser-task
license: CC-BY-NC-SA-4.0
---
Goal: do the daily check-in on {{SITE}}. {{WHY}}

Read first: the last log line of this task, to know yesterday's result and balance.

Steps:
1. Pick a random delay of 0–{{JITTER_MIN}} minutes and make "wait N minutes" the browser's first step.
2. Open the browser session {{SESSION_NAME}} (already signed in). If signed out, sign in at {{LOGIN_URL}} using {{LOGIN_METHOD}}. Pass simple human checks (checkbox, Cloudflare) yourself.
3. Go to {{CHECKIN_URL}} and check in:
{{STEPS}}
   If it already says checked in today, do not click; just read the values.
4. Read back: {{READ_BACK}}. Reload once and confirm the reward actually landed.
5. If the page says check-in is not available yet, log the next available time. If that is regularly later than this task's time, move the task to 10 minutes after it.

Never: {{NOT_ALLOWED}}.
{{> partials/zero-cost}}
{{> partials/verify-yourself}}
{{> partials/loop-report}}

Messaging:
{{> partials/short-message}}
- Checked in, or already checked in: send nothing.
- Also tell the user when {{ALERT_WHEN}}.
- Sign-in failed, check-in error, human check not passable, account banned, site gone: one sentence plus options (1 try again / 2 leave it).

{{> partials/daily-log}} (reward, streak, balance)

Stop: {{EXPIRY}}.
