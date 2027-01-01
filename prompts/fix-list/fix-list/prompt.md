---
id: fix-list/fix-list
title: Fix list for a coding tool (one verified round)
description: A round of numbered fixes sent to the tool or developer that owns the code. Opens with facts you verified yourself, groups items by area, and gives each item symptom, requirement and acceptance. Ends with test output and a pushed commit.
version: 1.0.0
label: production
type: fix-list
tags:
  - fix-list
  - iteration
  - qa
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: COMMIT
    desc: The commit you tested
    required: true
  - name: VERIFIED
    desc: What you checked yourself (fresh clone, test totals, browsers and viewports, console errors)
    required: true
  - name: HOLDOUT_SUMMARY
    desc: Hold-out results as metrics with denominators only, never the hidden items
    default: not run this round
  - name: ITEMS_CORE
    desc: Numbered core-logic issues, each "symptom → requirement → add tests for the whole category"
    required: true
  - name: ITEMS_OTHER
    desc: Numbered UI, accessibility, architecture or docs issues, each with a checkable acceptance
    required: true
  - name: TEST_FLOOR
    desc: Minimum tests after this round
    required: true
  - name: PUSH_TARGET
    desc: Branch or remote to push to
    default: main
  - name: COMMIT_TRAILER
    default: keep the usual trailer line
acceptance:
  - Starts with verified facts, not the tool's own claims
  - Every item is checkable; ranked by impact; at most 15 items per round
  - No hidden test items quoted
use_when: 自己复测完一个版本、要把问题发给写代码的工具或开发者修一轮时用。开头写你亲自核实过的事实，按模块分组列问题。每条写现象、要求和验收。最后要求贴测试输出并推送提交。
keywords:
  - 修复清单
  - 修改清单
  - 问题清单
  - 返工
  - 迭代
  - 复测
  - fix list
  - bug list
  - iteration
  - QA
related:
  - review/readonly-code-review
  - coding-task/requirement-spec
license: CC-BY-NC-SA-4.0
---
I cloned {{COMMIT}} myself: {{VERIFIED}}. Hold-out check: {{HOLDOUT_SUMMARY}}.
Please fix the items below in one round, one small commit per item ({{COMMIT_TRAILER}}). Then paste the last lines of the test summary verbatim and push.

## Core logic
{{ITEMS_CORE}}
- Tests: {{TEST_FLOOR}}. Cover each issue's whole category, not just the example I gave.

## UI / architecture / docs
{{ITEMS_OTHER}}

## When done
1. Run the full test suite and paste the summary lines verbatim.
2. Push to {{PUSH_TARGET}} and reply with the HEAD commit. Local commits that are not pushed do not count as done.
3. List any item you could not finish and why.

---
Writing rules (for the author of the list, not sent):
- Each item: symptom you reproduced (with location or steps) → requirement (no patch) → acceptance (a command, a number, a screenshot).
- Use numbers instead of adjectives: "axis labels ≥ 16px", "border ≥ 3px", "orange at 80%, red at 100%, plus text".
- Only list what you reproduced. "Fixed" means you re-tested it, not that the tool said so.
- Never paste hidden test items; describe the category ("dialect number words", "speech-recognition homophones"). Once you reveal a hold-out set, it stops being a hold-out.
- Rank by impact and keep a round to 8–15 items so the tool's context lasts; send the rest next round.
