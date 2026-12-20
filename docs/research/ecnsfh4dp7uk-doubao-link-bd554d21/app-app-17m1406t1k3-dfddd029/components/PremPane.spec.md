# PremPane 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/PremPane.vue`
- 职责：场内溢价主面板：自选搜索/添加、对比/排行/提醒入口、17 列可排序实时行情表。

## 结构（对应原站 DOM id / class）
`#panePrem`：`.title.premhd`（`#addBtn`、`#codeInput`、`#sug`、`#cmpBtn`、`#rkBtn`、`#alBtn`）、吸顶独立表头 `#premHeadWrap`、`.tblwrap > table > #tbody`、`#premNote`。

## 状态与数据
行数据由 `market.watch / cat / quotes / fees / retPct / est / holds / stockQ` 计算：名称（escLink 高亮「联接」）、涨跌幅+现价、IOPV 溢价率、实时溢价率（`livePDetail`，含期货/汇率/估值口径 tooltip）、成交额、管托费、10 个区间收益（`returnVal`）、高点回撤（`retCalcDrawdown`）；提醒按钮 `alEnabled()` / `alHotMap()`。

## 交互行为
输入 220ms 防抖联想（`onSugInput`），下拉 mousedown 选中添加，回车/按钮批量添加；表头点击排序；表体横向滚动同步表头 scrollLeft；行点击 `openQuote`；行 pointerdown 520ms 长按打开菜单（移动 10px 取消）；pointerup/pointercancel 清理；contextmenu 禁用；ResizeObserver 更新 `--pw / --rh`。

## 样式与依赖
表格 min-width = `--pw × 2.76`；首列 sticky left；金额/收益红涨绿跌；`.premhd` sticky top `--hh`，表头 sticky top `calc(--hh + --rh)`。
