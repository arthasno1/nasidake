# QuotaPane 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/QuotaPane.vue`
- 职责：场外额度面板：纳指/标普额度分段切换、10 列可排序额度表与底部汇总。

## 结构（对应原站 DOM id / class）
`#paneQuota.qpanel`：`.qhead`（`#qSeg` 两个 `.vchip`）、吸顶表头 `#qHeadWrap`、`.tblwrap > table > #qbody`、`#qFoot`。

## 状态与数据
数据源 `OTC(17)` / `SPOTC(6)`，统计叠加 `market.stat`；额度暂停规则 `limPaused/limVal`；排序 `qSortVal`（同额度按收益降序）。

## 交互行为
分段切换重置排序（lim 降序）；表头点击排序（`ui.qKey/qDir`）；表体横向滚动同步 `#qHeadWrap.scrollLeft`。

## 样式与依赖
首列 sticky left，min-width 由 CSS 控制；额度列 `.lim.na` 灰色。
