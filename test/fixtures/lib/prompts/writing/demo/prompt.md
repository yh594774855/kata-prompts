---
id: writing/demo
title: Demo prompt
version: 1.2.0
type: writing
visibility: public
tags: [demo]
includes: [partials/greet]
variables:
  - name: TOPIC
    required: true
  - name: DIR
    default: "/tmp/{{TOPIC}}"
  - name: NOTE
    required: false
---
{{> partials/greet}}
Write about {{TOPIC}} into {{DIR}}. {{NOTE}} Literal \{{TOPIC}}.
## Lessons
{{lessons:top 2}}
