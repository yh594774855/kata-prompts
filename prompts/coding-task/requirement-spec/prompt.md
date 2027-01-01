---
id: coding-task/requirement-spec
title: Requirement spec for a coding tool (goal / limits / UX / acceptance)
description: A four-part spec you hand to a coding tool that will build the whole project on its own. Numbered, testable requirements; scoring weights up front; explicit edge cases and "do not guess" rules; acceptance that a command or screenshot can falsify.
version: 1.0.0
label: production
type: coding-task
tags:
  - spec
  - requirements
  - acceptance
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: REPO_NAME
    required: true
  - name: PRODUCT
    desc: Product name and one sentence on what it does
    required: true
  - name: USERS
    desc: Who it is for and why they need it (a concrete person and situation)
    required: true
  - name: EXAMPLE
    desc: One concrete input → output example
    required: true
  - name: SCORING
    desc: Review criteria and weights, if any
    default: architecture 30 / code quality 30 / security 20 / UX 15 / other 5
  - name: STACK
    desc: Stack and dependency rules
    default: plain HTML + native ES modules, zero dependencies, zero build step, runs from any static server
  - name: CORE_MODULE
    desc: The module that decides quality (path and responsibility)
    required: true
  - name: INPUT_FORMS
    desc: Every input form the core module must handle, listed by category (normal, colloquial, typos, multi-item, boundaries, errors, ambiguous)
    required: true
  - name: POLICY
    desc: Decisions on ambiguous classifications, written down so tests and reviewers agree
    required: true
  - name: SCREENS
    desc: Screens and interactions, one paragraph each
    required: true
  - name: TEST_FLOOR
    default: all tests pass; at least 150 cases, 60 of them for the core module
  - name: COMMIT_TRAILER
    desc: Line appended to every commit message (e.g. an AI-assistance disclosure)
    default: "Assisted-by: <tool> <model>"
acceptance:
  - Each requirement is falsifiable by a command or a screenshot
  - Ambiguous inputs have a written policy or a "flag, don't guess" rule
  - A private hold-out test set exists and is NOT in this spec
use_when: 要把整个项目交给一个编码工具独立完成、自己只写需求时用。按目标、限制、形态与交互、验收四部分写，需求编号且可测。评分权重写在前面，边界情况和不许瞎猜的规则写清楚。验收要能被一条命令或一张截图证伪。
keywords:
  - 需求规格
  - 需求文档
  - 验收标准
  - 编号需求
  - 编码工具
  - spec
  - requirements
  - acceptance criteria
  - PRD
related:
  - fix-list/fix-list
  - coding-task/agent-build-loop
license: CC-BY-NC-SA-4.0
---
Create a public repository {{REPO_NAME}} (MIT, with LICENSE) and build "{{PRODUCT}}". Review criteria: {{SCORING}}. Write docs/architecture.md first and implement exactly that, in small commits; end every commit message with `{{COMMIT_TRAILER}}`. If something is unclear, decide according to this spec and keep going; do not stop to ask.

## 1. Goal
For: {{USERS}}
Example: {{EXAMPLE}}

## 2. Limits
1. Stack: {{STACK}}.
2. Layers with one-way dependencies: `src/domain` (pure functions; no DOM, storage or global clock; "now" is a parameter) → `src/app` (store, use cases) → `src/ui`. `src/infra` holds storage, crypto and platform adapters, injected from `main.js`. Enforce with a static test.
3. Core module `{{CORE_MODULE}}` must handle:
{{INPUT_FORMS}}
   - Policy for ambiguous cases: {{POLICY}}
   - Every result carries a confidence that reflects whether parsing was complete. When unsure (missing field, range or approximate value, partial input), return an issue for the user to fix. Never guess silently.
4. Platform features (speech, notifications, camera) degrade gracefully: switch only on a real error event, offer "try again", and never leave a button that does nothing.
5. Security: CSP without unsafe-inline/unsafe-eval; no innerHTML, eval or new Function; central input validation (length, charset); local data has a schema version, migrations and safe fallback on corruption; CSV export guards formula injection; encrypted backups use PBKDF2-SHA256 ≥ 200,000 iterations + AES-GCM, and import enforces the same minimum, a size cap, a parameter allow-list, prototype-pollution checks and full structure validation after decrypting. Write SECURITY.md with a threat model.
6. Accessibility: body text ≥ 20px, buttons ≥ 56px tall, full keyboard use, visible focus (≥ 3px), aria-live for results, a real high-contrast mode, never colour alone.

## 3. Screens and interaction
{{SCREENS}}
First run: a 3-step onboarding card and one-click sample data (dates in local time). Offline-capable PWA: manifest, icons, a versioned service worker that precaches every startup module and has an update path.

## 4. Acceptance
1. {{TEST_FLOOR}}, covering every input category above, multi-item input, boundaries, errors and false-positive guards.
2. Static tests enforce the layering, the banned APIs and the CSP; a test checks the precache list covers all static imports.
3. Browser run at 1280px and 375px: load sample data, complete the core flow, export a backup. 0 console errors, 0 404s, 0 CSP violations. Screenshots in docs/screenshots/.
4. README (who it is for, features, screenshots, one-command run, structure, test results, limits, AI assistance), docs/architecture.md with a diagram, docs/testing.md, SECURITY.md.
5. When done, check every item in this section, paste the full test summary, push, and list the commits.

---
Before sending (for the spec author):
- Replace adjectives with numbers.
- Keep a hold-out test set the tool never sees; describe input categories here, never the hold-out sentences.
