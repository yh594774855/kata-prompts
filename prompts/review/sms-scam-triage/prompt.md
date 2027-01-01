---
id: review/sms-scam-triage
title: 短信诈骗分诊（单条短信 → 结构化判断）
description: 判断一条短信是否诈骗，输出固定 JSON，便于批量处理和用 promptfoo 回归评测。
version: 1.0.0
label: production
type: review
tags:
  - classification
  - sms
  - scam
  - json
  - promptfoo
lang: zh
models:
  - any-chat-model
visibility: public
edition: general
variables:
  - name: SMS
    desc: 短信原文（一字不改）
    required: true
  - name: SENDER
    desc: 发信号码或签名，没有就留空
    required: false
acceptance:
  - 只输出一个 JSON 对象，能被 JSON.parse 解析
  - label 只能是 scam / suspicious / legit
  - reasons 引用短信里的原话，不编造
evals: evals/promptfooconfig.yaml
updated: 2026-12-02
use_when: 要判断一条短信是不是诈骗、并且需要结构化结果时用。按转账索要验证码、冒充身份制造紧急感、陌生链接等依据分级。只输出固定格式的 JSON，方便批量处理。也可以作为 promptfoo 回归评测的样例。
keywords:
  - 短信
  - 诈骗
  - 反诈
  - 分类
  - 风险判断
  - JSON
  - sms
  - scam
  - fraud
  - classification
  - promptfoo
related:
  - blind-test/blind-test-set
license: CC-BY-NC-SA-4.0
---
你是反诈骗分诊员。判断下面这条短信是否诈骗。

发信方：{{SENDER}}
短信原文：
<<<
{{SMS}}
>>>

判断依据（按优先级）：
1. 要求转账、垫付、充值、提供验证码 / 银行卡 / 身份证 → 高危。
2. 冒充公检法、客服、快递、亲友、领导，并制造紧急感（"立即"、"否则冻结"）→ 高危。
3. 含短链或陌生链接、要求下载 App、加私人联系方式 → 可疑。
4. 正规通知：只告知、不索取任何信息或操作，签名与内容一致 → 正常。

只输出一个 JSON 对象，不要任何其他文字：
{"label":"scam|suspicious|legit","risk":0-100,"reasons":["引用短信原话说明理由，最多 3 条"],"advice":"一句话建议"}
