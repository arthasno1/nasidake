# AppHeader 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/AppHeader.vue`
- 职责：sticky 顶栏：标题、指数胶囊、连接状态、5 个主标签、meta 信息、分类 chips。

## 结构（对应原站 DOM id / class）
`header > .wrap`：`.hd`（h1、`#idxRow` 3 个 `.ix`、`#statusBox`）、`.tabs#tabBar`、`.meta`（`#quoteTime`、`#countTxt`、`#resetTxt`）、`.bar#catBar`。

## 状态与数据
数据来自 `market.idx / market.fut / market.status / ui.tab / market.filter / market.cat`；meta 由 `metaTexts()` 计算（quota 显示「额度日期 + 共 17/6 只」，val 显示「估值 / 近10年」）。

## 交互行为
指数胶囊点击 `openIdx(key)`；标签点击 `switchTab`；chip 点击设置 filter；恢复默认弹确认框后 `resetDefaultList()`；h1 连点 3 次切换 `ui.ownerStatsOn`。

## 样式与依赖
max-width 620px 居中；≤430px 头部换行；指数红涨绿跌（`.up/.dn/.fl`）。
