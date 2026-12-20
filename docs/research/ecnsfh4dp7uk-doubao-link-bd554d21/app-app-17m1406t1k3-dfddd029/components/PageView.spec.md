# PageView 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/PageView.vue`
- 职责：页面装配入口，路由 `/` 懒加载。

## 结构（对应原站 DOM id / class）
AppHeader → `.wrap.main`（StaticPane×2、PremPane、QuotaPane、ValPane、ConfirmDlg、LpMenu、AlertSheet、CompareSheet、RankSheet、AlertDlg、#mask、IndexSheet、QuoteSheet）→ Toast、OwnerStats。

## 状态与数据
挂载时 `initMarket()`：加载缓存/自选/提醒，注册行情钩子，启动 5 秒轮询；监听 window / visualViewport resize 写 `--hh / --app-h / --th / --qh`；tab 切换后 nextTick 重新测量。

## 交互行为
`#mask` 点击按优先级关闭 q → idx → alert → rank → cmp；全局拦截 contextmenu/selectstart/dragstart（INPUT/TEXTAREA/IMG/.fanq 例外）。

## 样式与依赖
沿用原站全局样式（main.css），容器 `.wrap.main` 为 flex 列布局。
