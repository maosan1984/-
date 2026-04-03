# 战绩页与分享海报 UI 精修 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 精修战绩页层级、移动端操作区和分享海报视觉表达，让页面更像正式战报。

**Architecture:** 保持现有数据流不变，只调整 `record` 页面模板、样式和分享海报的 payload/canvas 绘制层。通过测试锁住模板结构关键词和海报文案层级，避免 UI 精修破坏当前功能。

**Tech Stack:** 微信小程序 WXML/WXSS、页面 JS、Node.js `node:test`

---

## Chunk 1: 测试先行

### Task 1: 为页面结构和海报层级写失败测试

**Files:**
- Modify: `tests/record.test.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: Add a failing test for the denser mobile action layout and stronger module classes**
- [ ] **Step 2: Add a failing test for richer poster payload/headings**
- [ ] **Step 3: Run `node --test tests/record.test.js` and confirm the new assertions fail**

## Chunk 2: 页面与海报精修

### Task 2: 调整 record 页面逻辑与海报 payload

**Files:**
- Modify: `miniprogram/pages/record/record.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: Expand the poster payload with section headings and CTA copy**
- [ ] **Step 2: Update `drawShareCard` to render the refined hierarchy**
- [ ] **Step 3: Re-run `node --test tests/record.test.js`**

### Task 3: 调整 record 页面模板与样式

**Files:**
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/record/record.wxss`

- [ ] **Step 1: Tighten the hero area and action zone layout for mobile**
- [ ] **Step 2: Strengthen highlight/dashboard module presentation**
- [ ] **Step 3: Re-run the record-page tests**

## Chunk 3: 总验证

### Task 4: 跑全量验证

**Files:**
- Verify only

- [ ] **Step 1: Run `node --test tests/record.test.js`**
- [ ] **Step 2: Run `node --test`**
- [ ] **Step 3: Run `node --check miniprogram/pages/record/record.js`**
