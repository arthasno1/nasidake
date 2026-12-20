#!/usr/bin/env node
/**
 * 下载「纳指群主」页面用到的远程素材到 src/assets/img/<site-key>/<page-key>/。
 *
 * 用法：node scripts/download-assets-ecnsfh4dp7uk-doubao-link-bd554d21-app-app-17m1406t1k3-dfddd029.mjs
 *
 * 素材从原站 HTML 中提取，目前只有社群/开户卡片使用的微信二维码 1 张
 * （原图链接返回 image/webp，按真实内容类型保存为 wechat-qr.webp）。
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE_KEY = 'ecnsfh4dp7uk-doubao-link-bd554d21'
const PAGE_KEY = 'app-app-17m1406t1k3-dfddd029'
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'img', SITE_KEY, PAGE_KEY)

/** 远程素材清单：url 为原站实际请求地址，name 为输出文件名（按真实 Content-Type 核对后缀） */
const ASSETS = [
  {
    name: 'wechat-qr.webp',
    url: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/UXHhbANvfoYQq0xfYLwcBErUnrb',
    expectType: 'image/webp',
    referer: 'https://ecnsfh4dp7uk.doubao.link/app/app_17m1406t1k3',
  },
]

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
}

/**
 * 下载单个素材并按真实响应的 Content-Type 校验/写入。
 * @param {{name: string, url: string, expectType?: string, referer?: string}} asset 素材描述
 * @returns {Promise<string>} 写入后的绝对路径
 */
async function downloadOne(asset) {
  const res = await fetch(asset.url, {
    headers: { ...HEADERS, ...(asset.referer ? { Referer: asset.referer } : {}) },
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${asset.url}`)
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (asset.expectType && type !== asset.expectType) {
    throw new Error(`内容类型不符：期望 ${asset.expectType}，实际 ${type || '(空)'}（${asset.url}）`)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  if (!buf.length) throw new Error(`空响应：${asset.url}`)
  const target = join(OUT_DIR, asset.name)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, buf)
  console.log(`[ok] ${asset.name}  ${type}  ${buf.length} bytes  -> ${target}`)
  return target
}

/**
 * 并发下载全部素材（每批 4 个），单个失败只记录不中断其它。
 * @returns {Promise<{ok: number, failed: string[]}>}
 */
async function main() {
  let ok = 0
  const failed = []
  for (let i = 0; i < ASSETS.length; i += 4) {
    const batch = ASSETS.slice(i, i + 4)
    const results = await Promise.allSettled(batch.map((a) => downloadOne(a)))
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') ok++
      else {
        failed.push(ASSETS[i + idx].name)
        console.error(`[fail] ${ASSETS[i + idx].name}: ${r.reason?.message || r.reason}`)
      }
    })
  }
  console.log(`完成：成功 ${ok} / ${ASSETS.length}，失败 ${failed.length}`)
  if (failed.length) process.exitCode = 1
  return { ok, failed }
}

await main()
