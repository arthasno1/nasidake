// 从原站脚本提取的数据表：VOL_CFG
export const VOL_CFG = [
 {
  "key": "vix",
  "label": "VIX",
  "color": "#2f6feb",
  "fill": "#2f6feb",
  "url": "https://historyofmarket.com/api/sp500/vix.json",
  "segs": [
   {
    "to": 15,
    "r": "<15",
    "t": "平静乐观",
    "e": "😀",
    "c": "#c9edd6"
   },
   {
    "to": 20,
    "r": "15-20",
    "t": "中性",
    "e": "🙂",
    "c": "#d3e6f6"
   },
   {
    "to": 25,
    "r": "20-25",
    "t": "开始紧张",
    "e": "😐",
    "c": "#fbe9bb"
   },
   {
    "to": 30,
    "r": "25-30",
    "t": "剧烈波动",
    "e": "😟",
    "c": "#fad3b4"
   },
   {
    "to": 40,
    "r": "30-40",
    "t": "罕见恐慌",
    "e": "😣",
    "c": "#f5bcb6"
   },
   {
    "to": 999,
    "r": ">40",
    "t": "吓到腿软",
    "e": "😱",
    "c": "#e0aade"
   }
  ]
 }
] as const
