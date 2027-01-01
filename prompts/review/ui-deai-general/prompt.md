---
id: review/ui-deai-general
title: UI 去 AI 味打法：诊断、定方向、排版与适老化验收
description: 诊断并去掉生成式界面的「AI 味」：两批默认特征清单、两遍法先定方向、Refactoring UI 层级、中文排版（clreq）、适老化硬指标（工信部规范+WCAG）、从产品世界取材，附验收标准和出处。
version: 1.0.0
label: production
type: review
tags:
  - ui
  - design
  - frontend
  - accessibility
  - typography
  - zh
lang: zh
models:
  - any
visibility: public
edition: general
variables:
  - name: PAGE
    desc: 要改版的页面或产品（一句话说明它是什么、给谁用）
    required: true
  - name: AUDIENCE
    desc: 主要使用人群
    default: 普通用户（如涉及老人，E 节适老化指标为硬性要求）
acceptance:
  - 新旧版并排截图不看标题也能一眼分出，至少 3 个诊断项由命中变未命中
  - 灰度截图层级清楚，每屏只有一个实心主按钮
  - 375px 宽下正文 ≥18px、点击区 ≥48px、对比度达标，200% 放大不溢出
use_when: 生成式工具做出来的网页或界面一眼看着像 AI 做的、想改得像真人设计时用。先按两批默认特征清单诊断，再用两遍法定方向。按 Refactoring UI 理层级，中文排版参照 clreq，给老年用户的还要过适老化硬指标。附验收标准和出处。
keywords:
  - UI
  - 界面
  - 去AI味
  - 网页设计
  - 排版
  - 适老化
  - 改版
  - 前端
  - design
  - redesign
  - typography
  - accessibility
related:
  - coding-task/aigc-contest-entry-general
license: CC-BY-NC-SA-4.0
---
请按下面的「UI 去 AI 味打法」改版 {{PAGE}}（使用人群：{{AUDIENCE}}）。先按 A 逐条诊断并列出命中项，再按 B 写方向 token、出 2–3 个刻意不同的方向给我选，选定后按 C–F 改，最后按 G 验收并附新旧并排截图。只写实测到的结果，没测的写「未验」。


每条后面括号是出处，链接见文末。用法：改版前按「A 诊断」逐条打勾找问题，按「B–F」给出具体改法，按「G」验收。

## 0. 核心判断（为什么小改看不出区别）
- AI 味不是某一个元素，而是**一堆默认值同时出现**：8,341 个站的统计里，最“像 AI”的那批中位数有 12 个特征，最不像的只有 2 个（antiwebslop）。只改一两处（换个字距、挪个按钮），整体观感不变。
- 去掉第一批默认值后，模型会**滑向第二批默认值**（capitalandcompute；codexdesign「second wave」）：奶油底+衬线+赤陶色、全大写眉标、01/02/03、发丝线报纸风、每节淡入。这批同样是 AI 味（Anthropic frontend-design 第 1、3、5 条）。
- 真正的解法是**从产品自己的世界取材**，不是从“禁用清单”里挑剩下的（Anthropic frontend-design「Ground your designs in the subject matter」；codexdesign）。

## A. 诊断清单（逐条查，命中越多越像 AI）
1. 默认字体/单一字重：全站一个无衬线、两三档字号，标题和正文只差大小（antiwebslop：头号特征，占 57%）。
2. 所有块同一圆角、同一描边或同一阴影（「SaaS 卡片套件」，Anthropic 第 4 条；codexdesign）。
3. 一排等宽等高的三张卡（图标+两字标题+一句话）（uxskill；codexdesign）。
4. 居中 hero + 一句副标 + 主按钮 + 三步 1/2/3（antiwebslop：1-2-3 步骤 20%）。
5. 每节结构一样：粗线 → 标题 → 列表，节距相同，页面没有节奏（codexdesign「Uniform rhythm」）。
6. 标题上方的小眉标、中点连接的元信息「A · B · C」、按钮后缀「→」（Anthropic 第 5 条）。
7. 通用图标/emoji/Lucide 线性图标代替真实内容（lookjar：95% 用 Lucide）。
8. 暖奶油底 + 近黑字 + 单一强调色（Anthropic 第 1、2 条）。
9. 每节淡入动画、每张卡 hover 动效（Anthropic「Motion」）。
10. 卖点腔文案：一站式、守护、一键、完全免费、超大字（Anthropic「writing」；codexdesign filler copy）。
11. 缺分享卡片/描述/自定义 favicon（antiwebslop：29%，不算 AI 特征但是第一印象）。

