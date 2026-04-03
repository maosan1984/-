# Miniapp UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the WeChat mini program UI so it feels intentional, cohesive, and modern while preserving the existing interaction flow.

**Architecture:** Introduce a shared visual language in `app.wxss`, then reshape each page's WXML structure and page-local WXSS to use the same spacing, color, and card system. Keep page JS changes minimal unless a view needs new metadata to support the revised layout.

**Tech Stack:** WeChat Mini Program (`wxml`, `wxss`, `js`), Tencent Cloud Development

---

## Chunk 1: Shared Visual Foundation

### Task 1: Add global design tokens

**Files:**
- Modify: `miniprogram/app.wxss`

- [ ] Define shared color, radius, spacing, and shadow tokens for the refreshed UI.
- [ ] Add reusable page shell, panel, badge, and button base styles.
- [ ] Keep compatibility with existing pages by preserving generic `.container` behavior where needed.

## Chunk 2: Entry and Setup Flow

### Task 2: Refresh the home page

**Files:**
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.wxss`

- [ ] Rebuild the hero section with stronger typography and a clearer primary action.
- [ ] Restyle category cards into a tighter, more editorial grid.
- [ ] Reframe stats and helper text as supporting panels instead of flat blocks.

### Task 3: Refresh role and mode selection

**Files:**
- Modify: `miniprogram/pages/role-select/role-select.wxml`
- Modify: `miniprogram/pages/role-select/role-select.wxss`
- Modify: `miniprogram/pages/mode-select/mode-select.wxml`
- Modify: `miniprogram/pages/mode-select/mode-select.wxss`

- [ ] Upgrade the header, section rhythm, and sticky footer treatment.
- [ ] Restyle selection cards with clearer hierarchy and stronger active states.
- [ ] Make the two setup pages feel like the same flow rather than separate templates.

## Chunk 3: Core Experience

### Task 4: Refresh the chat page

**Files:**
- Modify: `miniprogram/pages/chat/chat.wxml`
- Modify: `miniprogram/pages/chat/chat.wxss`

- [ ] Turn the top bar into a compact “battle HUD”.
- [ ] Improve message bubbles, opening tip cards, and action buttons for readability and personality.
- [ ] Tighten the input area so the main action stays visually dominant.

### Task 5: Refresh the record page

**Files:**
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/record/record.wxss`

- [ ] Rework the stats section into a more dashboard-like summary.
- [ ] Promote level and badge areas into stronger visual highlights.
- [ ] Keep the share button visually consistent with the rest of the app.

## Chunk 4: Verification

### Task 6: Run syntax and sanity checks

**Files:**
- Verify: `miniprogram/app.wxss`
- Verify: `miniprogram/pages/index/index.wxml`
- Verify: `miniprogram/pages/index/index.wxss`
- Verify: `miniprogram/pages/role-select/role-select.wxml`
- Verify: `miniprogram/pages/role-select/role-select.wxss`
- Verify: `miniprogram/pages/mode-select/mode-select.wxml`
- Verify: `miniprogram/pages/mode-select/mode-select.wxss`
- Verify: `miniprogram/pages/chat/chat.wxml`
- Verify: `miniprogram/pages/chat/chat.wxss`
- Verify: `miniprogram/pages/record/record.wxml`
- Verify: `miniprogram/pages/record/record.wxss`

- [ ] Run `node --check` on any touched page JS files.
- [ ] Re-open the edited WXML/WXSS files to spot malformed tags or class mismatches.
- [ ] Summarize the final visual direction and any follow-up that needs the WeChat DevTools preview.
