import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import type { Component } from 'vue'

/** Element Plus 图标组件映射，key 即图标名（如 Setting、HomeFilled） */
export const iconComponents = ElementPlusIconsVue as unknown as Record<string, Component>

/** 全部可选图标名 */
export const iconNames = Object.keys(iconComponents)

/** 按图标名取组件；名称不存在时返回 undefined */
export const getIconComponent = (name?: string): Component | undefined =>
  name && Object.hasOwn(iconComponents, name) ? iconComponents[name] : undefined
