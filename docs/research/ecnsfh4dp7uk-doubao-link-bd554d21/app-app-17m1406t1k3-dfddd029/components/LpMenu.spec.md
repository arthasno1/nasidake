# LpMenu 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/LpMenu.vue`
- 职责：表格行长按弹出的删除菜单。

## 结构（对应原站 DOM id / class）
`#lpMask.lp-mask`（透明全屏遮罩）与 `#lpMenu.lp-menu > button#lpDel.lp-del`。

## 状态与数据
`ui.lpOpen / lpCode / lpX / lpY`；菜单定位在指针上方 58px，越界翻转/夹紧到视口内（边距 8px）。

## 交互行为
打开后 350ms 内忽略遮罩点击（防误触）；点遮罩关闭；点删除移除自选并 toast。

## 样式与依赖
z-index 90/91；白底圆角阴影，删除文案红色。
