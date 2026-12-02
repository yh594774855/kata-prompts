---
id: research/deep-research-report
title: Deep research report (conclusion first, evidence table, unverified section)
description: A structured research brief. It puts the answer first, then a comparison table where every cell carries a source link, then the method and the open questions, and keeps unverified claims in their own clearly marked section.
version: 1.0.0
label: production
type: research
tags:
  - research
  - report
  - sources
  - comparison
lang: en
models:
  - any
visibility: public
edition: general
variables:
  - name: QUESTION
    desc: The decision or question the report must answer
    required: true
  - name: AUDIENCE
    desc: Who reads it and what they will do with it
    required: true
  - name: OPTIONS
    desc: Candidates to compare (or "find the top N")
    required: true
  - name: CRITERIA
    desc: Comparison columns, in priority order, with any hard filters
    required: true
  - name: SCOPE
    desc: Time window, region, price cap, language and similar limits
    default: current as of today; primary sources preferred
  - name: SOURCE_RULES
    default: official docs, pricing pages, changelogs and primary data first; forums only as leads; open every page you cite
  - name: LENGTH
    default: 1–2 pages plus the table
  - name: OUT_FILE
    desc: Where to write the report
    default: report.md
acceptance:
  - First section answers the question in 3 lines or fewer
  - Every table cell that states a fact has a link or a "not found"
  - Unverified claims are only in the Unverified section
license: CC-BY-NC-SA-4.0
---
Research question: {{QUESTION}}
Reader: {{AUDIENCE}}
Candidates: {{OPTIONS}}
Compare on (priority order; hard filters first): {{CRITERIA}}
Scope: {{SCOPE}}
Sources: {{SOURCE_RULES}}

Method:
1. List what would change the conclusion. Search until those facts are found and confirmed by two independent sources, or shown to be unknowable. Then stop.
2. Open every page you cite. A search snippet is not a source. Record the URL and the date you checked it.
3. Apply hard filters first. Candidates that fail them go in one "excluded" line with the reason.
4. Note publish dates against event dates; prefer the newest primary source when sources disagree, and say so.

Write {{OUT_FILE}} ({{LENGTH}}) with exactly these sections:

## 1. Conclusion
The answer in ≤ 3 lines: the pick, the runner-up, and the single biggest reason. If it depends on something the reader must decide, name it.

## 2. Comparison
| Candidate | criterion 1 | criterion 2 | … | Verdict |
Every factual cell ends with a link `[src](url)` or says "not found". Units and currency in the header. Best value in each column in bold.

## 3. Why
3–6 bullets tying the table to the conclusion, including the strongest argument against the pick.

## 4. Excluded
One line per excluded candidate and the filter it failed.

## 5. Unverified
Claims that matter but rest on one source, a forum post, an old page or your inference, each marked with what would verify it. Nothing here may appear in sections 1–3 as fact.

## 6. Method and limits
Sources checked (count, types), date range, what you could not access, and assumptions.

Rules: no invented numbers; say "unknown" plainly; keep quotes short; no affiliate or tracking links.
