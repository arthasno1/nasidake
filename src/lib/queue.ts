/** 通用任务队列：限制并发 + 同 key 去重 + 失败冷却 */

/** 队列中的一个任务 */
export interface QueueTask {
  /** 任务唯一键，重复 key 会被跳过 */
  key: string
  /** 执行任务；结束后必须调用 done(ok)，ok=false 会进入冷却 */
  run: (done: (ok: boolean) => void) => void
}

/** 队列配置 */
export interface QueueOptions {
  /** 最大并发数，默认 2 */
  concurrency?: number
  /** 失败后的冷却时间（毫秒），默认 5 分钟 */
  cooldown?: number
}

/** 队列实例 */
export interface TaskQueue {
  /** 加入任务；被去重或还在冷却中时返回 false */
  push(task: QueueTask): boolean
  /** 是否正在排队或执行中 */
  has(key: string): boolean
}

/** 默认失败冷却时间（5 分钟） */
const DEFAULT_COOLDOWN = 5 * 60 * 1000

/** 创建一个任务队列 */
export function createQueue(options: QueueOptions = {}): TaskQueue {
  const concurrency = Math.max(1, options.concurrency ?? 2)
  const cooldown = options.cooldown ?? DEFAULT_COOLDOWN
  const waiting: QueueTask[] = []
  const running = new Set<string>()
  const queued = new Set<string>()
  const coolUntil: Record<string, number> = {}
  let active = 0

  /** 有空位就继续跑排队的任务 */
  const pump = (): void => {
    while (active < concurrency && waiting.length) {
      const task = waiting.shift() as QueueTask
      queued.delete(task.key)
      running.add(task.key)
      active++
      let finished = false
      task.run((ok) => {
        if (finished) return
        finished = true
        active--
        running.delete(task.key)
        if (ok) delete coolUntil[task.key]
        else coolUntil[task.key] = Date.now() + cooldown
        pump()
      })
    }
  }

  return {
    push(task: QueueTask): boolean {
      if (running.has(task.key) || queued.has(task.key)) return false
      const until = coolUntil[task.key]
      if (until && Date.now() < until) return false
      queued.add(task.key)
      waiting.push(task)
      pump()
      return true
    },
    has(key: string): boolean {
      return running.has(key) || queued.has(key)
    },
  }
}
