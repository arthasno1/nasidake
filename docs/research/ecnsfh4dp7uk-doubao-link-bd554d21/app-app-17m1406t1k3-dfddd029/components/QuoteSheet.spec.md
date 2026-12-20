# QuoteSheet 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/QuoteSheet.vue`
- 职责：基金行情详情底部抽屉。

## 结构（对应原站 DOM id / class）
`#qsheet`：头部 `#qTitle`（v-html）/`#qSub`/`#qClose`；`.qpricebar`（`#qPrice` 最新价+涨跌幅、`#qDel` 删除/加入自选）；`#qTrack` 跟踪指数与期货；`.qhist`（`#sLast/#sPct/#sLo/#sHi` 四格统计、`.chartbox` 内 `#hc` canvas + `#tip`、`#hNote`）；`.qhold`（`#qHoldMode`、`#qHoldPeriod`、`#qHoldList` 十大重仓）。

## 状态与数据
`market.quoteFocus`（code、inWatch、histPts、histState、holdings）；`market.qHold` 缓存重仓；历史溢价由 `loadSeries`（pingzhongdata 净值 + 腾讯日 K 不复权收盘，近 120 日）生成；跟踪指数取 `market.idx` 与 `market.fut`。

## 交互行为
打开后 `loadQuoteHist` + `loadQuoteHoldings`；canvas 悬停鼠标显示十字线+tip，触摸横向拖动 `preventDefault`，纵向滑动放行；删除自选弹确认框；加入自选写入 watch/cat、poll、loadFees；关闭按钮 `closeQuote()`；resize 重绘。

## 样式与依赖
抽屉 max-height 88vh，`.sh-bd` 内部滚动；canvas 高度 170；`.qdel.qadd` 蓝色样式；红涨绿跌。
