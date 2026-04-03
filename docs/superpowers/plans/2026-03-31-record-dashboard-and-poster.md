# 战绩看板与分享海报升级 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为战绩页补齐云端数据看板，并把分享海报升级成更完整的竖版战绩海报。

**Architecture:** 保持现有本地战绩缓存兜底，新增 `battleProfile` 聚合接口输出洞察摘要。前端 `record` 页面分离“战绩同步”和“洞察同步/展示”职责，海报 payload 在页面层组合后交给 canvas 绘制。

**Tech Stack:** 微信小程序页面逻辑、微信云函数、Node.js `node:test`

---

## Chunk 1: 云端洞察聚合

### Task 1: 为 battleProfile 写洞察聚合失败测试

**Files:**
- Modify: `tests/battleProfile.test.js`
- Test: `tests/battleProfile.test.js`

- [ ] **Step 1: Write the failing test**
- [ ] **Step 2: Run `node --test tests/battleProfile.test.js` and confirm the new dashboard test fails for missing behavior**
- [ ] **Step 3: Implement the minimal aggregation code in `cloudfunctions/battleProfile/index.js`**
- [ ] **Step 4: Re-run `node --test tests/battleProfile.test.js` and confirm it passes**

### Task 2: 补齐 battleProfile 的 dashboard 返回结构

**Files:**
- Modify: `cloudfunctions/battleProfile/index.js`
- Test: `tests/battleProfile.test.js`

- [ ] **Step 1: Add a `getBattleDashboard` action returning `{ stats, history, analytics }`**
- [ ] **Step 2: Ensure empty history and empty events still produce a 7-day trend array and default favorites**
- [ ] **Step 3: Re-run the focused cloud-function tests**

## Chunk 2: 战绩页洞察展示

### Task 3: 为 record 页面新增洞察数据失败测试

**Files:**
- Modify: `tests/record.test.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: Add failing tests for syncing dashboard analytics and building richer poster payload**
- [ ] **Step 2: Run `node --test tests/record.test.js` and confirm the new assertions fail**
- [ ] **Step 3: Implement the minimal page logic in `miniprogram/pages/record/record.js`**
- [ ] **Step 4: Re-run `node --test tests/record.test.js` and confirm it passes**

### Task 4: 补齐战绩页看板 UI

**Files:**
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/record/record.wxss`

- [ ] **Step 1: Add an analytics dashboard section with metrics, favorite tags, and a 7-day trend strip**
- [ ] **Step 2: Style the new section to match the existing refreshed record page**
- [ ] **Step 3: Re-run focused tests if any markup/content assertions are added**

## Chunk 3: 海报视觉升级与总验证

### Task 5: 升级海报 payload 与 canvas 绘制

**Files:**
- Modify: `miniprogram/pages/record/record.js`
- Test: `tests/record.test.js`

- [ ] **Step 1: Expand the share payload with subheading, tags, and analytics highlights**
- [ ] **Step 2: Update `drawShareCard` to render a more complete poster hierarchy**
- [ ] **Step 3: Keep poster generation analytics intact and re-run the poster test**

### Task 6: 全量验证

**Files:**
- Verify only

- [ ] **Step 1: Run `node --test tests/battleProfile.test.js tests/record.test.js`**
- [ ] **Step 2: Run `node --test`**
- [ ] **Step 3: Run `node --check miniprogram/pages/record/record.js`**
- [ ] **Step 4: Run `node --check cloudfunctions/battleProfile/index.js`**
