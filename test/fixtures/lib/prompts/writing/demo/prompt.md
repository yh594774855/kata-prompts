---
id: writing/demo
title: Demo prompt
version: 1.2.0
type: writing
visibility: public
tags: [demo]
use_when: 需要就某个主题写一篇演示文章时用。它会先打招呼，再把文章写到指定目录。用于测试渲染器和目录。
keywords: [演示, 文章, demo, article]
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
