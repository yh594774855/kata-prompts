---
id: scheduled/daily-patrol-general
title: Scheduled task · patrol and supervise running work
description: A periodic supervisor run over several long-running jobs, machines and budgets. It health-checks and restarts, hands stalled work to a helper, reviews new results, alerts in tiers, and reports progress on a fixed rhythm. A state file keeps every action from repeating.
version: 1.0.0
label: production
type: scheduled
tags:
  - scheduled
  - patrol
  - supervisor
  - monitoring
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: MISSION
    desc: What the user wants from these jobs, in their words
    required: true
  - name: READ_FIRST
    desc: Docs and status files to read before acting
    required: true
  - name: HOSTS
    desc: Machines by nickname, what runs where, and the health/restart commands (addresses kept in private values)
    required: true
    private: true
  - name: JOBS
    desc: Running jobs with deadlines (with time zone), host, and which scheduled task owns their submissions
    required: true
  - name: STALL_RULE
    default: a job whose status file is older than 90 minutes and has no worker process gets one helper; never two helpers on one job; at most 5 helpers in total
  - name: REVIEW_RULE
    desc: What to do with a new result (compare with neighbours, write lessons, update the template, push actionable items to running jobs)
    required: true
  - name: BUDGETS
    desc: Balance checks and tier thresholds (warn, switch to fallback, restore)
    default: none
  - name: REPORT_EVERY
    default: 2 hours
  - name: STATE_FILE
    desc: File that records "reviewed <job>/<round>", "report sent <time>", "low-balance alert <tier>"
    required: true
    private: true
  - name: EXPIRY
    default: ends via expires_at after the last job's deadline
includes:
  - partials/zero-cost
  - partials/verify-yourself
  - partials/loop-report
  - partials/short-message
  - partials/daily-log
acceptance:
  - Every reviewing, alerting or reporting action checks STATE_FILE first
  - Progress report puts one line per job, the most important first
  - No host addresses, accounts or keys in the body
use_when: 要定期巡视一批长跑任务、机器和额度时用的督导任务。做健康检查并自动拉起挂掉的服务，停滞的工作交给助手接手。新结果出来就复盘，额度分档提醒，按固定节奏汇报进度。用状态文件防止动作重复。
keywords:
  - 巡检
  - 督导
  - 定时任务
  - 健康检查
  - 监控
  - 额度提醒
  - 进度汇报
  - patrol
  - supervisor
  - monitoring
  - health check
related: []
license: CC-BY-NC-SA-4.0
---
Mission: {{MISSION}}

Read first: {{READ_FIRST}}, and the tail of {{STATE_FILE}}.

Hosts:
{{HOSTS}}

Jobs:
{{JOBS}}

1. Health: run each host's health command. A failed service whose job has not expired and has no stop marker gets restarted. If a host is unreachable, log it. Only after 3 hours unreachable (job still open) move the job elsewhere and tell the user in one line.
2. Progress: {{STALL_RULE}}. Remote jobs are only checked for movement (recent commits, status tail, log tail). New direction goes into the job's feedback file, pushed to that host.
3. Results: for each new result not yet marked "reviewed" in {{STATE_FILE}}: {{REVIEW_RULE}} Then record "reviewed <job>/<round>".
4. Budgets: {{BUDGETS}}. Alert once per tier and record the tier in {{STATE_FILE}}. Clear it when the balance recovers.
5. Report: if the last "report sent <time>" is at least {{REPORT_EVERY}} old (allow 10 minutes of slack) and any job is running, send a progress report, including at night. Record "report sent <YYYY-MM-DD HH:MM TZ>".
6. Any time: a big score or rank change, a prize, or something only the user can fix gets one extra line.

{{> partials/zero-cost}}
{{> partials/verify-yourself}}
{{> partials/loop-report}}

Messaging:
{{> partials/short-message}}
- Progress report: one line per running job (what it is doing, where, latest score or rank, next step and when). Put the most important line first.

{{> partials/daily-log}}

Stop: {{EXPIRY}}.
