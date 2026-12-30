// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { applyThemeColor } from './theme'

const VARS = [
  '--el-color-primary',
  '--el-color-primary-dark-2',
  ...Array.from({ length: 9 }, (_, i) => `--el-color-primary-light-${i + 1}`),
]

afterEach(() => {
  document.documentElement.classList.remove('dark')
  VARS.forEach((name) => document.documentElement.style.removeProperty(name))
})

describe('applyThemeColor', () => {
  it('亮色模式保持原主题色', () => {
    applyThemeColor('#409eff')
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('#409eff')
    expect(document.documentElement.style.getPropertyValue('--el-color-primary-dark-2')).toBe(
      '#337ecc',
    )
  })

  it('暗色模式柔化主色并降低 hover 亮度', () => {
    document.documentElement.classList.add('dark')
    applyThemeColor('#409eff')
    const root = document.documentElement
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('#3b8cdf')
    expect(root.style.getPropertyValue('--el-color-primary-dark-2')).toBe('#569ce4')
  })
})