## B. 先定方向，再动代码（两遍法）
- 写一份紧凑的 token：4–6 个**有名字有用途**的颜色、字体角色、版式概念（一句话 + ASCII 线框）、对齐方式、3 条“本产品独有”的原则（Anthropic「Work in two passes」）。
- 计划写完先自查：同类题目换个模型会不会也得出它？会就改，并写下改了什么（Anthropic）。
- 一次出 2–3 个**刻意不同**的方向放在一起比，生成感最重的那个一眼就能看出来（codexdesign「Ask for directions that differ」「Compare before you ship」）。
- 胆子只花在一个地方：一个让人记住的元素，其余安静克制；出门前摘掉一件饰品（Anthropic「Restraint」）。

## C. 层级（Refactoring UI）
- 不是所有元素都平等：先定主/次/三级，**用字重和颜色**拉层级，不要只靠字号（Refactoring UI「Hierarchy」；Medium 7 tips #1）。
- 强调靠“弱化别人”：要突出主按钮，先把其他按钮降级成文字链（Refactoring UI「De-emphasize to emphasize」）。
- 按钮三级：主＝实心高对比；次＝清楚但不抢；三级＝能发现但不显眼。危险操作不必又大又红，放到二次确认里再红（Refactoring UI 按钮层级）。
- 标签是最后手段：能用格式说明的数据就别加「称呼：」之类标签（Refactoring UI「Labels are a last resort」）。
- 少用边框：用背景色差、留白或位移区分块（Refactoring UI「Use fewer borders」）。
- 先在灰度里把层级做对，颜色只当放大器（tremoloo 摘要）。
- 间距用刻度（4/8/12/16/24/32/48/64），组间距 > 组内距；相邻刻度至少差 25%（signaltobuild 摘要；Refactoring UI「Limit your choices」）。
- 阴影只给真正浮起来的东西，模拟单一光源（Refactoring UI「Depth」）。

## D. 中文排版（clreq 等）
- 正文行高 1.5–2.0，超过 2.0 无益；长文 1.7–1.8 常用；标题 1.2–1.35（W3C clreq §7.1.1 第5款；jerrylib；scriptwalker）。
- 每行 30–40 字为宜，横排正文不超过 48 字（scriptwalker；sofish typo.css 引 clreq）。
- 中文是方块“格”：缩进、行长、标题尽量是正文字号整数倍，用 em/rem（Monotype 讲座）。
- 相邻标点挤压到 1.5 字宽，行首行尾标点去掉半格空白：`text-spacing-trim: trim-start`（Chromium 支持，其他浏览器降级无害）（clreq §6.3；scriptwalker）。
- 中西文之间约 0.25em：`text-autospace: normal`，同时手写内容不要混用有无空格（scriptwalker；Monotype）。
- 断行：`line-break: strict; word-break: normal`，标点不落行首；标题 `text-wrap: balance`，正文 `text-wrap: pretty`；短语按语义断行，关键词组不拆（scriptwalker；SCIE 009-2022 6.1.1c）。
- 不用假粗体：系统中文字体常只有 Regular/Medium/Semibold/Bold，层级用真字重 + 字号 + 颜色（scriptwalker）。
- 适老场景应使用无衬线（黑体/苹方/雅黑），避免宋体楷体（SCIE 009-2022 6.1.1a）。

## E. 适老化硬指标（工信部规范 + WCAG）
- 移动网页至少提供一种 ≥18px 大字；适老页面主要文字 ≥18pt（工信部网站规范 1.2.3；APP 规范 1.1）。
- 对比度 ≥4.5:1；大字（>18pt）≥3:1；关键文字建议 ≥7:1（APP 规范 1.3；T/ISC 0007 5.1.3 第2款）。
- 适老页面主要点击区 ≥60×60，其余 ≥44×44（APP 规范 2.1）；建议全局 ≥48、主按钮 ≥64。
- 行距 ≥1.3 倍、段距大于行距 1.3 倍（APP 规范 1.2）；评测体系建议适老页行距 200%、版块间距 ≥20px（isc 评测体系）。
- 颜色不能是唯一提示手段（错误要有文字）（APP 规范 1.4）。
- 扁平：避免阴影、透视、复杂纹理（网站规范 1.2.1）——**材质感必须克制**：可用纯色色块、裁切线、穿孔、印章框、细噪点≤2% 这类“印刷物语言”，不能用拟物渐变和大阴影。
- 焦点状态明显（网站规范 1.2.4）；无广告、无诱导按键（2.4）。
- 不设倒计时、不用复杂手势、不要隐藏内容/tab（woshipm 案例；isc 评测体系“不应出现 tab 页和隐藏内容”）。
- 文字放大到 200% 不丢内容（T/ISC 0007 5.1.3 第3款；WCAG 1.4.4）。

