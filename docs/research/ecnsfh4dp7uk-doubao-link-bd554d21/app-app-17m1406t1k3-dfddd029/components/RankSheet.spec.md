# RankSheet 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/RankSheet.vue`
- 职责：基金排行榜抽屉：全市场被动 ETF+LOF，15 列可排序，分页懒加载。

## 结构（对应原站 DOM id / class）
`#rkSheet`：`#rkSub`、`#rkClose`、`#rkBody`（`table.rktbl` 15 列，`#rkReset` 首列，表体 `#rkList`，`#rkMore` 加载更多按钮）。

## 状态与数据
`market.rank`：rows（被动基金过滤 `RKPASSIVE_SET` / 当日类型表）、q（腾讯实时行情缓存）、ten（近 10 年累计净值现算）、sortKey/sortDir/shown；列键 `RKCOLS`：price, chg, prem2, amt, Z, Y, 6Y, JN, 1N, 2N, 3N, 5N, 10Y, LN。

## 交互行为
表头排序（同列反向，默认 10Y 降序）；scroll 距底 260px 或点「加载更多」每次 +120 行；行点击 `rkPick`（关排行→合成行情→120ms 后开详情→腾讯单只补全）；打开时重置排序/滚动并检查缓存；resize 写 `--pw`。

## 样式与依赖
表格宽 `--pw × 2.485`，表头 sticky top、首列 sticky left；价格/涨跌/溢价/成交额/区间收益统一 rk 文本与颜色类（.up/.dn/.mut/.na）。
