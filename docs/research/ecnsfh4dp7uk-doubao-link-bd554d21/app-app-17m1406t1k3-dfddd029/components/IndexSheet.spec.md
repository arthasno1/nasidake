# IndexSheet 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/IndexSheet.vue`
- 职责：指数分时抽屉（指数 + 期货 + 重仓 + 相关资讯抽屉）。

## 结构（对应原站 DOM id / class）
`#ixsheet`：头部 `#ixTitle/#ixSub/#ixClose`；两个 `.ixgrp`（`#ixLbA/#ixLbB`、`#ixNewsBtn`、`#ixLastA/#ixPctA/#ixLastB/#ixPctB`）；`#ixHold`（`#ixHoldMode/#ixHoldPeriod/#ixHoldList`）；`#ixNote`。另含 `#ixNewsMask` 与 `#ixNewsSheet`（`#ixNewsSub`、`#ixNewsClose`、`#ixNList` 链接列表）。

## 状态与数据
`ui.ixKind` 选配置（`IXC`：纳斯达克100/标普500/道琼斯，资讯关键词与期货合约）；`market.ixSpot` 指数与期货最新价/涨跌；`market.holdData` 来自对应 ETF 重仓接口 `IX_HOLD_CODE`；`market.ixNews` 来自东财搜索 JSONP（6 条，标题去标签、链接安全校验）。

## 交互行为
打开 `openIdx` 后每 5 秒刷新指数/期货（usMinute + 新浪期货 minLine）；点「资讯」打开子抽屉（独立遮罩 z70）；关闭 `closeIdx` 清定时器；重仓股点击无跳转、显示涨跌幅。

## 样式与依赖
抽屉样式 `.sh-hd/.sh-bd`；`.ixgh .ixnewsbtn` 蓝色小胶囊；`#ixNewsSheet` 位于上层（z 71）；`.ixn` 资讯条目（标题 2 行截断 + 日期·来源）。
