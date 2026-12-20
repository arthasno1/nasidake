// 从原站脚本提取的数据表：IXC
export const IXC = {
 "ndx": {
  "name": "纳斯达克100",
  "kw": "纳指",
  "spot": {
   "code": "usNDX",
   "label": "纳斯达克100 指数"
  },
  "fut": {
   "sym": "NQ",
   "label": "纳斯达克100 期货 主连"
  }
 },
 "sp": {
  "name": "标普500",
  "kw": "标普500",
  "spot": {
   "code": "usINX",
   "label": "标普500 指数"
  },
  "fut": {
   "sym": "ES",
   "label": "标普500 期货 主连"
  }
 },
 "dji": {
  "name": "道琼斯",
  "kw": "道琼斯",
  "spot": {
   "code": "usDJI",
   "label": "道琼斯指数"
  },
  "fut": {
   "sym": "YM",
   "label": "道琼斯期货 主连"
  }
 }
} as const
