# 战绩页简化回退 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将战绩页回退到更简洁的视觉结构，只保留基础战绩、战绩等级、成就徽章，并新增完整历史战绩列表。

**Architecture:** 保留 `record.js` 的本地/云端数据来源和分享能力，但减少页面渲染模块。通过测试先锁定“完整历史列表”和“移除复杂看板”的行为，再最小化修改模板、样式和海报文案。

**Tech Stack:** 微信小程序 WXML/WXSS/JS，Node.js `node:test`

---

## Chunk 1: 测试收口

### Task 1: 写失败测试锁定简洁版页面

**Files:**
- Modify: `tests/record.test.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: 为完整历史列表添加失败测试**
- [ ] **Step 2: 为移除 analytics/trend/highlight 结构添加失败测试**
- [ ] **Step 3: 运行 `node --test tests/record.test.js` 并确认失败**

## Chunk 2: 页面回退

### Task 2: 精简 record 页面数据输出

**Files:**
- Modify: `miniprogram/pages/record/record.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: 将最近三场改为完整历史列表**
- [ ] **Step 2: 简化分享海报 payload 到基础战绩内容**
- [ ] **Step 3: 运行 `node --test tests/record.test.js`**

### Task 3: 回退模板和样式

**Files:**
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/record/record.wxss`

- [ ] **Step 1: 删除 highlight/analytics/trend 模块**
- [ ] **Step 2: 新增完整历史战绩列表模块**
- [ ] **Step 3: 将操作区收敛为单个主按钮**
- [ ] **Step 4: 运行 `node --test tests/record.test.js`**

## Chunk 3: 总验证

### Task 4: 跑回归验证

**Files:**
- Verify only

- [ ] **Step 1: 运行 `node --test tests/record.test.js`**
- [ ] **Step 2: 运行 `node --test`**
- [ ] **Step 3: 运行 `node --check miniprogram/pages/record/record.js`**
