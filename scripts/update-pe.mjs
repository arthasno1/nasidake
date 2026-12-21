/**
 * 每日更新纳指 PE 数据：
 * 拉取 historyofmarket.com 的 forward-pe.json（trailing 为最近约 7 个月数据），
 * 按重叠日期换算到内置口径后，追加到 src/data/PE_TTM_SRC.ts。
 *
 * 用法：node scripts/update-pe.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.resolve(__dirname, '../src/data/PE_TTM_SRC.ts')
const API = 'https://historyofmarket.com/api/ndx/forward-pe.json'

/** 读取现有内置数据 */
function readExisting(text) {
  const rows = []
  const re = /\['(\d{4}-\d{2}-\d{2})',\s*([\d.]+)\]/g
  let m = re.exec(text)
  while (m) {
    rows.push({ date: m[1], value: Number(m[2]) })
    m = re.exec(text)
  }
  return rows
}

/** 生成同样的 TypeScript 文件内容 */
function render(rows) {
  const lines = rows.map((r) => `  ['${r.date}', ${r.value}],`)
  return `// 内置数据表：PE_TTM_SRC\nexport const PE_TTM_SRC = [\n${lines.join('\n')}\n] as const\n`
}

async function main() {
  const oldText = fs.readFileSync(FILE, 'utf8')
  const existing = readExisting(oldText)
  if (!existing.length) {
    throw new Error('PE_TTM_SRC.ts 里没解析到数据')
  }
  const last = existing[existing.length - 1]

  const res = await fetch(API, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error('接口返回 HTTP ' + res.status)
  const json = await res.json()
  const trailing = Array.isArray(json.trailing) ? json.trailing : []
  if (!trailing.length) throw new Error('接口没返回 trailing 数据')

  // 接口数值口径与内置数据略有差异：用重叠日期算换算比例
  const apiRows = trailing
    .map((r) => ({ date: String(r.date || '').slice(0, 10), value: Number(r.value) }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.value))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  let overlap = null
  for (let i = apiRows.length - 1; i >= 0; i--) {
    if (apiRows[i].date <= last.date && apiRows[i].value > 0) {
      overlap = apiRows[i]
      break
    }
  }
  if (!overlap) {
    console.warn('警告：接口数据与内置数据没有重叠日期，按 1:1 追加')
  }
  const ratio = overlap ? last.value / overlap.value : 1

  const known = new Set(existing.map((r) => r.date))
  let added = 0
  for (const r of apiRows) {
    if (r.date <= last.date || known.has(r.date)) continue
    existing.push({ date: r.date, value: Number((r.value * ratio).toFixed(3)) })
    known.add(r.date)
    added++
  }

  if (!added) {
    console.log('没有新数据，最后日期：' + last.date)
    return
  }

  existing.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  fs.writeFileSync(FILE, render(existing))
  console.log('新增 ' + added + ' 条，最后日期：' + existing[existing.length - 1].date + '（换算比例 ' + ratio.toFixed(4) + '）')
}

main().catch((err) => {
  console.error('更新失败：' + (err && err.message ? err.message : String(err)))
  process.exit(1)
})
