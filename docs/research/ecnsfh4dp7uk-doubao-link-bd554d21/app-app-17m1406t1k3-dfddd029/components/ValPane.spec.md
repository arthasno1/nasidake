# ValPane 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/ValPane.vue`
- 职责：市场情绪面板：纳指100 / 标普500 估值双轴 SVG 走势图，以及恐慌指数（VIX）卡片。

## 结构（对应原站 DOM id / class）
`#paneVal`：`#vSeg` 三分段；`#vboxNdx`/`#vboxSp`（标题+hint、指标卡、进度条、图例 `.lg`、`.cw` 内 `svg#n_chart/#s_chart` 与 `.tip`）；`#vboxVol`（`.vhero`、`#vixCard`：`#vix_px/#vix_chg`、`#vix_bar` 七档 `.segbar`、`#vix_spark` canvas、`#vix_hi/avg/lo`、`#vix_pctb` 进度条、`#vix_foot`、`.vtip`）。

## 状态与数据
估值数据 `market.val.ndx/sp`（点位/PE/温度/时间/序列）；VIX 来自 `volView` + `market.volLive` / `volSeries`，`F.volSegmentIndex` 求当前档，`fillVolStats` 求近一年统计。

## 交互行为
分段点击 `showVal(kind)`；SVG 图 mousemove/touchmove 显示十字线与 tip（`hoverIdx`），离开隐藏；VIX canvas 随容器宽度重绘并支持指针查看；窗口 resize 重绘。

## 样式与依赖
沿用原站 `.vcard/.vrow/.vtbar/.segbar/.spk/.pctb` 样式；涨跌红绿；图表配色 #2f6feb / #e8a33d。
