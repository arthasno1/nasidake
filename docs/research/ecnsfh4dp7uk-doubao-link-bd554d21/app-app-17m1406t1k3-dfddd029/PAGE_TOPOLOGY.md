# 页面拓扑 · 纳指群主（场内溢价实时查询）

- 原始 URL：`https://ecnsfh4dp7uk.doubao.link/app/app_17m1406t1k3`
- 站点 key：`ecnsfh4dp7uk-doubao-link-bd554d21`
- 页面 key：`app-app-17m1406t1k3-dfddd029`
- 目标路由：`/`（name: `fund-premium-home`，懒加载 `PageView.vue`）
- 页面类型：单页应用，全部内容在一个路由内，通过顶部 5 个标签 + 多组底部抽屉/弹窗切换；无服务端路由。

## 交互模型总览

- **点击驱动**为主：顶部标签切换主面板；表头点击排序；行点击打开行情详情；长按（520ms）行弹出「删除自选」；按钮打开对比/排行/提醒；指数胶囊打开分时抽屉；弹窗/抽屉点遮罩关闭。
- **时间驱动**：场内行情每 5 秒轮询（腾讯 `qt.gtimg.cn`）；指数分时抽屉打开时每 5 秒刷新；恐慌指数面板在可见时每 5 秒刷新期货实时；排行面板打开时每 60 秒刷新行情（15 秒检查一次）；提醒规则随每次行情更新每 5 秒判定，同一条件 5 分钟内不重复弹。
- **指针/触摸驱动**：图表（估值 SVG、VIX canvas、详情历史溢价 canvas）悬停/触摸显示十字线与数值气泡；长按计时。

## 区块顺序（DOM 从上到下）

1. **AppHeader**（`<header>`，sticky top，z-index 20）
   - `.hd`：站点标题 `纳指群主`（`h1`，连点 3 次切换访问统计）、三个指数胶囊 `#ixNdx / #ixSp / #ixDji`（指数点位/涨跌 + 对应期货 NQ/ES/YM）、连接状态 `#statusBox`
   - `.tabs#tabBar`：场内溢价 / 场外额度 / 市场情绪 / 纳指社群 / 免5开户
   - `.meta`：`#quoteTime`（行情时间 / 额度日期 / 估值）、`#countTxt`（共 N 只 / 近10年）、`#resetTxt` 恢复默认（仅场内溢价显示）
   - `.bar#catBar`：分类筛选 chips（全部自选 / 纳指 / 标普500 / 美国50 / 纳指科技 / 道琼斯 / 其他 N），仅场内溢价显示
2. **`.wrap.main`**（`max-width: 620px` 居中容器）
   - **paneCom / paneAcc**（StaticPane）：纳指社群 / 万 0.5 免 5 开户 两张二维码卡片（`src/assets/img/.../wechat-qr.webp`，长按二维码可识别）
   - **panePrem**（PremPane，默认显示）
     - `.title.premhd`（sticky）：添加自选按钮 + 搜索输入框 + 联想下拉 `.sug` + 对比/排行/提醒按钮
     - 独立吸顶表头 `#premHeadWrap`（17 列：基金 / 涨跌(现价) / IOPV溢价率 / 实时溢价率 / 成交额 / 管托费 / 近一周 / 近1月 / 近3月 / 近6月 / 今年以来 / 近1年 / 近2年 / 近3年 / 近5年 / 近10年 / 高点回撤），与 `.tblwrap` 横向滚动同步
     - 表体 `#tbody`：自选基金行（名称 + 代码、涨跌幅 + 现价、两种溢价率、成交额、管托费、10 个区间收益、回撤）；横向滚动，首列吸顶
     - `#premNote` 口径说明
   - **paneQuota**（QuotaPane）：`.qhead`（sticky）内 `纳指额度 / 标普额度` 分段切换；吸顶表头 `#qHeadWrap`（基金 / 额度 / 费率 / 误差 / 近1年 / 近2年 / 近3年 / 近5年 / 近10年 / 成立以来）；表体 `#qbody`；底部额度汇总 `#qFoot`（纳指 61 元 9 只 / 标普 1 元 1 只 及注释）
   - **paneVal**（ValPane）：分段 `纳指估值 / 标普500估值 / 恐慌指数`
     - 估值面板（`#vboxNdx`、`#vboxSp`）：标题与数据日期、点位/PE TTM/温度卡片、温度进度条、双轴 SVG 折线（点位 + PE TTM，悬停十字线气泡）
     - 恐慌指数（`#vboxVol`）：VIX 期货实时大数字、七档情绪分段条（当前档高亮）、60 日 sparkline canvas、近一年最高/均值/最低、近 10 年区间进度条与说明
3. **覆盖层（fixed，均在 `.wrap.main` 内）**
   - `#dlg`（ConfirmDlg，z 120）：通用确认框（恢复默认 / 删除自选）
   - `#lpMask` + `#lpMenu`（LpMenu，z 90/91）：长按行弹出的「删除自选」菜单
   - `#alSheet`（AlertSheet）：价格提醒设置抽屉（贴顶下拉，最多 5 条规则：单只溢价率 / 两只溢价差）
   - `#cmpSheet`（CompareSheet）：收益对比抽屉（纳指 / 标普500 切换，6 列区间收益）
   - `#rkSheet`（RankSheet）：基金排行榜抽屉（全市场 ETF+LOF，15 列，懒加载 120 行/批）
   - `#alDlg`（AlertDlg，z 120）：溢价提醒触发弹窗
   - `#mask`（z 60）：抽屉通用遮罩
   - `#ixsheet`（IndexSheet）：指数分时抽屉（指数 + 期货实时、十大重仓股、相关资讯入口）
   - `#ixNewsMask`（z 70）/ `#ixNewsSheet`（z 71）：相关资讯列表抽屉（6 条）
   - `#qsheet`（QuoteSheet）：基金行情详情抽屉（价格、跟踪指数与期货、近半年历史溢价率 canvas、十大重仓股）
4. **页面级浮层（`.wrap.main` 之外）**
   - `#toast`（z 90）：轻提示（1.8 秒）
   - `#ownerStats`（z 200）：访问统计小面板（连点标题 3 次切换，busuanzi 计数，缓存 `nz_bs_cache_v1`）

## 响应式

- `.wrap` 最大宽 620px，两侧 12px 内边距；窄屏（≤430px）头部 `.hd` 允许换行，指数胶囊整行下移。
- 最窄断点 379px 有局部字号/间距压缩；页面无横向溢出（表格在自身容器内横向滚动，首列吸顶）。
- 表头吸顶依赖 CSS 变量：`--hh`（header 高）、`--rh`（prem 工具条高）、`--qh`（额度分段高）、`--pw`（表格容器宽，用于 col 宽度与 table min-width）。
