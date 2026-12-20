/** 动态 script / JSONP / XHR 请求工具（对应原站所有跨域取数方式） */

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

/** XHR 取 JSON（带 10 秒超时，失败回调 null） */
export function qHttpJson<T = unknown>(url: string, cb: (data: T | null) => void): void {
  const xhr = new XMLHttpRequest()
  let done = false
  const timer = setTimeout(() => {
    if (done) return
    done = true
    try {
      xhr.abort()
    } catch {
      /* ignore */
    }
    cb(null)
  }, 10000)
  xhr.open('GET', url, true)
  xhr.onreadystatechange = () => {
    if (xhr.readyState !== 4 || done) return
    done = true
    clearTimeout(timer)
    if (xhr.status < 200 || xhr.status >= 300) {
      cb(null)
      return
    }
    try {
      cb(JSON.parse(xhr.responseText) as T)
    } catch {
      cb(null)
    }
  }
  xhr.onerror = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    cb(null)
  }
  xhr.send(null)
}

/** JSON 请求（带超时中止；query 直接拼在 url 末尾） */
export function retRequestJSON<T = unknown>(url: string, cb: (data: T | null) => void): void {
  let done = false
  let xhr: XMLHttpRequest | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const finish = (o: T | null): void => {
    if (done) return
    done = true
    if (timer) clearTimeout(timer)
    try {
      xhr?.abort()
    } catch {
      /* ignore */
    }
    cb(o)
  }
  timer = setTimeout(() => finish(null), 10000)
  try {
    xhr = new XMLHttpRequest()
    xhr.open('GET', url, true)
    xhr.timeout = 10000
    xhr.onreadystatechange = () => {
      if (xhr?.readyState !== 4) return
      if (xhr.status < 200 || xhr.status >= 300) {
        finish(null)
        return
      }
      try {
        finish(JSON.parse(xhr.responseText) as T)
      } catch {
        finish(null)
      }
    }
    xhr.ontimeout = () => finish(null)
    xhr.onerror = () => finish(null)
    xhr.send(null)
  } catch {
    finish(null)
  }
}

/** 简单 GET JSON（无超时控制，失败回调 null） */
export function getJson<T = unknown>(url: string, cb: (data: T | null) => void): void {
  try {
    const x = new XMLHttpRequest()
    x.open('GET', url + (url.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now(), true)
    x.timeout = 9000
    x.onload = () => {
      try {
        cb(JSON.parse(x.responseText) as T)
      } catch {
        cb(null)
      }
    }
    x.onerror = x.ontimeout = () => cb(null)
    x.send()
  } catch {
    cb(null)
  }
}
