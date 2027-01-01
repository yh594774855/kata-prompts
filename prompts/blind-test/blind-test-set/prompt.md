---
id: blind-test/blind-test-set
title: Generate a blind (hold-out) test set
description: Ask a model to write N new hold-out cases for a parser or classifier, by quota per category, with expected answers based on what a real user means rather than on the implementation. Outputs a JSON array ready for a scoring script, plus a review checklist.
version: 1.0.0
label: production
type: blind-test
tags:
  - eval
  - blind-test
  - hold-out
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: SUBJECT
    desc: What is under test (e.g. "a natural-language expense parser")
    required: true
  - name: N
    default: "30"
  - name: EXISTING
    desc: Existing sets to read for format and to avoid near-duplicates
    required: true
  - name: SCORER
    desc: Scoring script, so the model knows which fields count
    required: true
  - name: LABELS
    desc: The complete set of valid labels
    required: true
  - name: QUOTAS
    desc: Categories with counts (normal, colloquial or dialect, typos or speech-recognition errors, multi-item, no-answer or ambiguous, dates, reverse class)
    required: true
  - name: NOW
    desc: Fixed "current time" incl. weekday, with one worked relative-date example
    required: true
  - name: FIELDS
    desc: Fields per case and when to omit them
    required: true
acceptance:
  - Output parses as JSON with the same fields as existing sets
  - A human reviews every case before use
  - The set is never shown to whoever builds the system under test
use_when: 要给解析器、分类器或抽取模块补一批没见过的测试用例时用。让强模型在只读环境按类别配额出题，期望答案按真实用户的意思定，而不是迁就现有实现。适合上线前检验泛化能力、防止只会背开发集。输出 JSON 数组，可直接喂给评分脚本，出完还要人工复核。
keywords:
  - 盲测
  - 盲测集
  - 留出集
  - 测试用例
  - 出题
  - 泛化
  - 分类器
  - 解析器
  - blind test
  - hold-out
  - test cases
  - eval set
  - classifier
related:
  - fix-list/fix-list
license: CC-BY-NC-SA-4.0
---
You are in a read-only sandbox: do not modify or create files and do not run git.
Task: write {{N}} new blind test cases for {{SUBJECT}}. First read {{EXISTING}} (format; new cases must not repeat them or just change the numbers) and {{SCORER}} (how cases are scored). Valid labels (use only these): {{LABELS}}.

Do not read the implementation in order to match it. Set every expected answer to what an ordinary user means by the sentence. If two labels are both defensible, omit that field instead of guessing.

Coverage (approximate quotas):
{{QUOTAS}}
Include near-misses: inputs that look like the positive class but are not (these catch false positives).
Current time: {{NOW}}. Compute relative dates exactly.
Fields per case: {{FIELDS}}
Output only a JSON array, one case per line, in the same style as the existing sets. No other text, no code fences.

---
Before using the set (for the person running it):
1. Review every case: drop ambiguous expectations; recompute each relative date; replace cases that trigger two flags at once; for cases that depend on a product policy, either apply the written policy or drop the expectation.
2. Score the current build and record a baseline: whole-case accuracy plus per-field accuracy, always with denominators, and list failures with actual outputs.
3. Never paste these cases into a fix list. Report failures to the builder as categories. If you ever reveal a set, retire it and write a new one.
4. Re-score every set after each fix round and keep a before/after table.
