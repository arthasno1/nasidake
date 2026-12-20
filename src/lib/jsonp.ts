/** 动态 script / JSONP / JSON 请求工具 */

const globals = window as unknown as Record<string, unknown>

/** 插入 <script> 标签加载，完成后回调是否成功 */
export function loadScript(src: string, cb: (ok: boolean) => void): void {
  const sc = document.createElement('script')
  sc.src = src
  sc.onload = () => {
    cb(true)
    sc.remove()
  }
  sc.onerror = () => {
    cb(false)
    sc.remove()
  }
  document.head.appendChild(sc)
}

/** 插入 script，并读取其写入的全局变量（如腾讯 `var v_sh513100="..."`） */
export function addScript(url: string, varName: string, done: (val: unknown) => void): void {
  const sc = document.createElement('script')
  sc.src = url
  sc.onload = sc.onerror = () => {
    try {
      sc.remove()
    } catch {
      /* ignore */
    }
    const val = globals[varName] as unknown
    try {
      delete globals[varName]
    } catch {
      globals[varName] = undefined
    }
    done(val)
  }
  document.head.appendChild(sc)
}

/**
 * 真正的 JSONP：服务端以 `varName(data)` 形式回调
 * @param url 完整 JSONP URL
 * @param varName 回调函数名
 * @param done 拿到数据或失败（null）
 */
export function addJsonp<T>(url: string, varName: string, done: (data: T | null) => void): void {
  let fired = false
  globals[varName] = (data: T) => {
    if (fired) return
    fired = true
    try {
      delete globals[varName]
    } catch {
      globals[varName] = undefined
    }
    done(data)
  }
  const sc = document.createElement('script')
  sc.src = url
  sc.onerror = () => {
    try {
      sc.remove()
    } catch {
      /* ignore */
    }
    if (fired) return
    fired = true
    done(null)
  }
  document.head.appendChild(sc)
}

/** 判断接口返回是否属于错误（东财 Success=false 或带非 0 ErrCode） */
function isErrorPayload(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const o = data as { Success?: boolean; ErrCode?: number | string }
  if (o.Success === false) return true
  if (o.ErrCode != null && o.ErrCode !== 0 && o.ErrCode !== '0' && o.Success !== true) return true
  return false
}

/**
 * 跨域取 JSON（fetch，10 秒超时）
 * 网络错误 / 非 2xx / 解析失败 / 接口返回错误时统一回调 null
 */
export function getJson<T = unknown>(url: string, cb: (data: T | null) => void): void {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10000)
  const full = /[?&]_=/.test(url) ? url : url + (url.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now()
  fetch(full, { signal: ctrl.signal, cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: unknown) => {
      if (data == null || isErrorPayload(data)) {
        cb(null)
        return
      }
      cb(data as T)
    })
    .catch(() => cb(null))
    .finally(() => clearTimeout(timer))
}
