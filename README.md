# 纳斯达克

纳指相关 ETF（交易型开放式指数基金）/ LOF（上市型开放式基金）行情工具。

## 功能

- 场内基金实时溢价与估算溢价
- 场外基金申购额度
- 区间收益、排行榜与基金对比
- 自选管理、历史溢价与重仓股
- 价格提醒

## 运行

```bash
npm install
npm run dev      # 开发预览
npm run build    # 类型检查 + 生产构建
npm run preview  # 预览 dist
```

## 目录

- `src/components/`：页面组件
- `src/services/`：行情、额度、估值、排行、对比、提醒等业务逻辑
- `src/data/`：内置静态数据
- `src/assets/`：全局样式与图片素材

## 技术栈

Vue 3 + TypeScript + Vite + Vue Router
