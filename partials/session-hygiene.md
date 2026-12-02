---
title: Coding-agent session hygiene
variables:
  - name: PROGRESS_FILE
    default: PROGRESS.md
---
Session hygiene:
- Commit after each verified group, with the acceptance numbers in the message.
- Keep {{PROGRESS_FILE}} current: what exists, how to test, results vs target, open items, next step. A brand-new session must be able to resume from {{PROGRESS_FILE}} + `git log` alone.
- Stay lean: read files in pieces, keep command output short, look at images only as small copies.
- End each pass with: what changed, test results, counts vs target, HEAD sha.
