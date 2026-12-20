# ConfirmDlg 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/ConfirmDlg.vue`
- 职责：通用确认弹窗（恢复默认、删除自选）。

## 结构（对应原站 DOM id / class）
`#dlg.dlg > .dlgbox`：`#dlgT`、`#dlgD`、`.dlga`（`#dlgNo` 取消、`#dlgYes` 确认文案）。

## 状态与数据
`ui.confirm`：open/title/desc/okText/onOk。

## 交互行为
点取消 `closeConfirm`；点确认 `confirmYes`（先关弹窗再执行回调）；点遮罩关闭。

## 样式与依赖
居中弹窗 z-index 120，`.dlgb.pri` 为蓝色主按钮。
