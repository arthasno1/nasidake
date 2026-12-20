# CompareSheet 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/CompareSheet.vue`
- 职责：收益对比抽屉：纳指 / 标普500 对应的场内+场外基金区间收益对比。

## 结构（对应原站 DOM id / class）
`#cmpSheet`：`.cmp-headrow`（`#cmpSub`、`#cmpClose`）、`#cmpSwitch`（两个 `.csw`）、`#cmpBody`（`table.rktbl.cmptbl` 6 列：基金+近1/2/3/5/10年，`#cmpList`、`#cmpNote`）。

## 状态与数据
`market.cmp`：mode、rows（`cmpUniverse`：自选场内 + 场外额度对应基金）、vals（`FundMNPeriodIncrease` 结果，缓存 `fund_cmp_ret_v1_<date>`）、sortKey/sortDir。

## 交互行为
分段切换 `cmpLoadMode` 并回滚滚动；表头点击排序（默认近3年降序，同列反向）；副标题实时统计已加载/待加载；失败或未加载显示 `…` / `—`。

## 样式与依赖
表格宽 `--pw × 1.373334`（30% 行名 + 5 等分列），行首标签 `.ctag.ex/.lof/.otc` 配色；错误/缺失灰字。
