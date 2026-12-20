# AlertDlg 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/AlertDlg.vue`
- 职责：溢价提醒命中弹窗。

## 结构（对应原站 DOM id / class）
`#alDlg.dlg > .dlgbox`：`#alDlgT` 标题、`#alDlgD`（v-html 拼接多行）、`#alDlgOk`「知道了」。

## 状态与数据
`ui.alDlgOpen / alDlgTitle / alDlgLines`，由 `checkAlerts()` 在每次行情更新后填充（同条件 5 分钟冷却）。

## 交互行为
点「知道了」关闭。

## 样式与依赖
复用 `.dlg` 样式，行间 `<br>`，小字注释 11px 灰色。
