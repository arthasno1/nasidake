# AlertSheet 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/AlertSheet.vue`
- 职责：价格提醒设置抽屉（贴顶），管理最多 5 条提醒规则。

## 结构（对应原站 DOM id / class）
`#alSheet`：标题/副标题/`#alClose`；`#alRules`（`.alcard`：`.ac-hd` 序号/类型/开关 `.sw > .ac-sw`/删除 `.ac-del`；`.alform` 内 `select.ac-c1`、`select.ac-op`、`input.ac-th`、`.alunit`；价差规则多 `select.ac-c2` 与 `.almo`）；`#alAddOne/#alAddDiff`；`.alnote`；`#alSave`。

## 状态与数据
`market.alerts`（id/t/on/c1/c2/dir/th），初始默认两条，读/写 localStorage `nz_alert_v1`；`alName(c)` 生成下拉文案。

## 交互行为
开关切换禁用表单（`.dis`）；代码/比较符变更即保存；阈值输入实时限制格式和 ±100，失焦取两位；添加/删除规则；保存收敛阈值、写配置、关抽屉、toast；表单控件 focus 后 260ms 滚动居中。

## 样式与依赖
贴顶圆角 0 0 16px 16px，max-height 100%；开关为原站蓝色 toggle；`.alsave` 全宽蓝按钮；≤379px 局部压缩。
