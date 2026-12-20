import { reactive } from 'vue'

/** 主题模式：亮色 / 暗色 */
export type ThemeMode = 'light' | 'dark'

/** 主题状态 */
export interface ThemeState {
  /** 当前使用的主题 */
  mode: ThemeMode
}

/** localStorage 存储键 */
const LS_THEME = 'nz_theme_v1'

/** 全局主题状态（单例） */
export const theme = reactive<ThemeState>({ mode: 'light' })

/** 把主题写到根节点 html 上，CSS 变量根据 data-theme 切换 */
function applyTheme(mode: ThemeMode): void {
  document.documentElement.dataset.theme = mode
}

/** 读取本地缓存或跟随系统，初始化主题 */
export function initTheme(): void {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(LS_THEME)
  } catch {
    /* ignore */
  }
  if (saved === 'light' || saved === 'dark') {
    theme.mode = saved
  } else {
    theme.mode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  applyTheme(theme.mode)
}

/** 切换亮色 / 暗色，并记住用户选择 */
export function toggleTheme(): void {
  theme.mode = theme.mode === 'dark' ? 'light' : 'dark'
  applyTheme(theme.mode)
  try {
    localStorage.setItem(LS_THEME, theme.mode)
  } catch {
    /* ignore */
  }
}

/** 读取当前主题下某个 CSS 变量的颜色值（供 canvas 画图使用） */
export function chartColor(varName: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  return v || fallback
}
