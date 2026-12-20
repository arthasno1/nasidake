# Toast 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/Toast.vue`
- 职责：底部轻提示。

## 结构（对应原站 DOM id / class）
`#toast.toast`，文本 `ui.toastMsg`。

## 状态与数据
`ui.toastOn / toastMsg`，`toast()` 显示 1.8 秒自动隐藏。

## 交互行为
无交互。

## 样式与依赖
fixed 底部居中（bottom 96px），z-index 90，深色胶囊；`.on` 时淡入上移。
