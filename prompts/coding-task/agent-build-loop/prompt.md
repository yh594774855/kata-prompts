---
id: coding-task/agent-build-loop
title: Coding agent · first-pass build prompt (judged project)
description: Kick-off prompt for an autonomous coding agent building a judged or graded project. First command, read-first list, verbatim judging criteria, scale target, hard constraints, milestones with acceptance tests, a self-review audit, a time plan and session hygiene.
version: 1.0.0
label: production
type: coding-task
tags:
  - coding-agent
  - build
  - milestones
  - self-review
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: PROJECT
    desc: Project name and one-line task
    required: true
  - name: GOAL
    desc: What "winning" means (rank, score threshold, acceptance by a reviewer)
    required: true
  - name: REPO_DIR
    desc: Working repository the agent may write to
    required: true
  - name: FIRST_COMMAND
    desc: The exact command to run before writing any file (init, scaffold, test runner check)
    required: true
  - name: READ_FIRST
    desc: Files and docs to read first, with the sections that matter
    required: true
  - name: JUDGING_CRITERIA
    desc: The judging or grading criteria pasted verbatim, in priority order
    required: true
  - name: SCALE_TARGET
    desc: Concrete counts the result must reach (features, cases, files, content items), set from the best known examples
    required: true
  - name: CONSTRAINTS
    desc: Hard limits (size, time, memory, no network, deterministic output, licence, allowed tools)
    required: true
  - name: MILESTONES
    desc: Numbered milestones, each with a deadline and a runnable acceptance test
    required: true
  - name: AUDIT_CHECKLIST
    desc: Domain-specific "zero quotable flaw" items for the self-review
    default: no placeholder text, no truncated or overlapping labels, numbers agree everywhere, no jargon a reviewer would quote
  - name: DEADLINE
    desc: Final deadline with time zone
    required: true
  - name: STOP_AT
    desc: When the agent stops changing things (deadline minus a safety margin)
    required: true
includes:
  - partials/session-hygiene
acceptance:
  - Every milestone has a command that proves it
  - Criteria are verbatim, not paraphrased
  - No unfilled placeholders after rendering
use_when: 要让编程智能体从零自主搭一个会被评审或打分的项目时，作为开工第一条提示用。它把首条命令、先读清单、原文评审标准、规模目标、硬约束和带验收的里程碑写在一起。还要求智能体做自查审计、排时间计划、管理会话。适合黑客松、赏金赛、课程作业这类长时间无人值守的构建。
keywords:
  - 编程智能体
  - 自主开发
  - 开工提示
  - 首轮提示
  - 里程碑
  - 参赛项目
  - 黑客松
  - coding agent
  - kickoff
  - build loop
  - milestones
  - self-review
related:
  - coding-task/requirement-spec
  - review/readonly-code-review
license: CC-BY-NC-SA-4.0
---
You are building "{{PROJECT}}". Goal: {{GOAL}}. Quality over speed; be ambitious about scope, strict about correctness.

## 0. First command (before writing any file)
{{FIRST_COMMAND}}
Never print, copy or commit secrets or key files. Never rewrite existing commits.

## 1. Read first (in pieces; never dump large files)
{{READ_FIRST}}
If they exist, also read the progress file, `git log -10`, and any feedback file. Numbered feedback items come FIRST in every pass.

## 2. How it is judged (verbatim; order = priority)
{{JUDGING_CRITERIA}}
Treat every noun in the top criterion as a hard requirement. When two entries tie on one criterion the next one decides, so do not neglect the lower ones.

## 3. Scale target
{{SCALE_TARGET}}
Reach about 70% of the target by the second milestone and 100% by the end. Keep content in data tables so each extra item is cheap, and give every item its own name and numbers.

## 4. Hard constraints
{{CONSTRAINTS}}
- Write the code yourself. No copied code, no bulk formatter rewrites that obscure authorship, no code generators unless allowed above.
- Touch nothing outside {{REPO_DIR}}.

## 5. Milestones (each: acceptance test passes → commit → progress file updated)
{{MILESTONES}}
After the first valid version, print "V1 READY <sha>" and CONTINUE. Never stop because it "looks done": the next goals are the rest of the scale target and open feedback items.

## 6. Self-review every pass (reviewer's view)
1. Run the full test/grade command and record numbers vs target.
2. Look at the output the judge sees (screenshots, report, sample output) once, at the size the judge sees it.
3. Zero-quotable-flaw audit; write it into the progress file, each line marked fixed:
   - [ ] {{AUDIT_CHECKLIST}}
   - [ ] every acceptance test still passes
   - [ ] nothing a reviewer could quote as broken, unfinished or confusing
   Fix each item or delete the element; never just hide it.
4. Compare against 3–5 strong reference examples in both orders; list their top 3 advantages and turn each into a numbered goal with a test.

## 7. Time
Deadline {{DEADLINE}}. Keep improving until {{STOP_AT}}. Then freeze: final tests, final commit, final summary.

## 8. Session hygiene
{{> partials/session-hygiene}}