## F. 真实世界参照（从产品世界取材）
- 12306 爱心版：大字、面性图标替代线性图标、渐变改纯色、只留核心功能 + 一键电话（woshipm；IT之家）。
- 支付宝长辈模式：砍功能、去营销弹窗、客服电话直达（雷峰网）。
- 黄手环/防走失卡：亮黄色是“需要帮助”的公共识别色；手环侧面插信息卡，正面写「微信扫描找家人」「电话联系我家人」——一句动作 + 一个号码（宁波晚报；中国人口福利基金会）。
- 无锡「防走失爱心码」胸牌：公交卡大小，顶部一行名称、下方「扫一扫助我回家」（无锡日报）。
- 寻失志愿者的「寻失图」：上方机构名、中间照片、下方外貌/年龄/穿着 + 联系人 + 二维码，“不考究但统一规范”（潮州市政府转新华社）。
- 寻人启事范式：标题 → 照片 → 外貌特征 → 走失时间地点 → 可能去处 → 联系方式（xunqinxunren）。
→ 可借的“物”：手环插卡、行李吊牌（穿孔+棉绳）、医院腕带（窄条+条码区）、胶装登记簿（装订孔、手写格）、告示纸（四角胶带/图钉）、印章框、裁切线、打孔。

## G. 验收
- 新旧版并排截图，**不看标题也能一眼分出来**；三个以上 A 清单项从“命中”变“未命中”。
- 灰度截图层级仍清楚。
- 每屏只有一个实心主按钮。
- 375px 宽：正文 ≥18px、行高 ≥1.6、点击区 ≥48px、文字对比 ≥7:1（正文）/≥4.5:1（辅助）。
- 200% 放大、iOS 动态字体、微信内置浏览器下不溢出不遮挡。
- `prefers-reduced-motion` 关掉所有非必要动效。

## 来源
- Anthropic frontend-design skill：https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md
- Codex Design, AI UI design tells：https://codexdesign.io/guides/ai-ui-design-tells
- Anti Web Slop, 8,341 sites：https://antiwebslop.com/en/blog/what-gives-away-ai-generated-websites
- How to Fix AI Slop, Tell by Tell：https://capitalandcompute.net/blog/fix-ai-slop-design
- Lookjar 65 sites：https://lookjar.com/blog/website-looks-ai-generated
- uxskill, what is AI slop：https://uxskill.laithjunaidy.com/what-is-ai-slop.html
- Refactoring UI：https://refactoringui.com/ ；7 Practical Tips：https://medium.com/refactoring-ui/7-practical-tips-for-cheating-at-design-40c736799886 ；摘要：https://saglitz.com/design/refactoring-ui ，https://signaltobuild.com/en/knowledge/kb-d22c3cd5e279d1a4f9fc790325f5d73d
- W3C 中文排版需求 clreq：https://www.w3.org/TR/clreq
- 行高/字级依据整理：https://jerrylib.com/articles/20 ；繁中排版验收规格：https://scriptwalker.app/blog/traditional-chinese-web-typography-spec-2026 ；Monotype 中文网页字体讲座：https://cn.monotype-asia.com/resources/article/webfont-webinar-eric-2024-record-vol3
- 工信部《互联网网站适老化通用设计规范》：https://www.miit.gov.cn/jgsj/xgj/wjfb/art/2021/art_81e8b738d6b24ad6a04f7ecb3f4e0702.html
- 《移动互联网应用（APP）适老化通用设计规范》：http://wza.isc.org.cn/bztx/bzjd/mobile/index.html
- 适老化评测体系：http://wza.isc.org.cn/rzpt/ywzd/tx/20230310/1393.html ；T/ISC 0007-2021：http://wza.isc.org.cn/bztx/bzjd/wgf/index.html
- SCIE 009-2022 城市运行公共服务适老化界面设计规范（PDF，见搜索结果）
- 12306/支付宝适老化案例：https://www.woshipm.com/pd/5471185.html ，https://www.ithome.com/0/576/220.htm ，https://www.leiphone.com/category/industrynews/4EKqznei46IP5M5T.html
- 黄手环：https://www.cpwf.org.cn/content/71049 ，http://daily.cnnb.com.cn/nbwb/html/2015-03/31/content_849124.htm
- 防走失爱心码胸牌：https://www.wxrb.com/doc/2023/11/29/322027.shtml ；寻失图：https://www.chaozhou.gov.cn/zwgk/szfgz/smzhengj/bmdt/content/post_3674091.html ；寻人启事范式：https://www.xunqinxunren.com/news/509.html
