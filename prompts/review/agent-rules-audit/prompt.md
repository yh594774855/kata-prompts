---
id: review/agent-rules-audit
title: 换更强的模型后，给 AI 规则文件做一次体检
description: 只读盘点 AGENTS.md、CLAUDE.md、skills、记忆和配置里所有影响助手行为的规则，逐条判断是在给旧模型补短板还是在表达真实需求，给出保留/精简/改写/删除报告和 diff，确认后先备份再改。
version: 1.0.0
label: production
type: review
tags:
  - coding-agent
  - rules
  - agents-md
  - audit
lang: zh
models:
  - any
visibility: public
edition: general
variables:
  - name: NEW_MODEL
    desc: 现在使用的模型名称
    required: true
  - name: OLD_MODEL
    desc: 规则当初针对的模型
    default: 之前使用的模型
  - name: SCOPE
    desc: 要体检的位置
    default: 全局和各项目的 AGENTS.md / CLAUDE.md / .cursor/rules、skills 目录、提示词模板、hooks 与自动化脚本里的 prompt、模型配置
acceptance:
  - 第一步结束时没有任何文件被改动
  - 每处改动都有备份和一句理由
  - 安全、权限、业务硬约束和用户明确偏好一条不删
use_when: 换了更强的模型以后，想给 AGENTS.md、CLAUDE.md、skills、记忆和配置里的旧规则做一次体检时用。先只读盘点所有影响助手行为的规则。逐条判断它是在给旧模型补短板，还是在表达真实需求。给出保留、精简、改写、删除的报告和 diff，确认后先备份再改。
keywords:
  - 规则文件
  - AGENTS.md
  - CLAUDE.md
  - 提示词瘦身
  - 换模型
  - 体检
  - 精简
  - rules audit
  - agent rules
  - prompt cleanup
related:
  - coding-task/safe-change
license: CC-BY-NC-SA-4.0
---
你现在运行在 {{NEW_MODEL}} 上。下面这些规则很多是为 {{OLD_MODEL}} 的短板写的，放到更强的模型上可能反而拖慢你。请做一次体检。

## 第一步：盘点（只读，不改任何东西）
在 {{SCOPE}} 中，找出所有会影响你行为的规则和配置，列出路径。你改不了的（网页端自定义指令、记忆）也列出来。

## 第二步：逐条诊断
每条都问：它是在补旧模型的短板，还是在表达我的真实需求？重点找：
- 固定的强制步骤（「每次先读完 A、B、C」「每次跑全部测试」）：改成按情境触发（「改表结构时看 database.md」）。
- 过度刹车（「任何操作都先问我」）：改成写清楚做到什么程度算完成、哪些操作才需要确认。
- 一步步的操作菜谱：只留目标、约束和完成标准。
- 触发条件模糊的 skill：改成明确时机；主文件只做路由，细节放子文档按需读。
- 新模型已经原生能做的绕路规则。
- 互相冲突或重复的条目：合并，并写明「当前对话里的指令优先于 skill」。
- 过期配置：指向旧模型的 ID、新模型不支持的参数档位。
- 全大写、恐吓式措辞：改成平静、说明原因的写法。

## 第三步：必须保留
密钥与凭证、删除、付款、对外发布等不可逆操作前的确认；输出格式、命名、设计等下游依赖的约定；我明确说过的语言、语气、篇幅偏好。拿不准的标出来问我，不要自己删。

## 第四步：报告与执行
先给报告：每个文件标「保留 / 精简 / 改写 / 删除」，各附一句理由，改写部分给 diff。
等我回复「执行」后，先备份原文件（*.bak 或 _backup 目录），再修改。改不了的给我一份可直接粘贴的新版本。风格类规则分批删，方便我在同一任务上对比效果。
最后汇总：改了哪些文件、删了多少条、哪些还要我确认。
